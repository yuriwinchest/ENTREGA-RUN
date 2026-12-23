export const SPREADSHEET_FORMATS = 'XLSX, XLS, XLSM, XLSB, ODS, FODS, XML, CSV, TSV e TXT'
export const SPREADSHEET_ACCEPT = '.xlsx,.xls,.xlsm,.xlsb,.ods,.fods,.xml,.csv,.tsv,.txt'
const MAX_FILE_BYTES = 64 * 1024 * 1024
const textExtensions = new Set(['csv', 'tsv', 'txt'])
const workbookExtensions = new Set(['xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'fods', 'xml'])

function toTable(rows) {
  const nonempty = rows.filter((row) => row.some((cell) => cell !== ''))
  if (!nonempty.length) return { headers: [], rows: [] }
  const width = nonempty.reduce((max, row) => Math.max(max, row.length), 0)
  const [headers, ...data] = nonempty.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ''))
  return { headers, rows: data }
}

function parseDelimited(text, delimiter) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  function finishField() {
    row.push(field.trim())
    field = ''
  }
  function finishRow() {
    finishField()
    rows.push(row)
    row = []
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
    } else if (char === '"' && !field.trim()) {
      quoted = true
      field = ''
    } else if (char === delimiter) {
      finishField()
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i++
      finishRow()
    } else {
      field += char
    }
  }
  if (quoted) throw new Error('Há um campo com aspas abertas no arquivo de texto.')
  finishRow()
  return rows
}

export function parseCsvContent(content, preferredDelimiter) {
  let text = String(content ?? '').replace(/^\uFEFF/, '')
  const excelSeparator = text.match(/^sep=([;,\t])(?:\r\n|\r|\n)/i)
  if (excelSeparator) {
    preferredDelimiter = excelSeparator[1]
    text = text.slice(excelSeparator[0].length)
  }
  if (preferredDelimiter) return toTable(parseDelimited(text, preferredDelimiter))

  let best = null
  let lastError
  for (const delimiter of [';', ',', '\t']) {
    try {
      const rows = parseDelimited(text, delimiter)
      const samples = rows.filter((row) => row.some(Boolean)).slice(0, 8)
      const width = samples[0]?.length ?? 0
      const matching = samples.filter((row) => row.length === width).length
      const score = width > 1 ? matching * 1000 + width : width
      if (!best || score > best.score) best = { rows, score }
    } catch (error) {
      lastError = error
    }
  }
  if (!best || (best.score <= 1 && lastError)) throw lastError
  return toTable(best.rows)
}

export function serializeTable(headers, rows) {
  return [headers, ...rows].map((row) => row.map((value) => {
    const cell = String(value ?? '')
    return /[;"\r\n]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell
  }).join(';')).join('\n')
}

function decodeText(bytes) {
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

function isWorkbook(bytes, extension) {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 3 && bytes[3] === 4
  const compound = bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0
  const biff = bytes[0] === 0x09 && [0, 2, 4, 8].includes(bytes[1])
  if (zip || compound || biff) return true
  if (!workbookExtensions.has(extension)) return false
  const prefix = decodeText(bytes.subarray(0, 4096)).trimStart()
  return /<(?:[\w-]+:)?(?:Workbook|document(?:-content)?|table|html)(?=[\s>])/i.test(prefix)
}

function formatCell(cell) {
  const value = cell.v
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return [
      String(value.getUTCDate()).padStart(2, '0'),
      String(value.getUTCMonth() + 1).padStart(2, '0'),
      value.getUTCFullYear(),
    ].join('/')
  }
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    const displayed = String(cell.w ?? '').trim()
    const digits = displayed.replace(/\D/g, '')
    const raw = String(value)
    if (/^[\d.()\s-]+$/.test(displayed) && digits.length > raw.length &&
      digits.startsWith('0') && digits.endsWith(raw)) return displayed
  }
  return String(value ?? '').trim()
}

function sheetRows(sheet, decodeCell) {
  const rows = new Map()
  let lastColumn = 0
  for (const address of Object.keys(sheet)) {
    if (!/^[A-Z]+\d+$/.test(address)) continue
    const cell = sheet[address]
    if (cell.t === 'e' || cell.v === undefined || cell.v === null) continue
    const value = formatCell(cell)
    if (!value) continue
    const { r, c } = decodeCell(address)
    if (!rows.has(r)) rows.set(r, [])
    rows.get(r)[c] = value
    lastColumn = Math.max(lastColumn, c)
  }
  if (rows.size * (lastColumn + 1) > 5_000_000) {
    throw new RangeError('A área de dados é muito grande. Remova colunas ou linhas excedentes e tente novamente.')
  }
  return Array.from(rows.entries()).sort(([a], [b]) => a - b).map(([, row]) => (
    Array.from({ length: row.length }, (_, index) => row[index] ?? '')
  ))
}

async function readWorkbook(bytes) {
  const xlsx = await import('xlsx')
  const codepage = await import('xlsx/dist/cpexcel.full.mjs')
  xlsx.set_cptable(codepage)
  const workbook = xlsx.read(bytes, { type: 'array', cellDates: true, cellNF: true, cellFormula: false, cellHTML: false, bookVBA: false })
  for (const sheetName of workbook.SheetNames) {
    const table = toTable(sheetRows(workbook.Sheets[sheetName], xlsx.utils.decode_cell))
    if (table.headers.length && table.rows.length) return { ...table, sheetName }
  }
  return { headers: [], rows: [] }
}

export async function readSpreadsheet(file) {
  const extension = String(file.name || '').split('.').pop().toLowerCase()
  if (!textExtensions.has(extension) && !workbookExtensions.has(extension)) {
    throw new Error('Formato não suportado. Use ' + SPREADSHEET_FORMATS + '.')
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('O arquivo excede o limite de 64 MB. Divida a lista e tente novamente.')
  let bytes
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new Error('Não foi possível acessar o arquivo. Selecione-o novamente.')
  }
  if (!bytes.length) throw new Error('O arquivo está vazio.')
  let table
  if (isWorkbook(bytes, extension)) {
    try {
      table = await readWorkbook(bytes)
    } catch (error) {
      if (error instanceof RangeError && error.message.startsWith('A área de dados')) throw error
      throw new Error('Não foi possível interpretar esta planilha. Confira se o arquivo está íntegro e não protegido por senha.')
    }
  } else if (textExtensions.has(extension)) {
    const text = decodeText(bytes)
    const binaryHeader = /^(?:%PDF-|GIF8)/.test(text) ||
      (bytes[0] === 0xFF && bytes[1] === 0xD8) ||
      (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47)
    // eslint-disable-next-line no-control-regex -- Delimitadores e quebras de linha são permitidos; controles binários não.
    if (binaryHeader || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(text)) {
      throw new Error('O conteúdo não é um arquivo de texto tabular válido.')
    }
    table = parseCsvContent(text, extension === 'tsv' ? '\t' : undefined)
  } else {
    throw new Error('O conteúdo do arquivo não corresponde a uma planilha Excel ou OpenDocument válida.')
  }
  if (!table.headers.length || !table.rows.length) throw new Error('A planilha está vazia ou não contém linhas após o cabeçalho.')
  return table
}

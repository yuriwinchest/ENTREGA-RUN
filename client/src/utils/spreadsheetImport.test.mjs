import assert from 'node:assert/strict'
import test from 'node:test'
import * as XLSX from 'xlsx'
import { parseCsvContent, readSpreadsheet, serializeTable } from './spreadsheetImport.js'

const headers = ['NOME', 'CPF', 'QR CODE', 'NASCIMENTO', 'OBS']
const observation = 'Equipe, "Amigos";\nsegunda linha'

function workbookFixture(bookType) {
  const workbook = XLSX.utils.book_new()
  const birthDateSerial = (Date.UTC(2001, 1, 3) - Date.UTC(1899, 11, 30)) / 86400000
  const worksheet = XLSX.utils.aoa_to_sheet([
    headers,
    ['ATLETA TESTE', '00123456789', 7, birthDateSerial, observation],
  ])
  worksheet.C2.z = '0000'
  worksheet.D2.z = 'dd/mm/yyyy'
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Atletas')
  return XLSX.write(workbook, { bookType, type: 'array' })
}

function spreadsheetFile(name, content) {
  return new File([content], name)
}

for (const [extension, bookType] of [
  ['xlsx', 'xlsx'],
  ['xls', 'biff8'],
  ['xlsm', 'xlsm'],
  ['xlsb', 'xlsb'],
  ['ods', 'ods'],
  ['fods', 'fods'],
  ['xml', 'xlml'],
]) {
  test(`reads a genuine ${extension.toUpperCase()} workbook and preserves the athlete's data`, async () => {
    const result = await readSpreadsheet(spreadsheetFile(`atletas.${extension.toUpperCase()}`, workbookFixture(bookType)))
    assert.deepEqual(result.headers, headers)
    assert.equal(result.sheetName, 'Atletas')
    const [row] = result.rows
    assert.equal(result.rows.length, 1)
    assert.equal(row[0], 'ATLETA TESTE')
    assert.equal(row[1], '00123456789')
    assert.equal(row[3], '03/02/2001')
    assert.equal(row[4], observation)
    if (['ods', 'fods'].includes(extension)) {
      assert.equal(Number(row[2]), 7)
    } else {
      assert.equal(row[2], '0007')
    }
  })
}

test('selects the first sheet with data rows and keeps sparse column alignment', async () => {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([]), 'Vazia')
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['NOME', 'CPF']]), 'Cabecalho')
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['NOME', undefined, 'QR CODE'],
    ['ATLETA TESTE', undefined, '0007'],
  ]), 'Dados')
  const result = await readSpreadsheet(spreadsheetFile('atletas.xlsx', XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })))
  assert.equal(result.sheetName, 'Dados')
  assert.deepEqual(result.headers, ['NOME', '', 'QR CODE'])
  assert.deepEqual(result.rows, [['ATLETA TESTE', '', '0007']])
})

test('uses cached formula values without transferring formula expressions', async () => {
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([['NOME', 'CPF'], ['ATLETA TESTE', '']])
  worksheet.B2 = { t: 's', v: '00123456789', f: '"00123456789"' }
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Dados')
  const result = await readSpreadsheet(spreadsheetFile('atletas.xlsx', XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })))
  assert.deepEqual(result.rows, [['ATLETA TESTE', '00123456789']])
})

for (const [extension, delimiter] of [['csv', ','], ['csv', ';'], ['tsv', '\t'], ['txt', '\t']]) {
  test(`reads ${extension} with delimiter ${JSON.stringify(delimiter)} and quoted multiline values`, async () => {
    const text = ['NOME', 'CPF', 'OBS'].join(delimiter) + '\r\n' +
      ['ATLETA TESTE', '00123456789', '"Equipe, ""Amigos"";\r\nsegunda linha"'].join(delimiter)
    const result = await readSpreadsheet(spreadsheetFile(`atletas.${extension}`, text))
    assert.deepEqual(result.headers, ['NOME', 'CPF', 'OBS'])
    assert.deepEqual(result.rows, [['ATLETA TESTE', '00123456789', 'Equipe, "Amigos";\r\nsegunda linha']])
  })
}

test('reads the Excel separator hint and strips a UTF-8 BOM', async () => {
  const result = await readSpreadsheet(spreadsheetFile('atletas.csv', '\uFEFFsep=;\r\nNOME;CPF\r\nATLETA TESTE;00123456789'))
  assert.deepEqual(result, { headers: ['NOME', 'CPF'], rows: [['ATLETA TESTE', '00123456789']] })
})

test('reads Windows-1252 text with Brazilian Portuguese accents', async () => {
  const text = Buffer.from('NOME;CPF\nJOÃO;00123456789', 'latin1')
  const result = await readSpreadsheet(spreadsheetFile('atletas.csv', text))
  assert.deepEqual(result.rows, [['JOÃO', '00123456789']])
})

test('reads UTF-16LE tab-separated text with a BOM', async () => {
  const text = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('NOME\tCPF\r\nJOÃO\t00123456789', 'utf16le')])
  const result = await readSpreadsheet(spreadsheetFile('atletas.txt', text))
  assert.deepEqual(result.rows, [['JOÃO', '00123456789']])
})

test('serializes semicolon-delimited previews without losing quoted values or zeros', () => {
  const rows = [['ATLETA TESTE', '00123456789', '0007', '03/02/2001', observation]]
  assert.deepEqual(parseCsvContent(serializeTable(headers, rows)), { headers, rows })
})

test('identifies a real workbook renamed with a supported text extension', async () => {
  const result = await readSpreadsheet(spreadsheetFile('atletas.csv', workbookFixture('xlsx')))
  assert.equal(result.sheetName, 'Atletas')
  assert.equal(result.rows[0][2], '0007')
})

test('rejects unreadable input, empty content, invalid extensions and corrupt Excel files', async () => {
  await assert.rejects(readSpreadsheet({ name: 'atletas.xlsx', arrayBuffer: async () => { throw new Error('revoked') } }), /acessar o arquivo/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.xlsx', '')), /arquivo está vazio/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.pdf', 'NOME;CPF\nATLETA;001')), /Formato não suportado/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.xlsx', 'NOME;CPF\nATLETA;001')), /não corresponde/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.xlsx', new Uint8Array([0x50, 0x4B, 3, 4, 1, 2]))), /interpretar esta planilha/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.csv', 'NOME;CPF')), /não contém linhas/)
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.tsv', 'NOME\tCPF\n"ATLETA\t001')), /aspas abertas/)
})

test('rejects an unclosed quoted CSV field instead of silently treating the table as one column', async () => {
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.csv', 'NOME;CPF\nATLETA;"001')), /aspas abertas/)
})

test('rejects known non-spreadsheet formats renamed to a text extension', async () => {
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.csv', '%PDF-1.7\nhello\n%%EOF')))
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x4A, 0x46, 0x49, 0x46, 0x0A, 0x41, 0x0A, 0x42])
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.csv', jpeg)))
})

test('rejects sparse spreadsheets whose final tabular area exceeds the limit', async () => {
  const namespace = 'urn:schemas-microsoft-com:office:spreadsheet'
  const headerRow = '<Row><Cell><Data ss:Type="String">NOME</Data></Cell><Cell ss:Index="16384"><Data ss:Type="String">OBS</Data></Cell></Row>'
  const athleteRows = Array.from({ length: 306 }, () => '<Row><Cell><Data ss:Type="String">ATLETA TESTE</Data></Cell></Row>').join('')
  const xml = `<?xml version="1.0"?><Workbook xmlns="${namespace}" xmlns:ss="${namespace}"><Worksheet ss:Name="Atletas"><Table>${headerRow}${athleteRows}</Table></Worksheet></Workbook>`
  await assert.rejects(readSpreadsheet(spreadsheetFile('atletas.xml', xml)), /área de dados é muito grande/i)
})

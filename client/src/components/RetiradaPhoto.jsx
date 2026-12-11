import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { compressPhotoFile, encodePhotoFrame } from '../utils/retiradaPhotoApi.js'
import './RetiradaPhoto.css'

function formatDateTime(ms) {
  return ms ? new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''
}

function CameraIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  )
}

function useBodyLock(active) {
  useEffect(() => {
    if (!active) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [active])
}

function usesNativeCamera() {
  return navigator.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function WebcamCapture({ onCapture, onChooseFile }) {
  const videoRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const video = videoRef.current
    let active = true
    let stream
    function stopCamera() {
      stream?.getTracks().forEach((track) => track.stop())
      video.srcObject = null
    }

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true })
        if (!active) {
          stopCamera()
          return
        }
        video.srcObject = stream
        await video.play()
        if (active) setReady(true)
      } catch (err) {
        stopCamera()
        if (!active) return
        setError(err?.name === 'NotAllowedError'
          ? 'Permita o acesso à câmera nas configurações do navegador ou escolha uma foto.'
          : 'Não foi possível abrir a webcam. Confira se ela está conectada ou escolha uma foto.')
      }
    }

    startCamera()
    return () => {
      active = false
      stopCamera()
    }
  }, [])

  function takePhoto() {
    const video = videoRef.current
    if (!video.videoWidth || !video.videoHeight) return
    try {
      onCapture(encodePhotoFrame(video, video.videoWidth, video.videoHeight))
    } catch {
      setError('Não foi possível tirar a foto. Tente de novo ou escolha uma foto.')
    }
  }

  return (
    <>
      <video ref={videoRef} aria-label="Prévia da webcam" muted playsInline hidden={!ready} />
      {!ready && !error && <p className="retirada-preview-status" role="status">Abrindo câmera…</p>}
      {error && <p className="retirada-preview-error" role="alert">{error}</p>}
      <div className="retirada-preview-actions">
        <button type="button" className="retirada-preview-redo" onClick={onChooseFile}>Escolher foto</button>
        <button type="button" className="retirada-preview-save" onClick={takePhoto} disabled={!ready}>Tirar foto</button>
      </div>
    </>
  )
}

// A foto só é enviada quando o operador escolhe Salvar na prévia.
export function RetiradaCameraButton({ photoState }) {
  const inputRef = useRef(null)
  const cameraButtonRef = useRef(null)
  const dialogRef = useRef(null)
  const fileRequest = useRef(0)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dialogOpen = photoState.canUse && (cameraOpen || Boolean(preview))
  const nativeCamera = usesNativeCamera()
  useBodyLock(dialogOpen)

  useEffect(() => {
    if (!dialogOpen) return undefined
    const trigger = cameraButtonRef.current
    return () => { if (trigger?.isConnected) trigger.focus() }
  }, [dialogOpen])

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.focus()
  }, [dialogOpen, cameraOpen])

  if (!photoState.canUse) return null

  function openCamera() {
    fileRequest.current += 1
    setError('')
    if (nativeCamera) inputRef.current?.click()
    else setCameraOpen(true)
  }

  function chooseFile() {
    setCameraOpen(false)
    inputRef.current?.click()
  }

  function closeDialog() {
    fileRequest.current += 1
    setError('')
    if (cameraOpen) setCameraOpen(false)
    else setPreview(null)
  }

  function handleCapture(image) {
    setError('')
    setPreview(image)
    setCameraOpen(false)
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const request = ++fileRequest.current
    try {
      const image = await compressPhotoFile(file)
      if (request === fileRequest.current) handleCapture(image)
    } catch {
      if (request === fileRequest.current) setError('Não foi possível ler a foto. Tente de novo.')
    }
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      await photoState.save(preview)
      setPreview(null)
    } catch (err) {
      setError(err?.message || 'Não foi possível salvar a foto.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        ref={cameraButtonRef}
        type="button"
        className={`retirada-camera-btn ${photoState.photo ? 'has-photo' : ''}`}
        onClick={openCamera}
        aria-label={photoState.photo ? 'Refazer foto de quem retirou o kit' : 'Tirar foto de quem retirou o kit'}
        title={photoState.photo ? 'Refazer foto da retirada' : 'Tirar foto da retirada'}
      >
        <CameraIcon />
      </button>
      <input ref={inputRef} type="file" accept="image/*" capture={nativeCamera ? 'environment' : undefined} onChange={handleFile} hidden />
      {error && !dialogOpen && <span className="retirada-camera-error" role="alert">{error}</span>}

      {dialogOpen && createPortal(
        <div className="retirada-preview-backdrop">
          <section
            ref={dialogRef}
            className="retirada-preview-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="retirada-preview-title"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !saving) {
                event.stopPropagation()
                closeDialog()
              }
            }}
          >
            <h2 id="retirada-preview-title">Foto da retirada</h2>
            {cameraOpen ? (
              <WebcamCapture onCapture={handleCapture} onChooseFile={chooseFile} />
            ) : (
              <>
                <img src={preview} alt="Prévia da foto de quem retirou o kit" />
                {error && <p className="retirada-preview-error" role="alert">{error}</p>}
                <div className="retirada-preview-actions">
                  <button type="button" className="retirada-preview-redo" onClick={openCamera} disabled={saving}>REFAZER</button>
                  <button type="button" className="retirada-preview-save" onClick={handleSave} disabled={saving}>
                    {saving ? 'SALVANDO…' : 'SALVAR'}
                  </button>
                </div>
              </>
            )}
            <button type="button" className="retirada-preview-cancel" onClick={closeDialog} disabled={saving}>Cancelar</button>
            <p className="retirada-preview-lgpd">Usada só para comprovar a retirada do kit. Apagada automaticamente 7 dias após a corrida.</p>
          </section>
        </div>,
        document.body
      )}
    </>
  )
}

// Miniatura no topo da ficha, junto de "Entregue em / Entregue por".
export function RetiradaPhotoThumb({ photoState, athleteName }) {
  const [expanded, setExpanded] = useState(false)
  useBodyLock(expanded)
  const { photo } = photoState
  if (!photo?.url) return null
  const alt = `Foto da retirada do kit de ${athleteName || 'atleta'}`

  return (
    <>
      <button type="button" className="retirada-thumb" onClick={() => setExpanded(true)} aria-label="Ampliar foto da retirada">
        <img src={photo.url} alt={alt} />
      </button>
      {expanded && createPortal(
        <div className="retirada-lightbox" role="dialog" aria-modal="true" aria-label="Foto da retirada" onClick={() => setExpanded(false)}>
          <figure>
            <img src={photo.url} alt={alt} />
            <figcaption>
              {photo.takenBy ? `Tirada por ${photo.takenBy} · ` : ''}{formatDateTime(photo.takenAt)}
              {photo.expiresAt ? ` · apagada em ${new Date(photo.expiresAt).toLocaleDateString('pt-BR')}` : ''}
            </figcaption>
          </figure>
          <button type="button" aria-label="Fechar foto" onClick={() => setExpanded(false)}>×</button>
        </div>,
        document.body
      )}
    </>
  )
}

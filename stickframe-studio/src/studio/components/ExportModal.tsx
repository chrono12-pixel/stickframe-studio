import { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Download, FileVideo, Loader2, X } from 'lucide-react'
import { FPS, STAGE_H, STAGE_W } from '../constants'
import { ExportCancelledError, exportProjectMp4 } from '../exporter'
import { fileNameFromTitle, formatBytes, formatTime } from '../format'
import { totalDuration } from '../project'
import { renderFrame } from '../scene'
import type { Project } from '../types'

interface ExportModalProps {
  project: Project
  time: number
  onClose: () => void
}

type QualityId = 'standard' | 'high' | 'ultra'

const QUALITIES: Array<{ id: QualityId; label: string; bitrate: number; hint: string }> = [
  { id: 'standard', label: 'Standard', bitrate: 5_000_000, hint: '5 Mbps' },
  { id: 'high', label: 'High', bitrate: 8_000_000, hint: '8 Mbps' },
  { id: 'ultra', label: 'Ultra', bitrate: 12_000_000, hint: '12 Mbps' },
]

const PHASE_ORDER = ['preparing', 'audio', 'video', 'finalizing', 'done'] as const

interface ExportResultView {
  url: string
  name: string
  size: number
  width: number
  height: number
  duration: number
  frames: number
  elapsedMs: number
  videoCodec: string
  audioCodec: string
}

interface ProgressView {
  phase: 'preparing' | 'audio' | 'video' | 'finalizing' | 'done'
  percent: number
  frame: number
  totalFrames: number
  message: string
}

const INITIAL_PROGRESS: ProgressView = {
  phase: 'preparing',
  percent: 0,
  frame: 0,
  totalFrames: 0,
  message: '',
}

export function ExportModal({ project, time, onClose }: ExportModalProps) {
  const [quality, setQuality] = useState<QualityId>('high')
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle')
  const [progress, setProgress] = useState<ProgressView>(INITIAL_PROGRESS)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ExportResultView | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const previewRef = useRef<HTMLCanvasElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const cancelRef = useRef(false)
  const mountedRef = useRef(true)

  const total = totalDuration(project)
  const fileName = fileNameFromTitle(project.title)
  const rendering = status === 'rendering'
  const voicedLines = project.texts.filter((clip) => clip.voice).length
  const narrationVoices = project.texts.filter((clip) => clip.voice && clip.kind === 'narration').length
  const mix = project.mixer
  const anySolo = mix.soloVoice || mix.soloMusic || mix.soloSfx
  const silentBuses: string[] = []
  if (mix.muteMaster) silentBuses.push('master')
  else if (mix.master <= 0.001) silentBuses.push('master')
  else {
    const busOff = (mute: boolean, solo: boolean, volume: number) => mute || volume <= 0.001 || (anySolo && !solo)
    if (busOff(mix.muteVoice, mix.soloVoice, mix.voice)) silentBuses.push('voiceover')
    if (busOff(mix.muteMusic, mix.soloMusic, mix.music)) silentBuses.push('music')
    if (busOff(mix.muteSfx, mix.soloSfx, mix.sfx)) silentBuses.push('sound effects')
  }

  useEffect(() => {
    mountedRef.current = true
    dialogRef.current?.focus()
    return () => {
      mountedRef.current = false
      cancelRef.current = true
    }
  }, [])

  useEffect(() => {
    if (status !== 'idle') return
    const canvas = previewRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderFrame(ctx, project, time, canvas.width, canvas.height)
  }, [project, time, status])

  useEffect(() => {
    const url = result?.url
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [result?.url])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !rendering) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, rendering])

  function triggerDownload(url: string, name: string): void {
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  async function startExport(): Promise<void> {
    if (rendering) return
    cancelRef.current = false
    setCancelling(false)
    setError('')
    setProgress(INITIAL_PROGRESS)
    setStatus('rendering')
    const bitrate = QUALITIES.find((item) => item.id === quality)?.bitrate ?? 8_000_000

    try {
      const exported = await exportProjectMp4(project, {
        bitrate,
        isCancelled: () => cancelRef.current,
        onPreview: (canvas) => {
          const preview = previewRef.current
          if (!preview) return
          const ctx = preview.getContext('2d')
          if (ctx) ctx.drawImage(canvas, 0, 0, preview.width, preview.height)
        },
        onProgress: (next) => {
          if (!mountedRef.current) return
          setProgress({
            phase: next.phase,
            percent: Math.round(next.progress * 100),
            frame: next.frame,
            totalFrames: next.totalFrames,
            message: next.message,
          })
        },
      })
      if (!mountedRef.current) return
      const url = URL.createObjectURL(exported.blob)
      const view: ExportResultView = {
        url,
        name: fileName,
        size: exported.blob.size,
        width: exported.width,
        height: exported.height,
        duration: exported.duration,
        frames: exported.frames,
        elapsedMs: exported.elapsedMs,
        videoCodec: exported.videoCodec,
        audioCodec: exported.audioCodec,
      }
      setResult(view)
      setStatus('done')
      triggerDownload(url, fileName)
    } catch (caught) {
      if (!mountedRef.current) return
      if (caught instanceof ExportCancelledError) {
        setStatus('idle')
        setProgress(INITIAL_PROGRESS)
        setCancelling(false)
        return
      }
      setError(caught instanceof Error ? caught.message : 'The export could not finish. Please try again.')
      setStatus('error')
    }
  }

  function cancelExport(): void {
    cancelRef.current = true
    setCancelling(true)
  }

  const phaseIndex = PHASE_ORDER.indexOf(progress.phase)

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !rendering) onClose()
      }}
    >
      <div className="modal modal--export" role="dialog" aria-modal="true" aria-labelledby="export-title" tabIndex={-1} ref={dialogRef}>
        <div className="modal__head">
          <div className="modal__title">
            <span className="icon-tile"><FileVideo size={18} /></span>
            <div>
              <h2 id="export-title">Export MP4</h2>
              <p>Full 1080p video with picture, voices, music and sound effects.</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={rendering} aria-label="Close export dialog" title={rendering ? 'Cancel the export first' : 'Close'}>
            <X size={17} />
          </button>
        </div>

        {status === 'done' && result ? (
          <div className="modal__body">
            <div className="notice notice--ok">
              <CheckCircle2 size={18} />
              <div>
                <strong>Your MP4 is ready</strong>
                <p>
                  {result.width} × {result.height} · {FPS} fps · {formatTime(result.duration)} · {formatBytes(result.size)}
                </p>
              </div>
            </div>

            <div className="export-video-wrap">
              <video className="export-video" src={result.url} controls playsInline data-testid="export-video" />
            </div>

            <dl className="facts">
              <div>
                <dt>File</dt>
                <dd className="export-filename">{result.name}</dd>
              </div>
              <div>
                <dt>Video</dt>
                <dd>H.264 · {result.frames} frames</dd>
              </div>
              <div>
                <dt>Audio</dt>
                <dd>{result.audioCodec} · stereo · 48 kHz</dd>
              </div>
              <div>
                <dt>Render time</dt>
                <dd>{(result.elapsedMs / 1000).toFixed(1)} s</dd>
              </div>
            </dl>
            <p className="hint">
              The download starts automatically. If your browser blocked it, use the button below. Play the file above to check picture and sound before sharing.
            </p>
          </div>
        ) : status === 'error' ? (
          <div className="modal__body">
            <div className="notice notice--error" role="alert">
              <AlertCircle size={18} />
              <div>
                <strong>The export stopped</strong>
                <p>{error}</p>
              </div>
            </div>
            <p className="hint">Nothing was uploaded. Rendering happens entirely on this device.</p>
          </div>
        ) : (
          <div className="modal__body">
            <div className="export-preview">
              <canvas ref={previewRef} width={480} height={270} className="export-preview__canvas" aria-label="Export frame preview" />
              {rendering ? (
                <>
                  <div className="export-preview__veil" />
                  <div className="export-preview__status">
                    <Loader2 size={24} className="spin" />
                    <strong>{progress.percent}%</strong>
                    <span>{progress.phase === 'preparing' ? 'Getting ready' : progress.phase === 'audio' ? 'Mixing sound' : progress.phase === 'video' ? 'Rendering frames' : 'Finishing file'}</span>
                  </div>
                </>
              ) : (
                <span className="export-preview__badge">1920 × 1080</span>
              )}
            </div>

            {rendering ? (
              <div className="export-progress" aria-live="polite">
                <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} data-testid="export-progress">
                  <span style={{ width: `${Math.max(2, progress.percent)}%` }} />
                </div>
                <div className="progress__meta">
                  <span>{progress.message || 'Starting export…'}</span>
                  <strong>{progress.percent}%</strong>
                </div>
                <div className="steps">
                  {[
                    { key: 'audio', label: 'Mix voices & sound' },
                    { key: 'video', label: 'Render 1080p frames' },
                    { key: 'finalizing', label: 'Write MP4' },
                  ].map((step) => {
                    const stepIndex = PHASE_ORDER.indexOf(step.key as (typeof PHASE_ORDER)[number])
                    const state = phaseIndex > stepIndex ? 'is-done' : phaseIndex === stepIndex ? 'is-active' : ''
                    return (
                      <div key={step.key} className={`step ${state}`}>
                        <span className="step__dot">{phaseIndex > stepIndex ? <CheckCircle2 size={13} /> : null}</span>
                        {step.label}
                      </div>
                    )
                  })}
                </div>
                <p className="hint">Keep this tab open while the frames are encoded. Do not let the tab sleep.</p>
              </div>
            ) : (
              <>
                {silentBuses.length > 0 && (
                  <div className="notice notice--warn" role="alert" data-testid="export-silent-warning">
                    <AlertCircle size={17} />
                    <div>
                      <strong>Some audio is muted in the mixer</strong>
                      <p>
                        {silentBuses.join(', ')} will be silent in the exported video. Unmute it in the audio mixer before you export.
                      </p>
                    </div>
                  </div>
                )}
                <dl className="facts">
                  <div>
                    <dt>Format</dt>
                    <dd>MP4 · H.264 video + AAC or Opus audio</dd>
                  </div>
                  <div>
                    <dt>Resolution</dt>
                    <dd>{STAGE_W} × {STAGE_H} · {FPS} fps</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>{formatTime(total)} · {Math.ceil(total * FPS - 0.001)} frames</dd>
                  </div>
                  <div>
                    <dt>File name</dt>
                    <dd className="export-filename">{fileName}</dd>
                  </div>
                  <div>
                    <dt>Voices</dt>
                    <dd>{voicedLines === 0 ? 'No voiced lines yet' : `${voicedLines} voiced line${voicedLines === 1 ? '' : 's'} · ${narrationVoices} narration`}</dd>
                  </div>
                  <div>
                    <dt>Music ducking</dt>
                    <dd>{project.ducking < 0.01 ? 'Off' : `Music drops ${Math.round(project.ducking * 100)}% under speech`}</dd>
                  </div>
                  <div>
                    <dt>Mixer</dt>
                    <dd>
                      Master {Math.round(mix.master * 100)}% · Voice {Math.round(mix.voice * 100)}% · Music {Math.round(mix.music * 100)}% · Effects {Math.round(mix.sfx * 100)}%
                      {anySolo ? ' · Solo active' : ''}
                    </dd>
                  </div>
                </dl>

                <div className="field">
                  <span className="field__label">Video bitrate</span>
                  <div className="quality-grid" role="group" aria-label="Video quality">
                    {QUALITIES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`quality-card ${quality === item.id ? 'is-active' : ''}`}
                        aria-pressed={quality === item.id}
                        onClick={() => setQuality(item.id)}
                      >
                        <strong>{item.label}</strong>
                        <small>{item.hint}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <p className="hint">
                  The studio renders each frame and encodes the movie directly in your browser. Voices, dialogue, narration, music and effects are mixed into one stereo soundtrack, in sync with the picture. When it finishes, the file downloads automatically and you can play it here.
                </p>
              </>
            )}
          </div>
        )}

        <div className="modal__foot">
          {status === 'rendering' ? (
            <>
              <span className="modal__note">{progress.frame > 0 ? `Frame ${progress.frame} of ${progress.totalFrames}` : 'Preparing render…'}</span>
              <button type="button" className="btn" onClick={cancelExport} disabled={cancelling} data-testid="export-cancel">
                {cancelling ? 'Cancelling…' : 'Cancel export'}
              </button>
            </>
          ) : status === 'done' && result ? (
            <>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn--accent" onClick={() => triggerDownload(result.url, result.name)} data-testid="export-download">
                <Download size={15} />
                Download again
              </button>
            </>
          ) : status === 'error' ? (
            <>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
              <button type="button" className="btn btn--accent" onClick={() => void startExport()}>
                <Download size={15} />
                Try again
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="btn btn--accent" onClick={() => void startExport()} data-testid="export-render">
                <Download size={15} />
                Render &amp; download MP4
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

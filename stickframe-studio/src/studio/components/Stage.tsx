import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize,
  Minus,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  VolumeX,
} from 'lucide-react'
import { FPS } from '../constants'
import { formatTime } from '../format'
import { clamp, locateScene, totalDuration } from '../project'
import { renderFrame } from '../scene'
import type { Project } from '../types'

const PREVIEW_W = 1280
const PREVIEW_H = 720
const ZOOM_STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 1.75, 2]

interface StageProps {
  project: Project
  time: number
  playing: boolean
  starting: boolean
  audioBlocked: boolean
  masterMuted: boolean
  onSeek: (time: number) => void
  onTogglePlay: () => void
  onOpenMixer: () => void
  onEnableAudio: () => void
  onOpenInNewTab: () => void
}

export function Stage({ project, time, playing, starting, audioBlocked, masterMuted, onSeek, onTogglePlay, onOpenMixer, onEnableAudio, onOpenInNewTab }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewRef = useRef<HTMLDivElement | null>(null)
  const [fit, setFit] = useState({ w: 640, h: 360 })
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit')
  const [zoom, setZoom] = useState(1)
  const [guides, setGuides] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    renderFrame(ctx, project, time, PREVIEW_W, PREVIEW_H)
  }, [project, time])

  useLayoutEffect(() => {
    const element = viewRef.current
    if (!element) return
    const update = () => {
      const width = element.clientWidth
      const height = element.clientHeight
      if (width < 10 || height < 10) return
      // Leave a small margin so the stage edge is always visible.
      const frameW = Math.max(160, Math.floor(Math.min(width - 40, ((height - 40) * 16) / 9)))
      setFit({ w: frameW, h: Math.floor((frameW * 9) / 16) })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  function zoomBy(direction: 1 | -1): void {
    const current = zoomMode === 'fit' ? 1 : zoom
    let index = ZOOM_STEPS.findIndex((step) => step >= current - 0.001)
    if (index < 0) index = ZOOM_STEPS.length - 1
    if (direction === 1) {
      const next = ZOOM_STEPS.find((step) => step > current + 0.001)
      if (next) {
        setZoom(next)
        setZoomMode('manual')
      }
    } else {
      const previous = [...ZOOM_STEPS].reverse().find((step) => step < current - 0.001)
      if (previous) {
        setZoom(previous)
        setZoomMode('manual')
      }
    }
  }

  function fitToScreen(): void {
    setZoomMode('fit')
    setZoom(1)
  }

  const factor = zoomMode === 'fit' ? 1 : zoom
  const frameW = Math.round(fit.w * factor)
  const frameH = Math.round(fit.h * factor)
  const total = totalDuration(project)
  const { index, scene } = locateScene(project, time)

  return (
    <section className="stage" aria-label="Preview">
      <div className="stage__bar">
        <div className="stage__meta">
          <span className="stage__scene">Scene {index + 1} / {project.scenes.length}</span>
          <span className="stage__scene-name">{scene.name}</span>
          <span className="stage__spec">1920 × 1080 · 30 fps</span>
        </div>
        <div className="stage__zoom" role="group" aria-label="Preview zoom">
          <button type="button" className="icon-btn" onClick={() => zoomBy(-1)} title="Zoom out" aria-label="Zoom out">
            <Minus size={14} />
          </button>
          <span className="stage__zoom-value" aria-live="polite">{zoomMode === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`}</span>
          <button type="button" className="icon-btn" onClick={() => zoomBy(1)} title="Zoom in" aria-label="Zoom in">
            <Plus size={14} />
          </button>
          <button type="button" className={`chip-btn ${zoomMode === 'fit' ? 'is-active' : ''}`} onClick={fitToScreen} title="Fit the stage to the window">
            <Maximize size={13} />
            Fit
          </button>
          <button type="button" className={`chip-btn ${guides ? 'is-active' : ''}`} onClick={() => setGuides((value) => !value)} title="Show title-safe and centre guides" aria-pressed={guides}>
            Guides
          </button>
        </div>
      </div>

      <div className={`stage__viewport ${zoomMode === 'manual' && zoom > 1 ? 'is-zoomed' : ''}`} ref={viewRef}>
        <div className="stage__fit" style={{ width: frameW, height: frameH }}>
          <canvas
            ref={canvasRef}
            width={PREVIEW_W}
            height={PREVIEW_H}
            className="stage__canvas"
            aria-label={`Animation preview at ${formatTime(time)}`}
          />
          {guides && (
            <div className="stage__guides" aria-hidden="true">
              <span className="stage__guides-cross stage__guides-cross--h" />
              <span className="stage__guides-cross stage__guides-cross--v" />
              <span className="stage__guides-safe" />
            </div>
          )}
          <span className="stage__corner stage__corner--tl" aria-hidden="true" />
          <span className="stage__corner stage__corner--tr" aria-hidden="true" />
          <span className="stage__corner stage__corner--bl" aria-hidden="true" />
          <span className="stage__corner stage__corner--br" aria-hidden="true" />
        </div>
      </div>

      {audioBlocked && (
        <div className="stage-alert" role="alert" data-testid="audio-blocked">
          <AlertCircle size={15} />
          <span>Sound is blocked by the browser in this view.</span>
          <button type="button" className="btn btn--accent btn--sm" onClick={onEnableAudio} data-testid="enable-audio">
            Enable audio
          </button>
          <button type="button" className="btn btn--sm" onClick={onOpenInNewTab}>
            Open in new tab
          </button>
        </div>
      )}

      <div className="transport">
        <div className="transport__controls">
          <button type="button" className="tr-btn" onClick={() => onSeek(0)} title="Go to start (Home)" aria-label="Go to start">
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            className="tr-btn"
            onClick={() => onSeek(clamp(time - 1 / FPS, 0, total))}
            title="Previous frame (←)"
            aria-label="Previous frame"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="tr-play"
            onClick={onTogglePlay}
            title={playing ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={playing ? 'Pause preview' : 'Play preview'}
          >
            {starting ? <Loader2 size={18} className="spin" /> : playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button
            type="button"
            className="tr-btn"
            onClick={() => onSeek(clamp(time + 1 / FPS, 0, total))}
            title="Next frame (→)"
            aria-label="Next frame"
          >
            <ChevronRight size={18} />
          </button>
          <button type="button" className="tr-btn" onClick={() => onSeek(total)} title="Go to end (End)" aria-label="Go to end">
            <SkipForward size={16} />
          </button>
        </div>

        <div className="transport__time" aria-live="off">
          <span className="transport__now">{formatTime(time)}</span>
          <span className="transport__sep">/</span>
          <span className="transport__total">{formatTime(total)}</span>
        </div>

        <div className="transport__hint">Space play · ← → step frames</div>

        <button
          type="button"
          className={`chip-btn transport__mixer ${masterMuted ? 'is-warn' : ''}`}
          onClick={onOpenMixer}
          title="Open the audio mixer: master, voiceover, music and effects"
          aria-label="Open audio mixer"
          data-testid="open-mixer"
        >
          {masterMuted ? <VolumeX size={14} /> : <AudioLines size={14} />}
          Mixer{masterMuted ? ' · muted' : ''}
        </button>
      </div>
    </section>
  )
}

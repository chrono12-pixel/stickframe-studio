import { useEffect, useState } from 'react'
import { Headphones, Loader2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import { getPreviewLevel, mixerGains } from '../audio'
import type { MixerState, Project } from '../types'
import { SliderField } from './controls'

interface MixerPanelProps {
  project: Project
  playing: boolean
  starting: boolean
  audioBlocked: boolean
  onMixer: (patch: Partial<MixerState>, key: string) => void
  onTogglePlay: () => void
  onEnableAudio: () => void
  onClose: () => void
}

type BusId = 'master' | 'voice' | 'music' | 'sfx'

const BUSES: Array<{ id: BusId; name: string; hint: string; canSolo: boolean }> = [
  { id: 'master', name: 'Master', hint: 'Overall output level', canSolo: false },
  { id: 'voice', name: 'Voiceover', hint: 'Spoken lines and recordings', canSolo: true },
  { id: 'music', name: 'Music', hint: 'Scene soundtracks', canSolo: true },
  { id: 'sfx', name: 'Sound effects', hint: 'Steps, hits, whooshes and chimes', canSolo: true },
]

export function MixerPanel({ project, playing, starting, audioBlocked, onMixer, onTogglePlay, onEnableAudio, onClose }: MixerPanelProps) {
  const mix = project.mixer
  const gains = mixerGains(mix)
  const anySolo = mix.soloVoice || mix.soloMusic || mix.soloSfx
  const [level, setLevel] = useState(0)

  useEffect(() => {
    const handle = window.setInterval(() => setLevel(getPreviewLevel()), 80)
    return () => window.clearInterval(handle)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function muteKey(id: BusId): keyof MixerState {
    return `mute${id.charAt(0).toUpperCase()}${id.slice(1)}` as keyof MixerState
  }

  function soloKey(id: BusId): keyof MixerState {
    return `solo${id.charAt(0).toUpperCase()}${id.slice(1)}` as keyof MixerState
  }

  function statusText(id: BusId): string {
    if (id === 'master') {
      if (mix.muteMaster) return 'Muted'
      return mix.master <= 0.001 ? 'Silent' : `${Math.round(mix.master * 100)}%`
    }
    const muted = mix[`mute${id.charAt(0).toUpperCase()}${id.slice(1)}` as keyof MixerState] as boolean
    const solo = mix[`solo${id.charAt(0).toUpperCase()}${id.slice(1)}` as keyof MixerState] as boolean
    if (muted) return 'Muted'
    if (solo) return 'Solo'
    if (anySolo) return 'Off (other solo)'
    return `${Math.round(mix[id] * 100)}%`
  }

  return (
    <aside className="mixer-panel" role="dialog" aria-modal="false" aria-label="Audio mixer" data-testid="mixer-panel">
      <header className="mixer-panel__head">
        <div className="mixer-panel__title">
          <span className="icon-tile"><Headphones size={16} /></span>
          <div>
            <h2>Audio mixer</h2>
            <p>Live levels for preview and export.</p>
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close audio mixer" title="Close mixer" data-testid="mixer-close">
          <X size={16} />
        </button>
      </header>

      <div className="mixer-panel__transport">
        <button type="button" className="btn btn--accent btn--sm" onClick={onTogglePlay} data-testid="mixer-play" title={playing ? 'Pause the preview' : 'Play the preview with this mix'}>
          {starting ? <Loader2 size={14} className="spin" /> : playing ? <Pause size={14} /> : <Play size={14} />}
          {starting ? 'Starting…' : playing ? 'Pause preview' : 'Play preview'}
        </button>
        <div className="mixer-meter" aria-hidden="true" data-testid="mixer-level" data-level={level.toFixed(2)}>
          <span style={{ width: `${Math.round(Math.min(1, level) * 100)}%` }} />
        </div>
        <span className="mixer-meter__label">{playing && !audioBlocked ? 'Output' : 'Idle'}</span>
      </div>

      {audioBlocked && (
        <p className="notice notice--warn" role="alert">
          The browser is blocking sound right now.{' '}
          <button type="button" className="link-btn" onClick={onEnableAudio}>
            Enable audio
          </button>
        </p>
      )}
      {!audioBlocked && mix.muteMaster && (
        <p className="notice notice--warn" role="status">
          Master is muted. Nothing will be heard in preview or in the exported video.
        </p>
      )}

      <div className="mixer-buses">
        {BUSES.map((bus) => {
          const muted = bus.id === 'master' ? mix.muteMaster : (mix[muteKey(bus.id)] as boolean)
          const solo = bus.canSolo ? (mix[soloKey(bus.id)] as boolean) : false
          const silent = bus.id === 'master' ? gains.master <= 0.001 : gains[bus.id] <= 0.001
          return (
            <section key={bus.id} className={`mixer-bus ${silent ? 'is-silent' : ''}`} data-testid={`mixer-bus-${bus.id}`}>
              <div className="mixer-bus__head">
                <div className="mixer-bus__name">
                  <strong>{bus.name}</strong>
                  <small>{bus.hint}</small>
                </div>
                <div className="mixer-bus__actions">
                  <button
                    type="button"
                    className={`mix-btn ${muted ? 'is-active is-mute' : ''}`}
                    aria-pressed={muted}
                    aria-label={`Mute ${bus.name}`}
                    title={muted ? `Unmute ${bus.name}` : `Mute ${bus.name}`}
                    data-testid={`mixer-mute-${bus.id}`}
                    onClick={() => onMixer({ [muteKey(bus.id)]: !muted } as Partial<MixerState>, `mixer:${bus.id}:mute`)}
                  >
                    {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    <span>M</span>
                  </button>
                  {bus.canSolo && (
                    <button
                      type="button"
                      className={`mix-btn ${solo ? 'is-active is-solo' : ''}`}
                      aria-pressed={solo}
                      aria-label={`Solo ${bus.name}`}
                      title={solo ? `Stop solo on ${bus.name}` : `Hear only ${bus.name}`}
                      data-testid={`mixer-solo-${bus.id}`}
                      onClick={() => onMixer({ [soloKey(bus.id)]: !solo } as Partial<MixerState>, `mixer:${bus.id}:solo`)}
                    >
                      <Headphones size={13} />
                      <span>S</span>
                    </button>
                  )}
                  <span className="mixer-bus__status">{statusText(bus.id)}</span>
                </div>
              </div>
              <SliderField
                label={`${bus.name} volume`}
                value={mix[bus.id]}
                min={0}
                max={1}
                step={0.01}
                display={`${Math.round(mix[bus.id] * 100)}%`}
                onChange={(value) => onMixer({ [bus.id]: value } as Partial<MixerState>, `mixer:${bus.id}:volume`)}
              />
            </section>
          )
        })}
      </div>

      <p className="hint">
        Solo plays one group alone. Mute silences one group. Both stay on while you preview and are written into the exported MP4.
      </p>
    </aside>
  )
}

import { useState } from 'react'
import { AudioLines, Loader2, Mic, Play, RefreshCw, Square, Trash2, Upload } from 'lucide-react'
import { formatSeconds } from '../format'
import { playVoiceDataUrl, previewVoice, stopVoicePreview } from '../tts'
import type { TextClip, VoiceSettings } from '../types'
import { DELIVERY_PRESETS, VOICE_LIMITS, VOICE_LIST, voiceLabel, voiceMeta, voiceTrackIsStale } from '../voice'
import { SliderField } from './controls'
import { useTtsState } from './useTts'

/* ------------------------------ shared voice controls ------------------------------ */

interface VoiceSettingsEditorProps {
  settings: VoiceSettings
  /** Name used in the preview sample, for example "Milo" or "Narrator". */
  name: string
  onChange: (patch: Partial<VoiceSettings>) => void
  /** Called before a sample plays, so project playback can pause. */
  onBeforePreview?: () => void
}

export function VoiceSettingsEditor({ settings, name, onChange, onBeforePreview }: VoiceSettingsEditorProps) {
  const tts = useTtsState()
  const [previewing, setPreviewing] = useState(false)
  const [error, setError] = useState('')
  const meta = voiceMeta(settings.voiceId)

  async function preview(): Promise<void> {
    if (previewing) {
      stopVoicePreview()
      setPreviewing(false)
      return
    }
    setError('')
    setPreviewing(true)
    onBeforePreview?.()
    try {
      await previewVoice(settings, name.trim() || 'Narrator')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The preview could not be generated.')
    } finally {
      setPreviewing(false)
    }
  }

  return (
    <div className="voice-editor">
      <label className="field">
        <span className="field__label">Voice</span>
        <select value={settings.voiceId} onChange={(event) => onChange({ voiceId: event.target.value })}>
          {(['American', 'British'] as const).map((accent) =>
            (['female', 'male'] as const).map((gender) => (
              <optgroup key={`${accent}-${gender}`} label={`${accent} · ${gender === 'female' ? 'Female' : 'Male'}`}>
                {VOICE_LIST.filter((voice) => voice.accent === accent && voice.gender === gender).map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.name}
                  </option>
                ))}
              </optgroup>
            )),
          )}
        </select>
      </label>
      <p className="hint">{meta.name} · {meta.accent} {meta.gender}. {meta.hint}</p>

      <div className="voice-preview-row">
        <button type="button" className="btn btn--accent btn--block" onClick={() => void preview()} aria-label={`Preview ${name || 'voice'} voice`}>
          {previewing ? <Square size={13} /> : <Play size={14} />}
          {previewing ? 'Stop preview' : tts.status === 'ready' ? 'Preview voice' : 'Load voice & preview'}
        </button>
      </div>
      {previewing && tts.status === 'loading' && (
        <p className="hint hint--accent" role="status">
          <Loader2 size={12} className="spin" /> Downloading the voice model — {tts.percent}%{tts.file ? ` · ${tts.file.replace(/^.*\//, '')}` : ''}
        </p>
      )}
      {tts.status === 'error' && <p className="notice notice--error" role="alert">{tts.message}</p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}

      <div className="field">
        <span className="field__label">Delivery preset</span>
        <div className="preset-row" role="group" aria-label="Delivery preset">
          {DELIVERY_PRESETS.map((preset) => {
            const active =
              Math.abs(settings.speed - preset.patch.speed) < 0.011 &&
              Math.abs(settings.pitch - preset.patch.pitch) < 0.26 &&
              Math.abs(settings.pauseMs - preset.patch.pauseMs) < 11
            return (
              <button
                key={preset.id}
                type="button"
                className={`preset ${active ? 'is-active' : ''}`}
                title={preset.hint}
                aria-pressed={active}
                onClick={() => onChange(preset.patch)}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      <SliderField
        label="Speaking speed"
        value={settings.speed}
        min={VOICE_LIMITS.speed.min}
        max={VOICE_LIMITS.speed.max}
        step={VOICE_LIMITS.speed.step}
        display={`× ${settings.speed.toFixed(2)}`}
        onChange={(value) => onChange({ speed: value })}
      />
      <SliderField
        label="Pitch"
        value={settings.pitch}
        min={VOICE_LIMITS.pitch.min}
        max={VOICE_LIMITS.pitch.max}
        step={VOICE_LIMITS.pitch.step}
        display={`${settings.pitch > 0 ? '+' : ''}${settings.pitch.toFixed(1)} st`}
        onChange={(value) => onChange({ pitch: value })}
      />
      <SliderField
        label="Voice volume"
        value={settings.volume}
        min={VOICE_LIMITS.volume.min}
        max={VOICE_LIMITS.volume.max}
        step={VOICE_LIMITS.volume.step}
        display={`${Math.round(settings.volume * 100)}%`}
        onChange={(value) => onChange({ volume: value })}
      />
      <SliderField
        label="Pause between sentences"
        value={settings.pauseMs}
        min={VOICE_LIMITS.pauseMs.min}
        max={VOICE_LIMITS.pauseMs.max}
        step={VOICE_LIMITS.pauseMs.step}
        display={`${Math.round(settings.pauseMs)} ms`}
        onChange={(value) => onChange({ pauseMs: value })}
      />

      <div className="tts-card">
        <div className="tts-card__row">
          <AudioLines size={14} />
          <strong>Kokoro 82M text-to-speech</strong>
        </div>
        <p>
          Free and open source (Apache 2.0). No account and no API key. Speech is generated on this device and stored in the browser.
          The first use downloads the model (about 90 MB).
        </p>
        {tts.status === 'loading' && (
          <div className="tts-progress" role="progressbar" aria-label="Voice model download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tts.percent}>
            <span style={{ width: `${Math.max(3, tts.percent)}%` }} />
          </div>
        )}
        {tts.status === 'ready' && <span className="status-dot status-dot--ok">Voice engine ready</span>}
      </div>
    </div>
  )
}

/* ------------------------------ voiceover for one line ------------------------------ */

interface LineVoiceEditorProps {
  clip: TextClip
  ownerName: string
  ownerSettings: VoiceSettings
  busy: boolean
  disabled: boolean
  busyLabel: string
  onGenerate: () => void
  onPlay: () => void
  onRemove: () => void
  onUpload: (file: File) => void
  onVolume: (value: number) => void
}

export function LineVoiceEditor({
  clip,
  ownerName,
  ownerSettings,
  busy,
  disabled,
  busyLabel,
  onGenerate,
  onPlay,
  onRemove,
  onUpload,
  onVolume,
}: LineVoiceEditorProps) {
  const track = clip.voice
  const stale = !!track && track.source === 'tts' && voiceTrackIsStale(track, ownerSettings)
  const hasText = clip.text.trim().length > 0

  return (
    <div className="line-voice">
      <div className="voice-status">
        <span className={`status-dot ${track ? 'status-dot--voice' : ''}`}>
          {track ? (track.source === 'recording' ? 'Recording' : 'Spoken') : 'No voice yet'}
        </span>
        <span className="voice-status__who">as {ownerName}</span>
      </div>

      {track ? (
        <div className="voice-facts">
          <div>
            <span>Audio</span>
            <strong>
              {track.source === 'recording' ? track.label || 'Uploaded recording' : `${voiceMeta(track.voiceId).name} · ${voiceLabel(track.voiceId).split('· ')[1]}`}
            </strong>
          </div>
          <div>
            <span>Length</span>
            <strong>{formatSeconds(track.audioDuration)}</strong>
          </div>
          <div>
            <span>In this clip</span>
            <strong>{formatSeconds(Math.min(clip.duration, Math.max(0, track.audioDuration - track.offset)))}</strong>
          </div>
        </div>
      ) : (
        <p className="hint">
          {clip.kind === 'dialogue'
            ? `${ownerName} speaks this line in a speech bubble. Generate the voice to hear it and match the bubble length to the speech.`
            : 'Narration is read by the narrator. Generate the voice to hear it and match the caption length to the speech.'}
        </p>
      )}

      {stale && (
        <p className="notice notice--warn">
          {ownerName}&apos;s voice settings changed after this line was generated. Press Regenerate to apply them.
        </p>
      )}

      {busy && busyLabel && (
        <p className="hint hint--accent" role="status">
          <Loader2 size={12} className="spin" /> {busyLabel}
        </p>
      )}

      <div className="btn-row">
        <button type="button" className="btn btn--accent btn--grow" onClick={onGenerate} disabled={busy || disabled || !hasText} title={hasText ? 'Create spoken audio from this text' : 'Type the line first'}>
          {busy ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
          {track ? 'Regenerate' : 'Generate voice'}
        </button>
        {track && (
          <button type="button" className="btn btn--grow" onClick={onPlay} disabled={busy} title="Play this line's voice">
            <Play size={14} />
            Play
          </button>
        )}
      </div>

      {track && (
        <SliderField
          label="Line volume"
          value={track.volume}
          min={0}
          max={1}
          step={0.01}
          display={`${Math.round(track.volume * 100)}%`}
          onChange={onVolume}
        />
      )}

      <div className="btn-row">
        <label className={`btn btn--grow upload-btn ${busy ? 'is-disabled' : ''}`} title="Use your own voice recording for this line">
          <Upload size={14} />
          {track && track.source === 'recording' ? 'Replace recording' : 'Upload recording'}
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) onUpload(file)
              event.target.value = ''
            }}
          />
        </label>
        {track && (
          <button type="button" className="btn btn--grow btn--danger-ghost" onClick={onRemove} disabled={busy} title="Remove the voice from this line">
            <Trash2 size={14} />
            Remove voice
          </button>
        )}
      </div>
      <p className="hint">
        <Mic size={11} /> The voice clip sits on the Voiceover track. Drag it or trim its edges on the timeline: the subtitle follows the audio.
        Uploaded recordings can be MP3, WAV, M4A, OGG or WebM up to 12 MB.
      </p>
    </div>
  )
}

/** Plays a stored line straight from a button (used by quick actions). */
export async function playStoredVoice(dataUrl: string, volume: number): Promise<void> {
  await playVoiceDataUrl(dataUrl, volume)
}

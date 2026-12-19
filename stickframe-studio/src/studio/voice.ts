import type { VoiceSettings } from './types'

/** The open TTS model that runs in the browser. Free, no account, no API key. */
export const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'
export const TTS_SAMPLE_RATE = 24000

export type VoiceGender = 'female' | 'male'
export type VoiceAccent = 'American' | 'British'

export interface VoiceMeta {
  id: string
  name: string
  gender: VoiceGender
  accent: VoiceAccent
  hint: string
}

/** All English voices in the Kokoro v1.0 model: 20 American and 8 British, male and female. */
export const VOICE_LIST: VoiceMeta[] = [
  { id: 'af_heart', name: 'Heart', gender: 'female', accent: 'American', hint: 'Warm and clear. A safe lead voice.' },
  { id: 'af_bella', name: 'Bella', gender: 'female', accent: 'American', hint: 'Bright and expressive.' },
  { id: 'af_nova', name: 'Nova', gender: 'female', accent: 'American', hint: 'Confident and crisp.' },
  { id: 'af_sarah', name: 'Sarah', gender: 'female', accent: 'American', hint: 'Calm and friendly.' },
  { id: 'af_sky', name: 'Sky', gender: 'female', accent: 'American', hint: 'Light and youthful.' },
  { id: 'af_aoede', name: 'Aoede', gender: 'female', accent: 'American', hint: 'Soft and smooth.' },
  { id: 'af_kore', name: 'Kore', gender: 'female', accent: 'American', hint: 'Direct and lively.' },
  { id: 'af_nicole', name: 'Nicole', gender: 'female', accent: 'American', hint: 'Quiet and airy.' },
  { id: 'af_river', name: 'River', gender: 'female', accent: 'American', hint: 'Relaxed and even.' },
  { id: 'af_alloy', name: 'Alloy', gender: 'female', accent: 'American', hint: 'Neutral and plain.' },
  { id: 'af_jessica', name: 'Jessica', gender: 'female', accent: 'American', hint: 'Casual and quick.' },
  { id: 'am_michael', name: 'Michael', gender: 'male', accent: 'American', hint: 'Steady and natural.' },
  { id: 'am_adam', name: 'Adam', gender: 'male', accent: 'American', hint: 'Clear and direct.' },
  { id: 'am_fenrir', name: 'Fenrir', gender: 'male', accent: 'American', hint: 'Deep and bold.' },
  { id: 'am_onyx', name: 'Onyx', gender: 'male', accent: 'American', hint: 'Low and heavy.' },
  { id: 'am_puck', name: 'Puck', gender: 'male', accent: 'American', hint: 'Playful and upbeat.' },
  { id: 'am_echo', name: 'Echo', gender: 'male', accent: 'American', hint: 'Bright and young.' },
  { id: 'am_eric', name: 'Eric', gender: 'male', accent: 'American', hint: 'Firm and friendly.' },
  { id: 'am_liam', name: 'Liam', gender: 'male', accent: 'American', hint: 'Easy and modern.' },
  { id: 'am_santa', name: 'Santa', gender: 'male', accent: 'American', hint: 'Older and jolly.' },
  { id: 'bf_emma', name: 'Emma', gender: 'female', accent: 'British', hint: 'Polite and refined.' },
  { id: 'bf_alice', name: 'Alice', gender: 'female', accent: 'British', hint: 'Gentle storyteller.' },
  { id: 'bf_isabella', name: 'Isabella', gender: 'female', accent: 'British', hint: 'Warm and elegant.' },
  { id: 'bf_lily', name: 'Lily', gender: 'female', accent: 'British', hint: 'Soft and light.' },
  { id: 'bm_george', name: 'George', gender: 'male', accent: 'British', hint: 'Classic narrator.' },
  { id: 'bm_daniel', name: 'Daniel', gender: 'male', accent: 'British', hint: 'Even and calm.' },
  { id: 'bm_fable', name: 'Fable', gender: 'male', accent: 'British', hint: 'Expressive storyteller.' },
  { id: 'bm_lewis', name: 'Lewis', gender: 'male', accent: 'British', hint: 'Rich and measured.' },
]

export const VOICE_MAP: Record<string, VoiceMeta> = Object.fromEntries(VOICE_LIST.map((voice) => [voice.id, voice]))

export function voiceMeta(id: string): VoiceMeta {
  return VOICE_MAP[id] ?? VOICE_LIST[0]
}

export function voiceLabel(id: string): string {
  const meta = voiceMeta(id)
  return `${meta.name} · ${meta.accent} ${meta.gender === 'female' ? 'female' : 'male'}`
}

export const DEFAULT_NARRATOR_VOICE: VoiceSettings = {
  voiceId: 'bm_george',
  speed: 0.96,
  pitch: -1,
  volume: 1,
  pauseMs: 320,
}

export const DEFAULT_CHARACTER_VOICE: VoiceSettings = {
  voiceId: 'af_heart',
  speed: 1,
  pitch: 0,
  volume: 1,
  pauseMs: 220,
}

export const VOICE_LIMITS = {
  speed: { min: 0.6, max: 1.6, step: 0.02 },
  pitch: { min: -6, max: 6, step: 0.5 },
  volume: { min: 0, max: 1, step: 0.01 },
  pauseMs: { min: 0, max: 1500, step: 20 },
  ducking: { min: 0, max: 0.9, step: 0.05 },
}

/** Body presets. Each one sets real speed, pitch and pause values for the voice. */
export interface DeliveryPreset {
  id: string
  label: string
  hint: string
  patch: Pick<VoiceSettings, 'speed' | 'pitch' | 'pauseMs'>
}

export const DELIVERY_PRESETS: DeliveryPreset[] = [
  { id: 'neutral', label: 'Neutral', hint: 'Even, everyday delivery', patch: { speed: 1, pitch: 0, pauseMs: 220 } },
  { id: 'warm', label: 'Warm', hint: 'Slower and lower, like a bedtime story', patch: { speed: 0.92, pitch: -1, pauseMs: 340 } },
  { id: 'excited', label: 'Excited', hint: 'Faster and higher, full of energy', patch: { speed: 1.14, pitch: 2, pauseMs: 140 } },
  { id: 'calm', label: 'Calm', hint: 'Unhurried with longer pauses', patch: { speed: 0.86, pitch: -0.5, pauseMs: 460 } },
  { id: 'dramatic', label: 'Dramatic', hint: 'Deep, slow and heavy', patch: { speed: 0.84, pitch: -2.5, pauseMs: 520 } },
]

export function normalizeVoiceSettings(raw: unknown, fallback: VoiceSettings): VoiceSettings {
  if (typeof raw !== 'object' || raw === null) return { ...fallback }
  const value = raw as Record<string, unknown>
  const num = (key: string, base: number, min: number, max: number): number => {
    const next = typeof value[key] === 'number' && Number.isFinite(value[key] as number) ? (value[key] as number) : base
    return Math.min(max, Math.max(min, next))
  }
  const voiceId = typeof value.voiceId === 'string' && VOICE_MAP[value.voiceId] ? value.voiceId : fallback.voiceId
  return {
    voiceId,
    speed: num('speed', fallback.speed, VOICE_LIMITS.speed.min, VOICE_LIMITS.speed.max),
    pitch: num('pitch', fallback.pitch, VOICE_LIMITS.pitch.min, VOICE_LIMITS.pitch.max),
    volume: num('volume', fallback.volume, VOICE_LIMITS.volume.min, VOICE_LIMITS.volume.max),
    pauseMs: num('pauseMs', fallback.pauseMs, VOICE_LIMITS.pauseMs.min, VOICE_LIMITS.pauseMs.max),
  }
}

/** True when a synthesized line was made with different settings than the voice has now. */
export function voiceTrackIsStale(track: Pick<VoiceSettings, 'voiceId' | 'speed' | 'pitch' | 'pauseMs'>, settings: VoiceSettings): boolean {
  if (track.voiceId !== settings.voiceId) return true
  if (Math.abs(track.speed - settings.speed) > 0.005) return true
  if (Math.abs(track.pitch - settings.pitch) > 0.005) return true
  if (Math.abs(track.pauseMs - settings.pauseMs) > 0.5) return true
  return false
}

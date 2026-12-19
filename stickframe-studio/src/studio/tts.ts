import { DEFAULT_CHARACTER_VOICE, KOKORO_MODEL, TTS_SAMPLE_RATE, VOICE_MAP } from './voice'
import type { VoiceSettings } from './types'

/**
 * Text-to-speech engine: Kokoro 82M, an open-source neural voice model
 * (Apache 2.0). It runs fully inside the browser through kokoro-js and
 * onnxruntime-web. It is free and needs no account, no API key and no server.
 * The first use downloads the model (about 90 MB) from Hugging Face; the
 * browser keeps it in its cache after that.
 */

type KokoroInstance = import('kokoro-js').KokoroTTS

export type TtsStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface TtsLoadState {
  status: TtsStatus
  percent: number
  file: string
  message: string
}

let instance: KokoroInstance | null = null
let loading: Promise<KokoroInstance> | null = null
let loadState: TtsLoadState = { status: 'idle', percent: 0, file: '', message: '' }
const loadListeners = new Set<(state: TtsLoadState) => void>()

function setLoadState(next: TtsLoadState): void {
  loadState = next
  for (const listener of loadListeners) listener(next)
}

export function subscribeTtsLoad(listener: (state: TtsLoadState) => void): () => void {
  loadListeners.add(listener)
  listener(loadState)
  return () => loadListeners.delete(listener)
}

export function getTtsLoadState(): TtsLoadState {
  return loadState
}

export function isTtsReady(): boolean {
  return instance !== null
}

function friendlyLoadError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error ?? '')
  if (/fetch|network|load|Failed/i.test(text)) {
    return 'The voice model could not be downloaded. Check your internet connection, then try again.'
  }
  if (/memory|allocat|abort/i.test(text)) {
    return 'This device ran out of memory while loading the voice model. Close other tabs and try again.'
  }
  return 'The voice engine could not start in this browser. Use a recent desktop Chrome, Edge or Firefox.'
}

/** Loads the Kokoro model once. Later calls share the same instance. */
export async function loadTts(): Promise<KokoroInstance> {
  if (instance) return instance
  if (loading) return loading

  setLoadState({ status: 'loading', percent: 0, file: '', message: 'Downloading the voice model…' })
  loading = (async () => {
    const mod = await import('kokoro-js')
    const files = new Map<string, { loaded: number; total: number }>()
    const tts = await mod.KokoroTTS.from_pretrained(KOKORO_MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (event: unknown) => {
        const info = event as { status?: string; file?: string; loaded?: number; total?: number }
        if (info?.status === 'progress' && typeof info.total === 'number' && info.total > 0) {
          files.set(info.file ?? 'model', { loaded: info.loaded ?? 0, total: info.total })
          let loaded = 0
          let total = 0
          for (const item of files.values()) {
            loaded += item.loaded
            total += item.total
          }
          setLoadState({
            status: 'loading',
            percent: total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0,
            file: info.file ?? '',
            message: 'Downloading the voice model…',
          })
        } else if (info?.status === 'ready') {
          setLoadState({ status: 'loading', percent: 99, file: '', message: 'Starting the voice engine…' })
        }
      },
    })
    instance = tts
    setLoadState({ status: 'ready', percent: 100, file: '', message: 'Voice engine ready' })
    return tts
  })().catch((error) => {
    loading = null
    setLoadState({ status: 'error', percent: 0, file: '', message: friendlyLoadError(error) })
    throw error
  })
  return loading
}

/* ------------------------------ text handling ------------------------------ */

function chunkLongSentence(sentence: string, maxLength = 260): string[] {
  if (sentence.length <= maxLength) return [sentence]
  const pieces: string[] = []
  let rest = sentence
  while (rest.length > maxLength) {
    let cut = -1
    for (const mark of [', ', '; ', ': ', ' — ', ' ']) {
      const at = rest.lastIndexOf(mark, maxLength)
      if (at > maxLength * 0.4) {
        cut = at
        break
      }
    }
    if (cut < 0) cut = maxLength
    pieces.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).replace(/^[,;:\s—-]+/, '')
  }
  if (rest.trim()) pieces.push(rest.trim())
  return pieces
}

/** Splits a line into sentences so pauses can be placed between them. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const parts = clean.match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g) ?? [clean]
  const sentences: string[] = []
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed) sentences.push(...chunkLongSentence(trimmed))
  }
  return sentences
}

/* ------------------------------ audio helpers ------------------------------ */

function concatSamples(chunks: Float32Array[]): Float32Array {
  let length = 0
  for (const chunk of chunks) length += chunk.length
  const out = new Float32Array(length)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}

/** Reads the samples faster (factor > 1 raises pitch) or slower (factor < 1 lowers pitch). */
function resample(samples: Float32Array, factor: number): Float32Array {
  const outLength = Math.max(1, Math.floor(samples.length / factor))
  const out = new Float32Array(outLength)
  for (let index = 0; index < outLength; index += 1) {
    const pos = index * factor
    const left = Math.floor(pos)
    const right = Math.min(samples.length - 1, left + 1)
    const frac = pos - left
    out[index] = samples[left] * (1 - frac) + samples[right] * frac
  }
  return out
}

/** Removes near-silent edges so the spoken line lines up tightly with its subtitle. */
function trimSilence(samples: Float32Array, sampleRate: number): Float32Array {
  const threshold = 0.004
  let start = 0
  while (start < samples.length && Math.abs(samples[start]) < threshold) start += 1
  let end = samples.length
  while (end > start && Math.abs(samples[end - 1]) < threshold) end -= 1
  const pad = Math.round(sampleRate * 0.04)
  start = Math.max(0, start - pad)
  end = Math.min(samples.length, end + pad)
  if (end - start < sampleRate * 0.1) return samples
  return samples.slice(start, end)
}

function normalizePeak(samples: Float32Array): Float32Array {
  let peak = 0
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.abs(samples[index])
    if (value > peak) peak = value
  }
  if (peak < 0.5 || peak > 0.98) {
    const gain = peak > 0 ? 0.92 / peak : 1
    const out = new Float32Array(samples.length)
    for (let index = 0; index < samples.length; index += 1) out[index] = samples[index] * gain
    return out
  }
  return samples
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return btoa(binary)
}

/** Encodes mono 16-bit PCM samples as a WAV data URL. */
export function encodeWav(samples: Float32Array, sampleRate: number): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const writeText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index))
  }
  writeText(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeText(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (let index = 0; index < samples.length; index += 1, offset += 2) {
    const clamped = Math.max(-1, Math.min(1, samples[index]))
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
  }
  return `data:audio/wav;base64,${bytesToBase64(new Uint8Array(buffer))}`
}

/* ------------------------------ synthesis ------------------------------ */

export interface SynthProgress {
  part: number
  total: number
}

export interface SynthResult {
  dataUrl: string
  duration: number
  voiceId: string
  parts: number
}

/**
 * Turns text into speech with the chosen Kokoro voice. Speed, pitch and
 * sentence pauses come from the voice settings. Returns a WAV data URL.
 */
export async function synthesizeSpeech(
  text: string,
  settings: VoiceSettings,
  onProgress?: (progress: SynthProgress) => void,
): Promise<SynthResult> {
  const sentences = splitSentences(text)
  if (sentences.length === 0) throw new Error('Type a line of dialogue or narration first.')
  const tts = await loadTts()
  const voiceId = VOICE_MAP[settings.voiceId] ? settings.voiceId : DEFAULT_CHARACTER_VOICE.voiceId

  // Resampling raises or lowers the pitch. The generator runs faster or slower
  // by the same factor so the final length still follows the speed setting.
  const pitchFactor = Math.pow(2, settings.pitch / 12)
  const genSpeed = Math.min(2.4, Math.max(0.35, settings.speed / pitchFactor))
  const pauseSamples = Math.round((Math.max(0, settings.pauseMs) / 1000) * TTS_SAMPLE_RATE)

  const chunks: Float32Array[] = []
  for (let index = 0; index < sentences.length; index += 1) {
    onProgress?.({ part: index + 1, total: sentences.length })
    // Let the browser paint the progress before each (blocking) model call.
    await new Promise((resolve) => setTimeout(resolve, 0))
    const result = (await tts.generate(sentences[index], { voice: voiceId as never, speed: genSpeed })) as unknown as {
      audio?: Float32Array
    }
    const samples = result?.audio
    if (!(samples instanceof Float32Array) || samples.length === 0) {
      throw new Error('The voice engine returned no audio for that line. Try again.')
    }
    chunks.push(samples)
    if (index < sentences.length - 1 && pauseSamples > 0) chunks.push(new Float32Array(pauseSamples))
  }

  const raw = concatSamples(chunks)
  const shifted = Math.abs(pitchFactor - 1) > 0.001 ? resample(raw, pitchFactor) : raw
  const trimmed = trimSilence(shifted, TTS_SAMPLE_RATE)
  const final = normalizePeak(trimmed)
  const dataUrl = encodeWav(final, TTS_SAMPLE_RATE)
  return { dataUrl, duration: final.length / TTS_SAMPLE_RATE, voiceId, parts: sentences.length }
}

/** A short sample line used by the voice preview buttons. */
export function voiceSampleText(_voiceId: string, name: string): string {
  return `Hi, I'm ${name}! This is my voice.`
}

/* ------------------------------ preview playback ------------------------------ */

let previewContext: AudioContext | null = null
let previewSource: AudioBufferSourceNode | null = null
let previewGeneration = 0

function stopPreviewSource(): void {
  if (!previewSource) return
  try {
    previewSource.onended = null
    previewSource.stop()
  } catch {
    // Already stopped.
  }
  try {
    previewSource.disconnect()
  } catch {
    // Already disconnected.
  }
  previewSource = null
}

export function stopVoicePreview(): void {
  previewGeneration += 1
  stopPreviewSource()
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const comma = dataUrl.indexOf(',')
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

async function ensurePreviewContext(): Promise<AudioContext> {
  if (!previewContext || previewContext.state === 'closed') previewContext = new AudioContext()
  if (previewContext.state === 'suspended') await previewContext.resume().catch(() => undefined)
  return previewContext
}

/** Plays an audio data URL (generated line, recording, or sample) through the preview output. */
export async function playVoiceDataUrl(dataUrl: string, volume = 1): Promise<void> {
  const generation = (previewGeneration += 1)
  stopPreviewSource()
  const ctx = await ensurePreviewContext()
  const buffer = await ctx.decodeAudioData(dataUrlToArrayBuffer(dataUrl))
  if (generation !== previewGeneration) return
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = Math.max(0, Math.min(1.2, volume))
  source.connect(gain)
  gain.connect(ctx.destination)
  source.onended = () => {
    if (previewSource === source) previewSource = null
  }
  source.start()
  previewSource = source
}

const sampleCache = new Map<string, SynthResult>()

/** Generates and plays a voice sample with the given settings, without storing anything. */
export async function previewVoice(settings: VoiceSettings, name: string): Promise<void> {
  const text = voiceSampleText(settings.voiceId, name)
  const key = JSON.stringify([text, settings.voiceId, settings.speed, settings.pitch, settings.pauseMs])
  let result = sampleCache.get(key)
  if (!result) {
    result = await synthesizeSpeech(text, settings)
    if (sampleCache.size >= 12) {
      const oldest = sampleCache.keys().next()
      if (!oldest.done) sampleCache.delete(oldest.value)
    }
    sampleCache.set(key, result)
  }
  await playVoiceDataUrl(result.dataUrl, settings.volume)
}

import { clamp, DEFAULT_MIXER, sceneStarts, totalDuration } from './project'
import type { MixerState, MusicAsset, Project, SfxId } from './types'
import { getVoiceAudio } from './voiceStore'

/** Effective bus levels after mute and solo switches. Zero means the bus is silent. */
export function mixerGains(mix: MixerState): { master: number; voice: number; music: number; sfx: number } {
  const anySolo = mix.soloVoice || mix.soloMusic || mix.soloSfx
  return {
    master: mix.muteMaster ? 0 : clamp(mix.master, 0, 1),
    voice: mix.muteVoice || (anySolo && !mix.soloVoice) ? 0 : clamp(mix.voice, 0, 1),
    music: mix.muteMusic || (anySolo && !mix.soloMusic) ? 0 : clamp(mix.music, 0, 1),
    sfx: mix.muteSfx || (anySolo && !mix.soloSfx) ? 0 : clamp(mix.sfx, 0, 1),
  }
}

/** Music ducks to this share of its level while a voice clip is speaking. */
type DuckInfo = { intervals: Array<[number, number]>; level: number }

function isDuckedAt(intervals: Array<[number, number]>, time: number): boolean {
  for (const [start, end] of intervals) {
    if (time >= start - 0.14 && time <= end + 0.08) return true
  }
  return false
}

/**
 * Writes the music level over time. While a voice speaks, the level ramps down
 * to `duck.level` of the normal level so dialogue always stays on top.
 */
function scheduleMusicGain(gain: AudioParam, when: number, end: number, level: number, duck: DuckInfo | null): void {
  const realEnd = end - 0.16
  if (!duck || duck.intervals.length === 0 || duck.level >= 0.999) {
    gain.setValueAtTime(level, when)
  } else {
    const step = 0.08
    const levelAt = (t: number) => level * (isDuckedAt(duck.intervals, t) ? duck.level : 1)
    gain.setValueAtTime(levelAt(when), when)
    let t = when + step
    for (; t < realEnd; t += step) gain.linearRampToValueAtTime(levelAt(t), t)
    if (realEnd > when + 0.01) gain.setValueAtTime(levelAt(realEnd), realEnd)
  }
  if (end - when > 0.35) {
    const fadeFrom = Math.max(when + 0.02, end - 0.16)
    const base = level * (duck && isDuckedAt(duck.intervals, fadeFrom) ? duck.level : 1)
    gain.setValueAtTime(base, fadeFrom)
    gain.linearRampToValueAtTime(0.0001, end)
  }
}

/* ------------------------------ shared helpers ------------------------------ */

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let seed = 1337
  for (let index = 0; index < data.length; index += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    data[index] = (seed / 4294967296) * 2 - 1
  }
  return buffer
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

function getNoise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = noiseBuffer(ctx)
    noiseCache.set(ctx, buffer)
  }
  return buffer
}

interface OscOptions {
  freq: number
  freqEnd?: number
  type: OscillatorType
  when: number
  dur: number
  gain: number
  attack?: number
  decay?: number
  sustain?: number
  release?: number
  filterHz?: number
  filterQ?: number
  detune?: number
}

function playOsc(ctx: BaseAudioContext, dest: AudioNode, options: OscOptions): void {
  const when = Math.max(0, options.when)
  const osc = ctx.createOscillator()
  osc.type = options.type
  osc.frequency.setValueAtTime(Math.max(20, options.freq), when)
  if (options.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.freqEnd), when + options.dur)
  if (options.detune) osc.detune.value = options.detune

  let tail: AudioNode = osc
  if (options.filterHz) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = options.filterHz
    filter.Q.value = options.filterQ ?? 0.7
    osc.connect(filter)
    tail = filter
  }
  const envelope = ctx.createGain()
  tail.connect(envelope)
  envelope.connect(dest)

  const attack = options.attack ?? 0.008
  const peak = Math.max(0.0002, options.gain)
  const g = envelope.gain
  g.setValueAtTime(0.0001, when)
  g.exponentialRampToValueAtTime(peak, when + attack)
  let stopAt = when + options.dur + 0.04
  if (options.sustain !== undefined) {
    const sustain = Math.max(0.0002, peak * options.sustain)
    const decay = options.decay ?? 0.08
    g.exponentialRampToValueAtTime(sustain, when + attack + decay)
    g.setValueAtTime(sustain, when + options.dur)
    g.exponentialRampToValueAtTime(0.0001, when + options.dur + (options.release ?? 0.08))
    stopAt = when + options.dur + (options.release ?? 0.08) + 0.03
  } else {
    g.exponentialRampToValueAtTime(0.0001, when + Math.max(options.dur, attack + 0.02))
    stopAt = when + Math.max(options.dur, attack + 0.02) + 0.03
  }
  osc.start(when)
  osc.stop(stopAt)
}

interface NoiseOptions {
  when: number
  dur: number
  gain: number
  attack?: number
  filterType?: BiquadFilterType
  filterHz?: number
  filterHzEnd?: number
  filterHzMid?: number
  q?: number
}

function playNoise(ctx: BaseAudioContext, dest: AudioNode, options: NoiseOptions): void {
  const when = Math.max(0, options.when)
  const source = ctx.createBufferSource()
  source.buffer = getNoise(ctx)
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = options.filterType ?? 'bandpass'
  filter.Q.value = options.q ?? 0.9
  const startHz = options.filterHz ?? 1200
  filter.frequency.setValueAtTime(Math.max(20, startHz), when)
  if (options.filterHzMid) filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.filterHzMid), when + options.dur * 0.45)
  if (options.filterHzEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.filterHzEnd), when + options.dur)
  source.connect(filter)

  const envelope = ctx.createGain()
  filter.connect(envelope)
  envelope.connect(dest)
  const attack = options.attack ?? Math.min(0.02, options.dur * 0.25)
  const g = envelope.gain
  g.setValueAtTime(0.0001, when)
  g.exponentialRampToValueAtTime(Math.max(0.0002, options.gain), when + attack)
  g.exponentialRampToValueAtTime(0.0001, when + options.dur)
  source.start(when)
  source.stop(when + options.dur + 0.04)
}

function playKick(ctx: BaseAudioContext, dest: AudioNode, when: number, gain: number): void {
  playOsc(ctx, dest, {
    freq: 150,
    freqEnd: 44,
    type: 'sine',
    when,
    dur: 0.24,
    gain,
    attack: 0.004,
    sustain: 0.18,
    decay: 0.08,
    release: 0.05,
  })
}

/* ------------------------------ built-in music ------------------------------ */

type DrumStyle = 'soft' | 'drive' | 'heart' | 'clap'

interface TrackDef {
  bpm: number
  chords: number[][]
  roots: number[]
  arp: Array<number | null>
  arpStepBeats: number
  arpOctave: number
  padWave: OscillatorType
  padGain: number
  padFilter: number
  arpWave: OscillatorType
  arpGain: number
  arpFilter: number
  bassWave: OscillatorType
  bassGain: number
  bassBeats: number[]
  bassLen: number
  drum: DrumStyle
}

const TRACKS: Record<string, TrackDef> = {
  sunrise: {
    bpm: 96,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]],
    roots: [36, 33, 41, 43],
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    arpStepBeats: 0.5,
    arpOctave: 12,
    padWave: 'triangle',
    padGain: 0.05,
    padFilter: 1800,
    arpWave: 'sine',
    arpGain: 0.11,
    arpFilter: 3200,
    bassWave: 'sine',
    bassGain: 0.26,
    bassBeats: [0, 2],
    bassLen: 1.6,
    drum: 'soft',
  },
  chase: {
    bpm: 140,
    chords: [[62, 65, 69, 74], [58, 62, 65, 70], [53, 57, 60, 65], [55, 60, 64, 67]],
    roots: [38, 34, 41, 36],
    arp: [0, 1, 2, 1, 3, 1, 2, 1, 0, 1, 2, 1, 3, 2, 1, 0],
    arpStepBeats: 0.25,
    arpOctave: 12,
    padWave: 'sawtooth',
    padGain: 0.02,
    padFilter: 900,
    arpWave: 'sawtooth',
    arpGain: 0.06,
    arpFilter: 2400,
    bassWave: 'sawtooth',
    bassGain: 0.115,
    bassBeats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
    bassLen: 0.42,
    drum: 'drive',
  },
  tension: {
    bpm: 84,
    chords: [[62, 65, 69, 76], [58, 62, 65, 69], [55, 58, 62, 65], [57, 61, 64, 67]],
    roots: [38, 34, 43, 33],
    arp: [0, null, null, 2, null, null, 1, null],
    arpStepBeats: 0.5,
    arpOctave: 12,
    padWave: 'sine',
    padGain: 0.065,
    padFilter: 1500,
    arpWave: 'triangle',
    arpGain: 0.115,
    arpFilter: 2200,
    bassWave: 'sine',
    bassGain: 0.29,
    bassBeats: [0, 1, 2, 3],
    bassLen: 0.86,
    drum: 'heart',
  },
  victory: {
    bpm: 120,
    chords: [[60, 64, 67, 72], [59, 62, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69]],
    roots: [36, 43, 45, 41],
    arp: [0, 1, 2, 3, 2, 3, 2, 1],
    arpStepBeats: 0.5,
    arpOctave: 12,
    padWave: 'triangle',
    padGain: 0.055,
    padFilter: 2000,
    arpWave: 'triangle',
    arpGain: 0.1,
    arpFilter: 3000,
    bassWave: 'triangle',
    bassGain: 0.21,
    bassBeats: [0, 1, 2, 3],
    bassLen: 0.8,
    drum: 'clap',
  },
}

function playPad(ctx: BaseAudioContext, dest: AudioNode, midi: number, when: number, barDur: number, def: TrackDef): void {
  const freq = midiToFreq(midi)
  for (const detune of [-6, 6]) {
    playOsc(ctx, dest, {
      freq,
      type: def.padWave,
      when,
      dur: barDur,
      gain: def.padGain,
      attack: 0.22,
      decay: 0.18,
      sustain: 0.82,
      release: 0.32,
      filterHz: def.padFilter,
      detune,
    })
  }
}

function playDrums(ctx: BaseAudioContext, dest: AudioNode, style: DrumStyle, barStart: number, beat: number, end: number): void {
  const at = (offset: number) => barStart + offset * beat
  const allowed = (offset: number) => at(offset) < end - 0.04

  if (style === 'soft') {
    if (allowed(0)) playKick(ctx, dest, at(0), 0.3)
    if (allowed(2)) playKick(ctx, dest, at(2), 0.24)
    for (let step = 0; step < 8; step += 1) {
      if (!allowed(step * 0.5)) continue
      playNoise(ctx, dest, { when: at(step * 0.5), dur: 0.045, gain: step % 2 === 0 ? 0.04 : 0.024, filterType: 'highpass', filterHz: 7500 })
    }
    return
  }
  if (style === 'drive') {
    for (let b = 0; b < 4; b += 1) if (allowed(b)) playKick(ctx, dest, at(b), 0.4)
    for (const b of [1, 3]) {
      if (!allowed(b)) continue
      playNoise(ctx, dest, { when: at(b), dur: 0.14, gain: 0.16, filterType: 'bandpass', filterHz: 1700, q: 0.7 })
    }
    for (let step = 0; step < 8; step += 1) {
      if (!allowed(step * 0.5)) continue
      playNoise(ctx, dest, { when: at(step * 0.5), dur: 0.04, gain: 0.038, filterType: 'highpass', filterHz: 8200 })
    }
    return
  }
  if (style === 'heart') {
    for (const offset of [0, 0.36, 2, 2.36]) {
      if (allowed(offset)) playKick(ctx, dest, at(offset), offset % 2 === 0 ? 0.3 : 0.2)
    }
    return
  }
  // clap
  if (allowed(0)) playKick(ctx, dest, at(0), 0.36)
  if (allowed(2)) playKick(ctx, dest, at(2), 0.36)
  for (const b of [1, 3]) {
    if (!allowed(b)) continue
    playNoise(ctx, dest, { when: at(b), dur: 0.13, gain: 0.15, filterType: 'bandpass', filterHz: 1500, q: 1.1 })
    playNoise(ctx, dest, { when: at(b) + 0.018, dur: 0.1, gain: 0.08, filterType: 'bandpass', filterHz: 1900, q: 1.2 })
  }
  for (let step = 0; step < 8; step += 1) {
    if (!allowed(step * 0.5)) continue
    playNoise(ctx, dest, { when: at(step * 0.5), dur: 0.04, gain: 0.034, filterType: 'highpass', filterHz: 8000 })
  }
}

function scheduleBuiltinMusic(ctx: BaseAudioContext, dest: AudioNode, trackId: string, when: number, duration: number, volume: number, duck: DuckInfo | null = null): void {
  const def = TRACKS[trackId]
  if (!def) return
  const end = when + duration
  const out = ctx.createGain()
  out.connect(dest)
  const level = Math.max(0.0002, volume * 1.15)
  scheduleMusicGain(out.gain, when, end, level, duck)

  const beat = 60 / def.bpm
  const barDur = beat * 4
  const arpStep = def.arpStepBeats * beat
  for (let barIndex = 0, barStart = when; barStart < end - 0.03; barIndex += 1, barStart += barDur) {
    const chord = def.chords[barIndex % def.chords.length]
    const root = def.roots[barIndex % def.roots.length]

    for (const midi of chord) playPad(ctx, out, midi, barStart, barDur, def)

    for (const offset of def.bassBeats) {
      const noteStart = barStart + offset * beat
      if (noteStart >= end - 0.04) continue
      playOsc(ctx, out, {
        freq: midiToFreq(root),
        type: def.bassWave,
        when: noteStart,
        dur: beat * def.bassLen,
        gain: def.bassGain,
        attack: 0.012,
        decay: 0.06,
        sustain: 0.68,
        release: 0.06,
        filterHz: def.bassWave === 'sawtooth' ? 520 : undefined,
      })
    }

    for (let step = 0; step < def.arp.length; step += 1) {
      const noteStart = barStart + step * arpStep
      if (noteStart >= end - 0.04) break
      const degree = def.arp[step]
      if (degree === null) continue
      const midi = chord[degree % chord.length] + def.arpOctave + (degree >= chord.length ? 12 : 0)
      const ring = def.arpWave === 'sine' ? Math.max(0.45, arpStep * 3.2) : Math.max(0.17, arpStep * 1.8)
      playOsc(ctx, out, {
        freq: midiToFreq(midi),
        type: def.arpWave,
        when: noteStart,
        dur: ring,
        gain: def.arpGain,
        attack: 0.006,
        filterHz: def.arpFilter,
      })
    }

    playDrums(ctx, out, def.drum, barStart, beat, end)
  }
}

/* ------------------------------ sound effects ------------------------------ */

function scheduleSfx(ctx: BaseAudioContext, dest: AudioNode, kind: SfxId, when: number, volume: number): void {
  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(dest)

  switch (kind) {
    case 'punch':
      playOsc(ctx, out, { freq: 175, freqEnd: 48, type: 'sine', when, dur: 0.2, gain: 0.95, attack: 0.004, sustain: 0.2, decay: 0.08, release: 0.05 })
      playNoise(ctx, out, { when: when + 0.005, dur: 0.075, gain: 0.38, filterType: 'bandpass', filterHz: 1150, q: 0.8 })
      break
    case 'kick':
      playOsc(ctx, out, { freq: 145, freqEnd: 40, type: 'sine', when, dur: 0.28, gain: 1, attack: 0.004, sustain: 0.22, decay: 0.09, release: 0.08 })
      playNoise(ctx, out, { when: when + 0.006, dur: 0.12, gain: 0.36, filterType: 'bandpass', filterHz: 520, q: 0.8 })
      break
    case 'block':
      playOsc(ctx, out, { freq: 760, type: 'triangle', when, dur: 0.05, gain: 0.32, attack: 0.002 })
      playOsc(ctx, out, { freq: 470, type: 'triangle', when: when + 0.028, dur: 0.06, gain: 0.26, attack: 0.002 })
      playNoise(ctx, out, { when, dur: 0.025, gain: 0.24, filterType: 'highpass', filterHz: 1800 })
      break
    case 'whoosh':
      playNoise(ctx, out, { when, dur: 0.34, gain: 0.55, attack: 0.14, filterType: 'bandpass', filterHz: 360, filterHzMid: 2300, filterHzEnd: 430, q: 1.15 })
      break
    case 'jump':
      playOsc(ctx, out, { freq: 240, freqEnd: 690, type: 'sine', when, dur: 0.25, gain: 0.3, attack: 0.012, sustain: 0.6, decay: 0.05, release: 0.06 })
      break
    case 'land':
      playOsc(ctx, out, { freq: 125, freqEnd: 40, type: 'sine', when, dur: 0.26, gain: 0.85, attack: 0.004, sustain: 0.2, decay: 0.07, release: 0.05 })
      playNoise(ctx, out, { when, dur: 0.16, gain: 0.4, filterType: 'lowpass', filterHz: 380, q: 0.7 })
      break
    case 'footstep':
      playOsc(ctx, out, { freq: 92, freqEnd: 54, type: 'sine', when, dur: 0.085, gain: 0.55, attack: 0.004, sustain: 0.2, decay: 0.03, release: 0.04 })
      playNoise(ctx, out, { when, dur: 0.05, gain: 0.16, filterType: 'bandpass', filterHz: 480, q: 0.8 })
      break
    case 'runstep':
      playOsc(ctx, out, { freq: 130, freqEnd: 62, type: 'sine', when, dur: 0.07, gain: 0.6, attack: 0.003, sustain: 0.2, decay: 0.025, release: 0.035 })
      playNoise(ctx, out, { when, dur: 0.04, gain: 0.26, filterType: 'bandpass', filterHz: 1350, q: 0.9 })
      break
    case 'hit':
      playOsc(ctx, out, { freq: 165, freqEnd: 52, type: 'sine', when, dur: 0.18, gain: 0.85, attack: 0.003, sustain: 0.2, decay: 0.06, release: 0.05 })
      playNoise(ctx, out, { when: when + 0.004, dur: 0.09, gain: 0.42, filterType: 'bandpass', filterHz: 950, q: 0.8 })
      playNoise(ctx, out, { when, dur: 0.035, gain: 0.2, filterType: 'highpass', filterHz: 2600 })
      break
    case 'fall':
      playOsc(ctx, out, { freq: 112, freqEnd: 30, type: 'sine', when, dur: 0.4, gain: 1, attack: 0.004, sustain: 0.24, decay: 0.1, release: 0.12 })
      playNoise(ctx, out, { when, dur: 0.34, gain: 0.52, filterType: 'lowpass', filterHz: 280, q: 0.7 })
      playNoise(ctx, out, { when: when + 0.12, dur: 0.07, gain: 0.16, filterType: 'bandpass', filterHz: 900, q: 1.2 })
      playNoise(ctx, out, { when: when + 0.24, dur: 0.06, gain: 0.1, filterType: 'bandpass', filterHz: 1300, q: 1.2 })
      break
    case 'cheer':
      for (let index = 0; index < 4; index += 1) {
        playOsc(ctx, out, { freq: [659, 880, 1109, 1319][index], type: 'triangle', when: when + index * 0.075, dur: 0.3, gain: 0.2, attack: 0.006 })
        playOsc(ctx, out, { freq: [1319, 1760, 2218, 2637][index], type: 'sine', when: when + index * 0.075 + 0.01, dur: 0.22, gain: 0.07, attack: 0.006 })
      }
      break
    case 'ding':
      playOsc(ctx, out, { freq: 880, type: 'sine', when, dur: 0.65, gain: 0.24, attack: 0.004 })
      playOsc(ctx, out, { freq: 1320, type: 'sine', when, dur: 0.5, gain: 0.15, attack: 0.004 })
      playOsc(ctx, out, { freq: 1760, type: 'triangle', when, dur: 0.3, gain: 0.06, attack: 0.004 })
      break
    case 'pop':
      playOsc(ctx, out, { freq: 420, freqEnd: 980, type: 'sine', when, dur: 0.09, gain: 0.46, attack: 0.003 })
      break
    case 'riser':
      playNoise(ctx, out, { when, dur: 0.95, gain: 0.32, attack: 0.75, filterType: 'bandpass', filterHz: 320, filterHzEnd: 2800, q: 1.4 })
      playOsc(ctx, out, { freq: 150, freqEnd: 620, type: 'sawtooth', when, dur: 0.92, gain: 0.14, attack: 0.7, filterHz: 1600 })
      break
    case 'boom':
      playOsc(ctx, out, { freq: 72, freqEnd: 27, type: 'sine', when, dur: 0.95, gain: 0.95, attack: 0.004, sustain: 0.3, decay: 0.2, release: 0.2 })
      playNoise(ctx, out, { when, dur: 0.65, gain: 0.45, filterType: 'lowpass', filterHz: 190, q: 0.7 })
      break
  }
}

/* ------------------------------ project audio rendering ------------------------------ */

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const comma = dataUrl.indexOf(',')
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

const decodedAssets = new Map<string, AudioBuffer>()

async function decodeAsset(asset: MusicAsset): Promise<AudioBuffer> {
  const cached = decodedAssets.get(asset.id)
  if (cached) return cached
  const probe = new OfflineAudioContext(2, 1, 48000)
  const buffer = await probe.decodeAudioData(dataUrlToArrayBuffer(asset.dataUrl))
  decodedAssets.set(asset.id, buffer)
  return buffer
}

export function forgetDecodedAsset(assetId: string): void {
  decodedAssets.delete(assetId)
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.readAsDataURL(file)
  })
}

/** Decodes a user-selected voice recording and returns its data URL and exact length. */
export async function readVoiceRecording(file: File): Promise<{ dataUrl: string; duration: number; name: string }> {
  const dataUrl = await fileToDataUrl(file)
  const probe = new OfflineAudioContext(2, 1, 48000)
  let buffer: AudioBuffer
  try {
    buffer = await probe.decodeAudioData(dataUrlToArrayBuffer(dataUrl))
  } catch {
    throw new Error('This file could not be decoded as audio. Try an MP3, WAV, M4A, or OGG file.')
  }
  if (!Number.isFinite(buffer.duration) || buffer.duration < 0.2) {
    throw new Error('That recording is too short. Use a clip of at least half a second.')
  }
  const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 40) || 'Recording'
  return { dataUrl, duration: Math.round(buffer.duration * 1000) / 1000, name }
}

export async function readAudioFile(file: File): Promise<{ dataUrl: string; duration: number; name: string }> {
  const dataUrl = await fileToDataUrl(file)
  const probe = new OfflineAudioContext(2, 1, 48000)
  let buffer: AudioBuffer
  try {
    buffer = await probe.decodeAudioData(dataUrlToArrayBuffer(dataUrl))
  } catch {
    throw new Error('This file could not be decoded as audio. Try an MP3, WAV, M4A, or OGG file.')
  }
  if (!Number.isFinite(buffer.duration) || buffer.duration < 0.2) {
    throw new Error('That audio file is too short to use as music.')
  }
  const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 42) || 'Uploaded track'
  return { dataUrl, duration: Math.round(buffer.duration * 10) / 10, name }
}

function scheduleFileMusic(ctx: BaseAudioContext, dest: AudioNode, buffer: AudioBuffer, when: number, duration: number, volume: number, duck: DuckInfo | null = null): void {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  const level = Math.max(0.0002, volume * 1.05)
  const end = when + duration
  scheduleMusicGain(gain.gain, when, end, level, duck)
  source.connect(gain)
  gain.connect(dest)
  if (buffer.duration < duration - 0.02) {
    source.loop = true
  }
  source.start(when, 0, duration + 0.02)
}

const decodedVoices = new Map<string, AudioBuffer>()

async function decodeVoiceData(assetId: string, dataUrl: string): Promise<AudioBuffer> {
  const cached = decodedVoices.get(assetId)
  if (cached) return cached
  const probe = new OfflineAudioContext(2, 1, 48000)
  const buffer = await probe.decodeAudioData(dataUrlToArrayBuffer(dataUrl))
  decodedVoices.set(assetId, buffer)
  return buffer
}

export function forgetDecodedVoice(assetId: string): void {
  decodedVoices.delete(assetId)
  voiceDecodeFailures.delete(assetId)
}

// Asset ids whose audio is missing on this device (for example after clearing site data).
const voiceDecodeFailures = new Set<string>()

export function voiceAssetMissing(assetId: string): boolean {
  return voiceDecodeFailures.has(assetId)
}

interface ScheduledVoice {
  when: number
  offset: number
  play: number
  end: number
  volume: number
  assetId: string
  dataUrl: string
}

type StemKind = 'full' | 'voice' | 'music' | 'sfx'

interface MixBuses {
  master: GainNode
  voice: GainNode
  music: GainNode
  sfx: GainNode
}

function chainMaster(ctx: BaseAudioContext, master: GainNode, destination: AudioNode): void {
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -18
  compressor.knee.value = 18
  compressor.ratio.value = 3.5
  compressor.attack.value = 0.003
  compressor.release.value = 0.2
  // A fast limiter after the compressor keeps loud voices and hits below full scale,
  // so the mix never clips in the browser or in an exported file.
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -2
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.001
  limiter.release.value = 0.08
  master.connect(compressor)
  compressor.connect(limiter)
  limiter.connect(destination)
}

/**
 * Renders a part of the soundtrack with an OfflineAudioContext.
 * "full" is the final stereo mix used by the exporter.
 * "voice", "music" and "sfx" are separate stems. Live preview plays the three
 * stems through gain nodes, so mixer changes are heard at once without a new render.
 */
async function renderMix(project: Project, sampleRate: number, kind: StemKind): Promise<AudioBuffer> {
  const duration = Math.max(0.5, totalDuration(project))
  const frames = Math.ceil(duration * sampleRate)
  const ctx = new OfflineAudioContext(2, frames, sampleRate)

  const mix = project.mixer ?? DEFAULT_MIXER
  const gains = mixerGains(mix)
  const master = ctx.createGain()
  master.gain.value = kind === 'full' ? gains.master : 1
  chainMaster(ctx, master, ctx.destination)

  // Each group has its own bus so the mixer can set, mute and solo it.
  const voiceBus = ctx.createGain()
  voiceBus.gain.value = kind === 'full' ? 1.2 * gains.voice : kind === 'voice' ? 1.2 : 0
  voiceBus.connect(master)

  const musicBus = ctx.createGain()
  musicBus.gain.value = kind === 'full' ? gains.music : kind === 'music' ? 1 : 0
  musicBus.connect(master)

  const sfxBus = ctx.createGain()
  sfxBus.gain.value = kind === 'full' ? gains.sfx : kind === 'sfx' ? 1 : 0
  sfxBus.connect(master)

  const starts = sceneStarts(project)

  // Collect every spoken line first. Their time ranges drive the music ducking.
  type VoiceJob = Omit<ScheduledVoice, 'dataUrl'>
  const jobs: VoiceJob[] = []
  for (let index = 0; index < project.scenes.length; index += 1) {
    const scene = project.scenes[index]
    const base = starts[index]
    for (const clip of project.texts) {
      if (clip.sceneId !== scene.id || !clip.voice || clip.kind === 'title') continue
      const track = clip.voice
      const play = Math.min(clip.duration, Math.max(0, track.audioDuration - track.offset))
      if (play < 0.05) continue
      jobs.push({
        when: base + clip.start,
        offset: track.offset,
        play,
        end: base + clip.start + play,
        volume: track.volume,
        assetId: track.assetId,
      })
    }
  }
  // Read all stored voice clips at once, so one slow lookup does not delay the rest.
  const loaded = await Promise.all(jobs.map(async (job) => ({ job, dataUrl: await getVoiceAudio(job.assetId) })))
  const voices: ScheduledVoice[] = []
  for (const { job, dataUrl } of loaded) {
    if (!dataUrl) {
      voiceDecodeFailures.add(job.assetId)
      continue
    }
    voiceDecodeFailures.delete(job.assetId)
    voices.push({ ...job, dataUrl })
  }

  const duck: DuckInfo | null =
    project.ducking > 0.01 && voices.length > 0
      ? { intervals: voices.map((voice) => [voice.when, voice.end] as [number, number]), level: Math.max(0, 1 - project.ducking) }
      : null

  if (kind === 'full' || kind === 'voice') {
    for (const voice of voices) {
      try {
        const buffer = await decodeVoiceData(voice.assetId, voice.dataUrl)
        const source = ctx.createBufferSource()
        source.buffer = buffer
        const gain = ctx.createGain()
        gain.gain.value = clamp(voice.volume, 0, 1)
        source.connect(gain)
        gain.connect(voiceBus)
        const offset = clamp(voice.offset, 0, Math.max(0, buffer.duration - 0.02))
        const play = Math.min(voice.play, Math.max(0.02, buffer.duration - offset))
        source.start(Math.max(0, voice.when), offset, play + 0.03)
      } catch {
        voiceDecodeFailures.add(voice.assetId)
      }
    }
  }

  if (kind === 'full' || kind === 'music') {
    for (let index = 0; index < project.scenes.length; index += 1) {
      const scene = project.scenes[index]
      const base = starts[index]
      for (const clip of project.music) {
        if (clip.sceneId !== scene.id) continue
        const when = base + clip.start
        if (clip.trackId.startsWith('file:')) {
          const asset = project.assets.find((item) => item.id === clip.trackId.slice(5))
          if (!asset) continue
          try {
            const buffer = await decodeAsset(asset)
            scheduleFileMusic(ctx, musicBus, buffer, when, clip.duration, clip.volume, duck)
          } catch {
            // Skip an unreadable uploaded file, but keep the rest of the mix.
          }
        } else {
          scheduleBuiltinMusic(ctx, musicBus, clip.trackId, when, clip.duration, clip.volume, duck)
        }
      }
    }
  }

  if (kind === 'full' || kind === 'sfx') {
    for (let index = 0; index < project.scenes.length; index += 1) {
      const scene = project.scenes[index]
      const base = starts[index]
      for (const clip of project.sfx) {
        if (clip.sceneId !== scene.id) continue
        scheduleSfx(ctx, sfxBus, clip.kind, base + clip.start, clip.volume)
      }
    }
  }

  return ctx.startRendering()
}

/** Renders the full soundtrack (voices, music, uploaded tracks, and effects) with the mixer applied. */
export async function renderProjectAudio(project: Project, sampleRate = 48000): Promise<AudioBuffer> {
  return renderMix(project, sampleRate, 'full')
}

export interface ProjectStems {
  voice: AudioBuffer
  music: AudioBuffer
  sfx: AudioBuffer
}

/** Renders the voice, music and effects stems in parallel for live preview playback. */
export async function renderProjectStems(project: Project, sampleRate = 48000): Promise<ProjectStems> {
  const [voice, music, sfx] = await Promise.all([
    renderMix(project, sampleRate, 'voice'),
    renderMix(project, sampleRate, 'music'),
    renderMix(project, sampleRate, 'sfx'),
  ])
  return { voice, music, sfx }
}

let cachedAudioKey = ''
let cachedAudioBuffer: AudioBuffer | null = null
let pendingAudioKey = ''
let pendingAudioPromise: Promise<AudioBuffer> | null = null

let cachedStemsKey = ''
let cachedStems: ProjectStems | null = null
let pendingStemsKey = ''
let pendingStemsPromise: Promise<ProjectStems> | null = null

function stemParts(project: Project) {
  return {
    scenes: project.scenes.map((scene) => [scene.id, scene.duration]),
    music: project.music,
    sfx: project.sfx,
    assets: project.assets.map((asset) => asset.id),
    ducking: project.ducking,
    voices: project.texts
      .filter((clip) => clip.voice)
      .map((clip) => [clip.id, clip.sceneId, clip.start, clip.duration, clip.voice!.assetId, clip.voice!.offset, clip.voice!.audioDuration, clip.voice!.volume]),
  }
}

function audioKeyForProject(project: Project): string {
  return JSON.stringify({ ...stemParts(project), mixer: project.mixer })
}

function stemsKeyForProject(project: Project): string {
  // Mixer levels are not part of the stem key: they are applied live with gain nodes.
  return JSON.stringify(stemParts(project))
}

/**
 * Returns the final mixed soundtrack for a project, reusing the last render when the
 * audio-related parts of the project have not changed. Used by the exporter and tools.
 */
export function getProjectAudio(project: Project): Promise<AudioBuffer> {
  const key = audioKeyForProject(project)
  if (cachedAudioBuffer && cachedAudioKey === key) return Promise.resolve(cachedAudioBuffer)
  if (pendingAudioPromise && pendingAudioKey === key) return pendingAudioPromise

  const promise = renderProjectAudio(project, 48000)
    .then((buffer) => {
      if (pendingAudioPromise === promise) {
        cachedAudioKey = key
        cachedAudioBuffer = buffer
        pendingAudioPromise = null
      }
      return buffer
    })
    .catch((error) => {
      if (pendingAudioPromise === promise) pendingAudioPromise = null
      throw error
    })
  pendingAudioKey = key
  pendingAudioPromise = promise
  return promise
}

/** Returns the three preview stems, reusing the last render when the audio has not changed. */
export function getProjectStems(project: Project): Promise<ProjectStems> {
  const key = stemsKeyForProject(project)
  if (cachedStems && cachedStemsKey === key) return Promise.resolve(cachedStems)
  if (pendingStemsPromise && pendingStemsKey === key) return pendingStemsPromise

  const promise = renderProjectStems(project, 48000)
    .then((stems) => {
      if (pendingStemsPromise === promise) {
        cachedStemsKey = key
        cachedStems = stems
        pendingStemsPromise = null
      }
      return stems
    })
    .catch((error) => {
      if (pendingStemsPromise === promise) pendingStemsPromise = null
      throw error
    })
  pendingStemsKey = key
  pendingStemsPromise = promise
  return promise
}

/** Warms the preview stems so the next Play click starts without a wait. */
export function prefetchProjectAudio(project: Project): void {
  void getProjectStems(project).catch(() => undefined)
}

/** Clears the cached mixes, for example after demo voice audio was copied into the voice store. */
export function invalidateProjectAudioCache(): void {
  cachedAudioKey = ''
  cachedAudioBuffer = null
  pendingAudioKey = ''
  pendingAudioPromise = null
  cachedStemsKey = ''
  cachedStems = null
  pendingStemsKey = ''
  pendingStemsPromise = null
  for (const assetId of Array.from(decodedVoices.keys())) {
    if (assetId.startsWith('demo-')) forgetDecodedVoice(assetId)
  }
}

/* ------------------------------ live preview playback ------------------------------ */

let previewContext: AudioContext | null = null
let previewSources: AudioBufferSourceNode[] = []
let previewAnalyser: AnalyserNode | null = null
let previewBuses: MixBuses | null = null
let previewLevelBuffer: Float32Array<ArrayBuffer> | null = null
let previewGeneration = 0

export type PreviewAudioOutcome = {
  ok: boolean
  /** "blocked" means the browser kept sound off (autoplay rules or an embedded view without sound permission). */
  reason?: 'blocked' | 'cancelled' | 'error'
  /** How long until the audio actually begins, in milliseconds. */
  delayMs?: number
  message?: string
}

function releaseSource(): void {
  for (const source of previewSources) {
    try {
      source.onended = null
      source.stop()
    } catch {
      // The source may already have stopped.
    }
    try {
      source.disconnect()
    } catch {
      // Ignore double disconnects.
    }
  }
  previewSources = []
}

/** State of the preview audio output. "none" means that sound has not been requested yet. */
export function getPreviewAudioState(): AudioContextState | 'none' {
  return previewContext ? previewContext.state : 'none'
}

/** Call from inside a click or key handler so the browser lets sound start. */
export async function unlockPreviewAudio(): Promise<boolean> {
  try {
    if (!previewContext || previewContext.state === 'closed') previewContext = new AudioContext()
    const ctx = previewContext
    if (ctx.state === 'suspended') {
      await Promise.race([ctx.resume().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 500))])
    }
    return ctx.state === 'running'
  } catch {
    return false
  }
}

function ensurePreviewGraph(ctx: AudioContext): MixBuses {
  if (!previewBuses || previewBuses.master.context !== ctx || !previewAnalyser) {
    const master = ctx.createGain()
    master.gain.value = 1
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -2
    limiter.knee.value = 0
    limiter.ratio.value = 20
    limiter.attack.value = 0.001
    limiter.release.value = 0.08
    previewAnalyser = ctx.createAnalyser()
    previewAnalyser.fftSize = 1024
    master.connect(limiter)
    limiter.connect(previewAnalyser)
    previewAnalyser.connect(ctx.destination)
    const voice = ctx.createGain()
    const music = ctx.createGain()
    const sfx = ctx.createGain()
    voice.connect(master)
    music.connect(master)
    sfx.connect(master)
    previewBuses = { master, voice, music, sfx }
  }
  return previewBuses
}

/** Applies the mixer to the live preview output at once, with a short smooth ramp. */
export function applyPreviewMix(mix: MixerState): void {
  const buses = previewBuses
  const ctx = previewContext
  if (!buses || !ctx) return
  const gains = mixerGains(mix)
  const now = ctx.currentTime
  const set = (param: AudioParam, value: number) => {
    try {
      param.setTargetAtTime(value, now, 0.02)
    } catch {
      param.value = value
    }
  }
  set(buses.master.gain, gains.master)
  set(buses.voice.gain, gains.voice)
  set(buses.music.gain, gains.music)
  set(buses.sfx.gain, gains.sfx)
}

/** Real output level (0..1) of the sound that is playing now. Used by the mixer meter. */
export function getPreviewLevel(): number {
  if (!previewAnalyser || previewSources.length === 0 || !previewContext || previewContext.state !== 'running') return 0
  const analyser = previewAnalyser
  if (!previewLevelBuffer || previewLevelBuffer.length !== analyser.fftSize) {
    previewLevelBuffer = new Float32Array(analyser.fftSize)
  }
  analyser.getFloatTimeDomainData(previewLevelBuffer)
  let sum = 0
  for (let index = 0; index < previewLevelBuffer.length; index += 1) {
    const value = previewLevelBuffer[index]
    sum += value * value
  }
  const rms = Math.sqrt(sum / previewLevelBuffer.length)
  return Math.min(1, Math.round(rms * 400) / 100)
}

/**
 * Starts the soundtrack at `fromTime` with the project's mixer settings.
 * It reports when the browser blocks sound, so the UI can ask for a click or a new
 * tab instead of playing the picture with no sound and no warning.
 */
export async function playPreviewAudio(project: Project, fromTime: number): Promise<PreviewAudioOutcome> {
  const generation = (previewGeneration += 1)
  releaseSource()
  try {
    if (!previewContext || previewContext.state === 'closed') previewContext = new AudioContext()
    const ctx = previewContext
    if (ctx.state === 'suspended') {
      await Promise.race([ctx.resume().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 500))])
    }
    if (generation !== previewGeneration) return { ok: false, reason: 'cancelled' }
    if (ctx.state !== 'running') return { ok: false, reason: 'blocked' }

    const stems = await getProjectStems(project)
    if (generation !== previewGeneration) return { ok: false, reason: 'cancelled' }
    if (ctx.state !== 'running') return { ok: false, reason: 'blocked' }

    const buses = ensurePreviewGraph(ctx)
    const gains = mixerGains(project.mixer ?? DEFAULT_MIXER)
    buses.master.gain.value = gains.master
    buses.voice.gain.value = gains.voice
    buses.music.gain.value = gains.music
    buses.sfx.gain.value = gains.sfx

    const delayMs = 40
    const startAt = ctx.currentTime + delayMs / 1000
    const pairs: Array<[AudioBuffer, GainNode]> = [
      [stems.voice, buses.voice],
      [stems.music, buses.music],
      [stems.sfx, buses.sfx],
    ]
    for (const [buffer, gain] of pairs) {
      if (buffer.duration < fromTime + 0.02) continue
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(gain)
      const offset = clamp(fromTime, 0, Math.max(0, buffer.duration - 0.02))
      source.start(startAt, offset)
      previewSources.push(source)
      source.onended = () => {
        previewSources = previewSources.filter((item) => item !== source)
      }
    }
    return { ok: true, delayMs }
  } catch (error) {
    return { ok: false, reason: 'error', message: error instanceof Error ? error.message : 'Audio could not start.' }
  }
}

export function stopPreviewAudio(): void {
  previewGeneration += 1
  releaseSource()
}

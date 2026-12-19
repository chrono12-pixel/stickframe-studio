import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
} from 'mediabunny'
import { renderProjectAudio } from './audio'
import { FPS, STAGE_H, STAGE_W } from './constants'
import { totalDuration } from './project'
import { renderFrame } from './scene'
import type { Project } from './types'

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'finalizing' | 'done'
  progress: number
  frame: number
  totalFrames: number
  message: string
}

export interface ExportOptions {
  bitrate: number
  onProgress: (progress: ExportProgress) => void
  isCancelled: () => boolean
  onPreview?: (canvas: HTMLCanvasElement) => void
}

export interface ExportResult {
  blob: Blob
  buffer: ArrayBuffer
  duration: number
  frames: number
  width: number
  height: number
  videoCodec: string
  audioCodec: string
  elapsedMs: number
}

export class ExportCancelledError extends Error {
  constructor() {
    super('Export cancelled.')
    this.name = 'ExportCancelledError'
  }
}

const AUDIO_SAMPLE_RATE = 48000

interface AudioChoice {
  codec: 'aac' | 'opus'
  bitrate: number
  label: string
}

// AAC gives the widest playback support. Some Chromium builds claim AAC support
// but fail when encoding starts, so Opus inside MP4 is the fallback.
const AUDIO_CANDIDATES: AudioChoice[] = [
  { codec: 'aac', bitrate: 192000, label: 'AAC' },
  { codec: 'opus', bitrate: 160000, label: 'Opus' },
]

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * WebCodecs' isConfigSupported() can report AAC as supported even when the
 * encoder fails at runtime. This encodes a tiny silent frame to be sure.
 */
async function audioEncoderWorks(choice: AudioChoice): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false
  const config = {
    codec: choice.codec === 'aac' ? 'mp4a.40.2' : 'opus',
    sampleRate: AUDIO_SAMPLE_RATE,
    numberOfChannels: 2,
    bitrate: choice.bitrate,
    ...(choice.codec === 'aac' ? { aac: { format: 'aac' } } : { opus: { format: 'opus' } }),
  } as AudioEncoderConfig

  try {
    const support = await AudioEncoder.isConfigSupported(config)
    if (!support.supported) return false
  } catch {
    return false
  }

  return new Promise<boolean>((resolve) => {
    let settled = false
    let timer = 0
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(ok)
    }
    try {
      const encoder = new AudioEncoder({
        output: () => undefined,
        error: () => finish(false),
      })
      encoder.configure(config)
      const frames = 4800
      const samples = new Float32Array(frames * 2)
      const data = new AudioData({
        format: 'f32',
        sampleRate: AUDIO_SAMPLE_RATE,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: 0,
        data: samples,
      })
      encoder.encode(data)
      data.close()
      encoder
        .flush()
        .then(() => {
          try {
            encoder.close()
          } catch {
            // The encoder may already be closed after an error.
          }
          finish(true)
        })
        .catch(() => finish(false))
      timer = window.setTimeout(() => finish(false), 3000)
    } catch {
      finish(false)
    }
  })
}

async function pickAudioChoice(): Promise<AudioChoice | null> {
  for (const choice of AUDIO_CANDIDATES) {
    const codec = await getFirstEncodableAudioCodec([choice.codec], {
      numberOfChannels: 2,
      sampleRate: AUDIO_SAMPLE_RATE,
      quality: new Quality({ bitrate: choice.bitrate }),
    })
    if (!codec) continue
    if (await audioEncoderWorks(choice)) return choice
  }
  return null
}

async function ensureFonts(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load('600 33px "Plus Jakarta Sans"'),
      document.fonts.load('700 22px "Plus Jakarta Sans"'),
      document.fonts.load('500 38px "Plus Jakarta Sans"'),
      document.fonts.load('700 118px "Fraunces"'),
      document.fonts.ready,
    ])
  } catch {
    // Fall back to the browser's default fonts if a font failed to load.
  }
}

/**
 * Renders every frame at 1920x1080 and encodes a real H.264/AAC MP4 file in
 * the browser using WebCodecs. No screen recording is involved.
 */
export async function exportProjectMp4(project: Project, options: ExportOptions): Promise<ExportResult> {
  const startedAt = performance.now()
  const width = STAGE_W
  const height = STAGE_H
  const fps = FPS
  const duration = totalDuration(project)
  const totalFrames = Math.max(1, Math.ceil(duration * fps - 0.001))

  const report = (phase: ExportProgress['phase'], progress: number, frame: number, message: string) => {
    options.onProgress({ phase, progress, frame, totalFrames, message })
  }

  let output: Output | null = null
  let videoSource: CanvasSource | null = null
  let audioSource: AudioBufferSource | null = null

  try {
    report('preparing', 0.01, 0, 'Checking browser encoders…')
    await ensureFonts()
    await tick()

    const videoCodec = await getFirstEncodableVideoCodec(['avc'], {
      width,
      height,
      quality: new Quality({ bitrate: options.bitrate }),
      frameRate: fps,
    })
    if (!videoCodec) {
      throw new Error('This browser cannot encode H.264 video. Open the studio in the latest Chrome or Edge to export MP4.')
    }
    const audioChoice = await pickAudioChoice()
    if (!audioChoice) {
      throw new Error('This browser cannot encode AAC or Opus audio for MP4. Open the studio in the latest Chrome or Edge to export MP4.')
    }
    if (options.isCancelled()) throw new ExportCancelledError()

    report('audio', 0.04, 0, 'Mixing music and sound effects…')
    await tick()
    const audioBuffer = await renderProjectAudio(project, AUDIO_SAMPLE_RATE)
    if (options.isCancelled()) throw new ExportCancelledError()

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('Could not create the 1080p render canvas.')

    const target = new BufferTarget()
    output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      target,
    })
    videoSource = new CanvasSource(canvas, {
      codec: 'avc',
      quality: new Quality({ bitrate: options.bitrate }),
      keyFrameInterval: 2,
    })
    audioSource = new AudioBufferSource({
      codec: audioChoice.codec,
      quality: new Quality({ bitrate: audioChoice.bitrate }),
    })
    output.addVideoTrack(videoSource, { frameRate: fps })
    output.addAudioTrack(audioSource)
    output.setMetadataTags({
      title: project.title,
      artist: 'Stickframe Studio',
      comment: 'Created with Stickframe — 2D stickman animation studio',
    })

    await output.start()
    await audioSource.add(audioBuffer)
    if (options.isCancelled()) throw new ExportCancelledError()

    report('video', 0.08, 0, 'Rendering 1080p frames…')
    await tick()

    for (let frame = 0; frame < totalFrames; frame += 1) {
      if (options.isCancelled()) throw new ExportCancelledError()
      const time = frame / fps
      renderFrame(ctx, project, time, width, height)
      await videoSource.add(time, 1 / fps)

      if (frame === 0 || frame % 3 === 0 || frame === totalFrames - 1) {
        const progress = 0.08 + 0.88 * ((frame + 1) / totalFrames)
        options.onPreview?.(canvas)
        report('video', Math.min(0.96, progress), frame + 1, `Rendering 1080p frames — ${frame + 1} of ${totalFrames}`)
      }
      if (frame % 2 === 0) await tick()
    }

    if (options.isCancelled()) throw new ExportCancelledError()
    report('finalizing', 0.97, totalFrames, 'Writing the MP4 file…')
    await tick()

    audioSource.close()
    videoSource.close()
    audioSource = null
    videoSource = null
    await output.finalize()
    const buffer = target.buffer
    if (!buffer) throw new Error('The MP4 encoder returned an empty file.')
    output = null

    const blob = new Blob([buffer], { type: 'video/mp4' })
    const elapsedMs = performance.now() - startedAt
    report('done', 1, totalFrames, 'Export complete')
    return {
      blob,
      buffer,
      duration,
      frames: totalFrames,
      width,
      height,
      videoCodec,
      audioCodec: audioChoice.label,
      elapsedMs,
    }
  } catch (error) {
    if (output) {
      try {
        if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel()
      } catch {
        // Ignore cleanup failures.
      }
    }
    videoSource?.close()
    audioSource?.close()
    throw error
  }
}

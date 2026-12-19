import { FPS, MAX_SCENE_DURATION } from "./constants"
import { clamp, fitSceneForVoice, snapTime } from "./project"
import type { Project, VoiceTrack } from "./types"
import { getVoiceAudio, putVoiceAudio } from "./voiceStore"

/**
 * Voices baked for the demo film "Skyline Showdown". The WAV files live in
 * public/demo-voice and are copied into the local voice store (IndexedDB) on
 * first use, so the demo has real spoken dialogue right away.
 */
export interface DemoVoiceDef {
  file: string
  duration: number
  voiceId: string
  speed: number
  pitch: number
  pauseMs: number
  volume: number
}

export const DEMO_VOICE_PREFIX = 'demo-'

export const DEMO_VOICES: Record<string, DemoVoiceDef> = {
  t01: { file: 'demo-voice/t01.wav', duration: 6.977, voiceId: 'bm_george', speed: 0.96, pitch: -1, pauseMs: 320, volume: 1 },
  t02: { file: 'demo-voice/t02.wav', duration: 0.936, voiceId: 'am_puck', speed: 1.04, pitch: 1, pauseMs: 180, volume: 1 },
  t03: { file: 'demo-voice/t03.wav', duration: 1.956, voiceId: 'af_nova', speed: 1, pitch: 0, pauseMs: 200, volume: 1 },
  t04: { file: 'demo-voice/t04.wav', duration: 1.785, voiceId: 'am_puck', speed: 1.04, pitch: 1, pauseMs: 180, volume: 1 },
  t05: { file: 'demo-voice/t05.wav', duration: 0.843, voiceId: 'af_nova', speed: 1, pitch: 0, pauseMs: 200, volume: 1 },
  t06: { file: 'demo-voice/t06.wav', duration: 4.151, voiceId: 'bm_george', speed: 0.96, pitch: -1, pauseMs: 320, volume: 1 },
  t07: { file: 'demo-voice/t07.wav', duration: 0.74, voiceId: 'am_puck', speed: 1.04, pitch: 1, pauseMs: 180, volume: 1 },
  t08: { file: 'demo-voice/t08.wav', duration: 0.966, voiceId: 'af_nova', speed: 1, pitch: 0, pauseMs: 200, volume: 1 },
  t09: { file: 'demo-voice/t09.wav', duration: 0.693, voiceId: 'am_puck', speed: 1.04, pitch: 1, pauseMs: 180, volume: 1 },
  t10: { file: 'demo-voice/t10.wav', duration: 4.085, voiceId: 'bm_george', speed: 0.96, pitch: -1, pauseMs: 320, volume: 1 },
  t11: { file: 'demo-voice/t11.wav', duration: 1.091, voiceId: 'am_puck', speed: 1.04, pitch: 1, pauseMs: 180, volume: 1 },
  t12: { file: 'demo-voice/t12.wav', duration: 1.03, voiceId: 'af_sky', speed: 1.08, pitch: 2, pauseMs: 160, volume: 1 },
  t13: { file: 'demo-voice/t13.wav', duration: 3.9, voiceId: 'bm_george', speed: 0.96, pitch: -1, pauseMs: 320, volume: 1 },
}

export function demoVoiceAssetId(textId: string): string {
  return DEMO_VOICE_PREFIX + textId
}

export function demoVoiceUrl(file: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  return base + file
}

/**
 * Attaches the baked voices to the demo script. Each scene grows so every line
 * fits, and lines in one scene run one after another without overlap.
 */
export function applyDemoVoices(project: Project): Project {
  const sceneOrder = project.scenes.map((scene) => scene.id)
  const targets = project.texts
    .filter((clip) => DEMO_VOICES[clip.id] && clip.kind !== 'title')
    .sort((a, b) => sceneOrder.indexOf(a.sceneId) - sceneOrder.indexOf(b.sceneId) || a.start - b.start)
  let next = project
  const cursors = new Map<string, number>()
  for (const target of targets) {
    const def = DEMO_VOICES[target.id]
    const scene = next.scenes.find((item) => item.id === target.sceneId)
    if (!scene) continue
    const start = clamp(snapTime(Math.max(target.start, cursors.get(scene.id) ?? 0)), 0, MAX_SCENE_DURATION - 0.3)
    const audioDuration = Math.max(0.3, def.duration)
    const fitted = fitSceneForVoice(next, scene.id, start + audioDuration)
    const duration = Math.min(audioDuration, Math.max(0.3, MAX_SCENE_DURATION - start))
    const end = Math.ceil((start + duration) * FPS - 1e-6) / FPS
    cursors.set(scene.id, end)
    const voice: VoiceTrack = {
      assetId: demoVoiceAssetId(target.id),
      source: 'tts',
      voiceId: def.voiceId,
      speed: def.speed,
      pitch: def.pitch,
      pauseMs: def.pauseMs,
      volume: def.volume,
      offset: 0,
      audioDuration: def.duration,
    }
    next = {
      ...fitted.project,
      texts: fitted.project.texts.map((item) => (item.id === target.id ? { ...item, start, duration, voice } : item)),
    }
  }
  return next
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('read failed'))
    reader.readAsDataURL(blob)
  })
}

/** Copies the demo voice files into the local voice store. Returns how many were added. */
export async function ensureDemoVoiceAudio(): Promise<number> {
  let restored = 0
  for (const [textId, def] of Object.entries(DEMO_VOICES)) {
    const assetId = demoVoiceAssetId(textId)
    if (await getVoiceAudio(assetId)) continue
    try {
      const response = await fetch(demoVoiceUrl(def.file))
      if (!response.ok) continue
      const dataUrl = await blobToDataUrl(await response.blob())
      await putVoiceAudio(assetId, dataUrl, def.duration)
      restored += 1
    } catch {
      // A missing file only affects that one line.
    }
  }
  return restored
}

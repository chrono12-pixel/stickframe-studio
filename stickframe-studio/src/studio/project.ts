import {
  ACTION_MAP,
  BACKGROUNDS,
  CAMERA_MOVES,
  EXPRESSIONS,
  FPS,
  MAX_SCENE_DURATION,
  MIN_SCENE_DURATION,
  MUSIC_MAP,
  PROPS,
  SFX_MAP,
  STORAGE_KEY,
  STORAGE_KEY as KEY,
  TEXT_KINDS,
  uid,
} from './constants'
import { clamp } from './math'
import type {
  ActorClip,
  CameraClip,
  Character,
  ClipType,
  ExpressionId,
  MixerState,
  MusicAsset,
  MusicClip,
  Project,
  PropClip,
  Scene,
  SfxClip,
  TextClip,
  TransitionId,
  VoiceSettings,
  VoiceTrack,
} from './types'
import { DEFAULT_CHARACTER_VOICE, DEFAULT_NARRATOR_VOICE, normalizeVoiceSettings, VOICE_MAP } from './voice'

export { clamp }

/** Default mixer: every bus is open and audible. */
export const DEFAULT_MIXER: MixerState = {
  master: 1,
  voice: 1,
  music: 0.85,
  sfx: 0.95,
  muteMaster: false,
  muteVoice: false,
  muteMusic: false,
  muteSfx: false,
  soloVoice: false,
  soloMusic: false,
  soloSfx: false,
}

export function normalizeMixer(raw: unknown): MixerState {
  const value = isObject(raw) ? raw : {}
  const level = (key: keyof MixerState, fallback: number): number => {
    const item = value[key]
    return typeof item === 'number' && Number.isFinite(item) ? clamp(item, 0, 1) : fallback
  }
  const flag = (key: keyof MixerState, fallback: boolean): boolean => (typeof value[key] === 'boolean' ? (value[key] as boolean) : fallback)
  return {
    master: level('master', DEFAULT_MIXER.master),
    voice: level('voice', DEFAULT_MIXER.voice),
    music: level('music', DEFAULT_MIXER.music),
    sfx: level('sfx', DEFAULT_MIXER.sfx),
    muteMaster: flag('muteMaster', false),
    muteVoice: flag('muteVoice', false),
    muteMusic: flag('muteMusic', false),
    muteSfx: flag('muteSfx', false),
    soloVoice: flag('soloVoice', false),
    soloMusic: flag('soloMusic', false),
    soloSfx: flag('soloSfx', false),
  }
}

/**
 * Grows a scene when a voice line needs more room than it has. Clips that ended
 * at the old scene end (actors, camera moves, music, props) stretch with it, so
 * characters and music stay on stage for the whole line.
 */
export function fitSceneForVoice(project: Project, sceneId: string, neededEnd: number): { project: Project; extended: number } {
  const scene = project.scenes.find((item) => item.id === sceneId)
  if (!scene) return { project, extended: 0 }
  const needed = Math.min(MAX_SCENE_DURATION, Math.ceil((neededEnd + 0.12) * 10) / 10)
  if (needed <= scene.duration + 0.001) return { project, extended: 0 }
  const oldDuration = scene.duration
  const delta = needed - oldDuration
  const touchesEnd = (start: number, duration: number) => Math.abs(start + duration - oldDuration) < 0.06
  return {
    extended: delta,
    project: {
      ...project,
      scenes: project.scenes.map((item) => (item.id === sceneId ? { ...item, duration: needed } : item)),
      actors: project.actors.map((clip) => (clip.sceneId === sceneId && touchesEnd(clip.start, clip.duration) ? { ...clip, duration: clip.duration + delta } : clip)),
      cameras: project.cameras.map((clip) => (clip.sceneId === sceneId && touchesEnd(clip.start, clip.duration) ? { ...clip, duration: clip.duration + delta } : clip)),
      music: project.music.map((clip) => (clip.sceneId === sceneId && touchesEnd(clip.start, clip.duration) ? { ...clip, duration: clip.duration + delta } : clip)),
      props: project.props.map((clip) => (clip.sceneId === sceneId && touchesEnd(clip.start, clip.duration) ? { ...clip, duration: clip.duration + delta } : clip)),
    },
  }
}

export function snapTime(value: number): number {
  return Math.round(value * FPS) / FPS
}

export function sceneStarts(project: Project): number[] {
  const starts: number[] = []
  let cursor = 0
  for (const scene of project.scenes) {
    starts.push(cursor)
    cursor += scene.duration
  }
  return starts
}

export function totalDuration(project: Project): number {
  return project.scenes.reduce((sum, scene) => sum + scene.duration, 0)
}

export function locateScene(project: Project, time: number): { index: number; scene: Scene; local: number; start: number } {
  const starts = sceneStarts(project)
  const t = clamp(time, 0, Math.max(0, totalDuration(project) - 0.0001))
  for (let index = project.scenes.length - 1; index >= 0; index -= 1) {
    const scene = project.scenes[index]
    if (t >= starts[index] || index === 0) {
      return { index, scene, local: clamp(t - starts[index], 0, scene.duration), start: starts[index] }
    }
  }
  const fallback = project.scenes[0]
  return { index: 0, scene: fallback, local: 0, start: 0 }
}

export function sceneById(project: Project, sceneId: string): Scene | undefined {
  return project.scenes.find((scene) => scene.id === sceneId)
}

export function clipMinDuration(type: ClipType, clip?: { kind?: string }): number {
  if (type === 'actor') {
    const action = clip && 'action' in clip ? (clip.action as ActorClip['action']) : undefined
    return action ? ACTION_MAP[action].minDuration : 0.3
  }
  if (type === 'camera') return 0.2
  if (type === 'music') return 0.3
  if (type === 'sfx') return 0.2
  if (type === 'prop') return 0.3
  return 0.3
}

export function fitClipTiming(scene: Scene, start: number, duration: number, minDuration: number): { start: number; duration: number } {
  const maxDur = Math.max(0.05, scene.duration)
  const dur = clamp(duration, Math.min(minDuration, maxDur), maxDur)
  const st = clamp(start, 0, Math.max(0, maxDur - dur))
  return { start: snapTime(st), duration: Math.max(1 / FPS, snapTime(dur)) }
}

export function clipsInScene(project: Project, sceneId: string) {
  return {
    actors: project.actors.filter((clip) => clip.sceneId === sceneId),
    texts: project.texts.filter((clip) => clip.sceneId === sceneId),
    cameras: project.cameras.filter((clip) => clip.sceneId === sceneId),
    music: project.music.filter((clip) => clip.sceneId === sceneId),
    sfx: project.sfx.filter((clip) => clip.sceneId === sceneId),
    props: project.props.filter((clip) => clip.sceneId === sceneId),
  }
}

export function usedCharacters(project: Project): string[] {
  const ids: string[] = []
  for (const clip of project.actors) {
    if (!ids.includes(clip.characterId)) ids.push(clip.characterId)
  }
  return ids
}

/** All text clips that have spoken audio, in timeline order. */
export function voicedTexts(project: Project): TextClip[] {
  return project.texts.filter((clip) => clip.voice).sort((a, b) => a.start - b.start)
}

/** Returns the voice settings that a line uses: the speaker's voice or the narrator's. */
export function voiceOwnerFor(project: Project, clip: Pick<TextClip, 'kind' | 'characterId'>): { name: string; settings: VoiceSettings } {
  if (clip.kind === 'dialogue') {
    const speaker = project.characters.find((character) => character.id === clip.characterId) ?? project.characters[0]
    if (speaker) return { name: speaker.name.trim() || 'Unnamed', settings: speaker.voice }
  }
  return { name: 'Narrator', settings: project.narrator }
}

/* ---------- new item factories ---------- */

export function createCharacter(name = 'New hero', voice: VoiceSettings = DEFAULT_CHARACTER_VOICE): Character {
  return {
    id: uid('char'),
    name,
    skin: '#f4bd94',
    shirt: '#5b6ee1',
    pants: '#272a40',
    accent: '#ffd166',
    hair: 'tuft',
    accessory: 'none',
    voice: { ...voice },
  }
}

export function createActorClip(sceneId: string, characterId: string, start: number, scene: Scene, partial: Partial<ActorClip> = {}): ActorClip {
  const duration = Math.min(2, Math.max(0.5, scene.duration))
  const timing = fitClipTiming(scene, start, partial.duration ?? duration, 0.3)
  return {
    id: uid('actor'),
    sceneId,
    characterId,
    action: 'idle',
    x: 0.3,
    x2: 0.62,
    facing: 1,
    size: 1.05,
    rotation: 0,
    expression: 'auto',
    ...partial,
    ...timing,
  }
}

export function createScene(index: number): Scene {
  return {
    id: uid('scene'),
    name: `Scene ${index + 1}`,
    background: BACKGROUNDS[index % BACKGROUNDS.length].id,
    duration: 5,
    transition: 'fade',
    transitionDuration: 0.5,
  }
}

export function createTextClip(sceneId: string, kind: TextClip['kind'], start: number, scene: Scene, characterId: string | null, partial: Partial<TextClip> = {}): TextClip {
  const defaults: Record<TextClip['kind'], { text: string; duration: number }> = {
    dialogue: { text: 'Hello there!', duration: 2 },
    narration: { text: 'Meanwhile, in another part of the city…', duration: 2.4 },
    title: { text: 'A new story', duration: 2.2 },
  }
  const preset = defaults[kind]
  const timing = fitClipTiming(scene, start, partial.duration ?? preset.duration, 0.3)
  return {
    id: uid('text'),
    sceneId,
    kind,
    text: preset.text,
    characterId: kind === 'dialogue' ? characterId : null,
    ...partial,
    ...timing,
  }
}

export function createCameraClip(sceneId: string, start: number, scene: Scene, move: CameraClip['move'] = 'zoom-in'): CameraClip {
  const timing = fitClipTiming(scene, start, 2.2, 0.2)
  return {
    id: uid('camera'),
    sceneId,
    move,
    intensity: 0.7,
    ...timing,
  }
}

export function createMusicClip(sceneId: string, trackId: string, scene: Scene): MusicClip {
  return {
    id: uid('music'),
    sceneId,
    trackId,
    start: 0,
    duration: scene.duration,
    volume: 0.5,
  }
}

export function createSfxClip(sceneId: string, kind: SfxClip['kind'], start: number, scene: Scene): SfxClip {
  const meta = SFX_MAP[kind]
  const timing = fitClipTiming(scene, start, meta.duration, 0.2)
  return {
    id: uid('sfx'),
    sceneId,
    kind,
    volume: 0.75,
    ...timing,
  }
}

export function createPropClip(sceneId: string, kind: PropClip['kind'], start: number, scene: Scene): PropClip {
  const meta = PROPS.find((item) => item.id === kind)
  const timing = fitClipTiming(scene, start, Math.min(3, scene.duration), 0.3)
  return {
    id: uid('prop'),
    sceneId,
    kind,
    x: 0.5,
    size: meta?.defaultSize ?? 1,
    ...timing,
  }
}

/* ---------- persistence ---------- */

export function emptyProject(): Project {
  const scene = createScene(0)
  scene.name = 'Scene 1'
  const character = createCharacter('Hero')
  return {
    version: 1,
    title: 'Untitled story',
    characters: [character],
    scenes: [scene],
    actors: [],
    texts: [],
    cameras: [],
    music: [],
    sfx: [],
    assets: [],
    props: [],
    narrator: { ...DEFAULT_NARRATOR_VOICE },
    ducking: 0.6,
    mixer: { ...DEFAULT_MIXER },
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const ACTIONS_SAFE = ['idle', 'walk', 'run', 'jump', 'punch', 'kick', 'hit', 'fall', 'block', 'wave', 'dance', 'cheer']

function normalizeVoiceTrack(raw: unknown, kind: TextClip['kind'], start: number, duration: number): VoiceTrack | undefined {
  if (kind === 'title' || !isObject(raw)) return undefined
  if (typeof raw.assetId !== 'string' || !raw.assetId) return undefined
  const audioDuration = typeof raw.audioDuration === 'number' && Number.isFinite(raw.audioDuration) ? Math.max(0.1, raw.audioDuration) : 1
  const source = raw.source === 'recording' ? 'recording' : 'tts'
  const num = (key: string, base: number, min: number, max: number): number => {
    const value = typeof raw[key] === 'number' && Number.isFinite(raw[key] as number) ? (raw[key] as number) : base
    return clamp(value, min, max)
  }
  void start
  void duration
  return {
    assetId: raw.assetId,
    source,
    voiceId: typeof raw.voiceId === 'string' && VOICE_MAP[raw.voiceId] ? raw.voiceId : DEFAULT_CHARACTER_VOICE.voiceId,
    speed: num('speed', 1, 0.6, 1.6),
    pitch: num('pitch', 0, -6, 6),
    pauseMs: num('pauseMs', 220, 0, 1500),
    volume: num('volume', 1, 0, 1),
    offset: clamp(num('offset', 0, 0, audioDuration - 0.05), 0, Math.max(0, audioDuration - 0.05)),
    audioDuration,
    ...(typeof raw.label === 'string' && raw.label ? { label: raw.label.slice(0, 60) } : {}),
  }
}

/** Validates persisted JSON and fills safe defaults when a field is missing. */
export function normalizeProject(raw: unknown): Project | null {
  if (!isObject(raw) || !Array.isArray(raw.scenes) || raw.scenes.length === 0) return null
  if (!Array.isArray(raw.characters)) return null

  const scenes: Scene[] = raw.scenes.map((item, index) => {
    const value = isObject(item) ? item : {}
    const background = BACKGROUNDS.some((bg) => bg.id === value.background) ? (value.background as Scene['background']) : 'rooftop-dawn'
    return {
      id: typeof value.id === 'string' ? value.id : uid('scene'),
      name: typeof value.name === 'string' && value.name.trim() ? value.name : `Scene ${index + 1}`,
      background,
      duration: clamp(typeof value.duration === 'number' ? value.duration : 5, MIN_SCENE_DURATION, MAX_SCENE_DURATION),
      transition: (['cut', 'fade', 'wipe', 'slide', 'flash'].includes(String(value.transition)) ? value.transition : 'fade') as TransitionId,
      transitionDuration: clamp(typeof value.transitionDuration === 'number' ? value.transitionDuration : 0.5, 0, 1.5),
    }
  })

  const characters: Character[] = raw.characters
    .filter(isObject)
    .map((value, index) => ({
      id: typeof value.id === 'string' ? value.id : uid('char'),
      name: typeof value.name === 'string' && value.name.trim() ? value.name : `Character ${index + 1}`,
      skin: typeof value.skin === 'string' ? value.skin : '#f4bd94',
      shirt: typeof value.shirt === 'string' ? value.shirt : '#5b6ee1',
      pants: typeof value.pants === 'string' ? value.pants : '#272a40',
      accent: typeof value.accent === 'string' ? value.accent : '#ffd166',
      hair: (['none', 'tuft', 'bob', 'spiky', 'cap', 'beanie', 'headband', 'long'].includes(String(value.hair)) ? value.hair : 'tuft') as Character['hair'],
      accessory: (['none', 'glasses', 'scarf', 'cape', 'sweatband'].includes(String(value.accessory)) ? value.accessory : 'none') as Character['accessory'],
      voice: normalizeVoiceSettings(value.voice, index % 2 === 0 ? DEFAULT_CHARACTER_VOICE : { ...DEFAULT_CHARACTER_VOICE, voiceId: 'am_michael' }),
    }))
  if (characters.length === 0) return null

  const sceneIds = new Set(scenes.map((scene) => scene.id))
  const characterIds = new Set(characters.map((character) => character.id))
  const fallbackChar = characters[0].id
  const expressionIds: string[] = EXPRESSIONS.map((item) => item.id)

  const assets: MusicAsset[] = (Array.isArray(raw.assets) ? raw.assets : [])
    .filter(isObject)
    .filter((value) => typeof value.id === 'string' && typeof value.dataUrl === 'string')
    .map((value) => ({
      id: value.id as string,
      name: typeof value.name === 'string' ? value.name : 'Uploaded music',
      dataUrl: value.dataUrl as string,
      duration: typeof value.duration === 'number' ? value.duration : 0,
    }))
  const assetIds = new Set(assets.map((asset) => asset.id))

  const actors: ActorClip[] = (Array.isArray(raw.actors) ? raw.actors : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene || !sceneIds.has(sceneId)) return []
    const action = ACTIONS_SAFE.includes(String(value.action)) ? (value.action as ActorClip['action']) : 'idle'
    const rawDuration = typeof value.duration === 'number' ? value.duration : 2
    const rawStart = typeof value.start === 'number' ? value.start : 0
    const timing = fitClipTiming(scene, rawStart, rawDuration, ACTION_MAP[action].minDuration)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('actor'),
      sceneId,
      characterId: characterIds.has(String(value.characterId)) ? String(value.characterId) : fallbackChar,
      action,
      x: clamp(typeof value.x === 'number' ? value.x : 0.3, 0.03, 0.97),
      x2: clamp(typeof value.x2 === 'number' ? value.x2 : 0.6, 0.03, 0.97),
      facing: value.facing === -1 ? -1 : 1,
      size: clamp(typeof value.size === 'number' ? value.size : 1.05, 0.6, 1.6),
      rotation: clamp(typeof value.rotation === 'number' ? value.rotation : 0, -45, 45),
      expression: (expressionIds.includes(String(value.expression)) ? value.expression : 'auto') as ExpressionId,
      ...timing,
    }]
  })

  const texts: TextClip[] = (Array.isArray(raw.texts) ? raw.texts : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene) return []
    const kind = TEXT_KINDS.some((item) => item.id === value.kind) ? (value.kind as TextClip['kind']) : 'dialogue'
    const timing = fitClipTiming(scene, typeof value.start === 'number' ? value.start : 0, typeof value.duration === 'number' ? value.duration : 2, 0.3)
    const voice = normalizeVoiceTrack(value.voice, kind, timing.start, timing.duration)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('text'),
      sceneId,
      kind,
      text: typeof value.text === 'string' ? value.text : 'Hello there!',
      characterId: kind === 'dialogue' && characterIds.has(String(value.characterId)) ? String(value.characterId) : null,
      ...timing,
      ...(voice ? { voice } : {}),
    }]
  })

  const cameras: CameraClip[] = (Array.isArray(raw.cameras) ? raw.cameras : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene) return []
    const move = CAMERA_MOVES.some((item) => item.id === value.move) ? (value.move as CameraClip['move']) : 'zoom-in'
    const timing = fitClipTiming(scene, typeof value.start === 'number' ? value.start : 0, typeof value.duration === 'number' ? value.duration : 2, 0.2)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('camera'),
      sceneId,
      move,
      intensity: clamp(typeof value.intensity === 'number' ? value.intensity : 0.7, 0, 1),
      ...timing,
    }]
  })

  const music: MusicClip[] = (Array.isArray(raw.music) ? raw.music : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene) return []
    const trackId = String(value.trackId ?? '')
    const valid = Boolean(MUSIC_MAP[trackId]) || (trackId.startsWith('file:') && assetIds.has(trackId.slice(5)))
    if (!valid) return []
    const timing = fitClipTiming(scene, typeof value.start === 'number' ? value.start : 0, typeof value.duration === 'number' ? value.duration : scene.duration, 0.3)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('music'),
      sceneId,
      trackId,
      volume: clamp(typeof value.volume === 'number' ? value.volume : 0.5, 0, 1),
      ...timing,
    }]
  })

  const sfx: SfxClip[] = (Array.isArray(raw.sfx) ? raw.sfx : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene) return []
    const kind = SFX_MAP[String(value.kind) as keyof typeof SFX_MAP] ? (value.kind as SfxClip['kind']) : 'pop'
    const timing = fitClipTiming(scene, typeof value.start === 'number' ? value.start : 0, SFX_MAP[kind].duration, 0.2)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('sfx'),
      sceneId,
      kind,
      volume: clamp(typeof value.volume === 'number' ? value.volume : 0.75, 0, 1),
      ...timing,
    }]
  })

  const props: PropClip[] = (Array.isArray(raw.props) ? raw.props : []).filter(isObject).flatMap((value) => {
    const sceneId = String(value.sceneId)
    const scene = scenes.find((item) => item.id === sceneId)
    if (!scene) return []
    const meta = PROPS.find((item) => item.id === value.kind) ?? PROPS[0]
    const timing = fitClipTiming(scene, typeof value.start === 'number' ? value.start : 0, typeof value.duration === 'number' ? value.duration : 3, 0.3)
    return [{
      id: typeof value.id === 'string' ? value.id : uid('prop'),
      sceneId,
      kind: meta.id,
      x: clamp(typeof value.x === 'number' ? value.x : 0.5, 0.03, 0.97),
      size: clamp(typeof value.size === 'number' ? value.size : meta.defaultSize, 0.4, 2.2),
      ...timing,
    }]
  })

  return {
    version: 1,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Untitled story',
    characters,
    scenes,
    actors,
    texts,
    cameras,
    music,
    sfx,
    assets,
    props,
    narrator: normalizeVoiceSettings(raw.narrator, DEFAULT_NARRATOR_VOICE),
    ducking: clamp(typeof raw.ducking === 'number' ? raw.ducking : 0.6, 0, 0.9),
    mixer: normalizeMixer(raw.mixer),
  }
}

export function loadProject(fallback: () => Project): { project: Project; restored: boolean } {
  try {
    const stored = window.localStorage.getItem(KEY)
    if (stored) {
      const parsed = normalizeProject(JSON.parse(stored))
      if (parsed) return { project: parsed, restored: false }
    }
  } catch {
    // Ignore corrupt or unavailable storage and use the demo.
  }
  return { project: fallback(), restored: true }
}

export function saveProject(project: Project): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
    return true
  } catch {
    return false
  }
}

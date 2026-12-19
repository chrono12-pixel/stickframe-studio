export type Id = string

export type BackgroundId =
  | 'rooftop-dawn'
  | 'city-night'
  | 'forest'
  | 'dojo'
  | 'desert'
  | 'space'
  | 'beach'
  | 'snow'

export type HairStyle = 'none' | 'tuft' | 'bob' | 'spiky' | 'cap' | 'beanie' | 'headband' | 'long'

export type Accessory = 'none' | 'glasses' | 'scarf' | 'cape' | 'sweatband'

/** Voice settings for a character or the narrator. Every line they speak uses these. */
export interface VoiceSettings {
  /** Kokoro voice id, for example "af_heart" or "bm_george". */
  voiceId: string
  /** Speaking speed, 1 = normal. */
  speed: number
  /** Pitch in semitones, 0 = natural voice. */
  pitch: number
  /** Output volume, 0..1. */
  volume: number
  /** Silence inserted between sentences, in milliseconds. */
  pauseMs: number
}

export interface Character {
  id: Id
  name: string
  skin: string
  shirt: string
  pants: string
  accent: string
  hair: HairStyle
  accessory: Accessory
  voice: VoiceSettings
}

export type ActionId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'punch'
  | 'kick'
  | 'hit'
  | 'fall'
  | 'block'
  | 'wave'
  | 'dance'
  | 'cheer'

export type TransitionId = 'cut' | 'fade' | 'wipe' | 'slide' | 'flash'

export interface Scene {
  id: Id
  name: string
  background: BackgroundId
  duration: number
  transition: TransitionId
  transitionDuration: number
}

export type ExpressionId = 'auto' | 'neutral' | 'happy' | 'angry' | 'surprised' | 'pain'

export interface ActorClip {
  id: Id
  sceneId: Id
  characterId: Id
  action: ActionId
  start: number
  duration: number
  x: number
  x2: number
  facing: 1 | -1
  size: number
  /** Tilt in degrees, -45..45. Positive leans to the right. */
  rotation: number
  /** Face override. "auto" uses the expression that belongs to the action. */
  expression: ExpressionId
}

export type TextKind = 'dialogue' | 'narration' | 'title'

/** Spoken audio attached to a dialogue or narration line. */
export interface VoiceTrack {
  /** Key of the audio data in the local voice store (IndexedDB). */
  assetId: string
  source: 'tts' | 'recording'
  /** Voice and settings used to synthesize the audio. */
  voiceId: string
  speed: number
  pitch: number
  pauseMs: number
  /** Playback gain, 0..1. Works without regenerating the audio. */
  volume: number
  /** Trim-in point inside the audio file, in seconds. */
  offset: number
  /** Full length of the stored audio file, in seconds. */
  audioDuration: number
  /** Name of the uploaded recording, when source is "recording". */
  label?: string
}

export interface TextClip {
  id: Id
  sceneId: Id
  kind: TextKind
  text: string
  characterId: Id | null
  start: number
  duration: number
  voice?: VoiceTrack
}

export type CameraMove = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'shake'

export interface CameraClip {
  id: Id
  sceneId: Id
  start: number
  duration: number
  move: CameraMove
  intensity: number
}

export type SfxId =
  | 'punch'
  | 'kick'
  | 'block'
  | 'whoosh'
  | 'jump'
  | 'land'
  | 'footstep'
  | 'runstep'
  | 'hit'
  | 'fall'
  | 'cheer'
  | 'ding'
  | 'pop'
  | 'riser'
  | 'boom'

export interface SfxClip {
  id: Id
  sceneId: Id
  kind: SfxId
  start: number
  duration: number
  volume: number
}

export interface MusicClip {
  id: Id
  sceneId: Id
  /** Built-in track id, or "file:<asset id>" for an uploaded track. */
  trackId: string
  start: number
  duration: number
  volume: number
}

export interface MusicAsset {
  id: Id
  name: string
  dataUrl: string
  duration: number
}

export type PropId = 'crate' | 'barrel' | 'ball' | 'cone' | 'signpost' | 'streetlamp' | 'bench' | 'tree' | 'sword' | 'chest'

export interface PropClip {
  id: Id
  sceneId: Id
  kind: PropId
  start: number
  duration: number
  x: number
  size: number
}

/** Bus levels and mute/solo switches for the audio mixer. All values are 0..1. */
export interface MixerState {
  master: number
  voice: number
  music: number
  sfx: number
  muteMaster: boolean
  muteVoice: boolean
  muteMusic: boolean
  muteSfx: boolean
  soloVoice: boolean
  soloMusic: boolean
  soloSfx: boolean
}

export interface Project {
  version: 1
  title: string
  characters: Character[]
  scenes: Scene[]
  actors: ActorClip[]
  texts: TextClip[]
  cameras: CameraClip[]
  music: MusicClip[]
  sfx: SfxClip[]
  assets: MusicAsset[]
  props: PropClip[]
  /** Voice settings for narration lines. */
  narrator: VoiceSettings
  /** How much the music drops while a voice plays. 0 = no ducking, 0.9 = drops to 10%. */
  ducking: number
  /** Audio mixer: master, voiceover, music and sound-effect levels with mute and solo. */
  mixer: MixerState
}

export type ClipType = 'actor' | 'text' | 'camera' | 'music' | 'sfx' | 'prop'

export type Selection =
  | { type: ClipType; id: Id }
  | { type: 'scene'; id: Id }
  | { type: 'character'; id: Id }
  | { type: 'narrator'; id: 'narrator' }
  | null

export interface Toast {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
}

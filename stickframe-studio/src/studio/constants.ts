import type {
  Accessory,
  ActionId,
  BackgroundId,
  CameraMove,
  ExpressionId,
  HairStyle,
  PropId,
  SfxId,
  TextKind,
  TransitionId,
} from './types'

export const STAGE_W = 1920
export const STAGE_H = 1080
export const FPS = 30
export const GROUND_Y = STAGE_H * 0.84
export const CHARACTER_BASE_SCALE = 1.9

export const STORAGE_KEY = 'stickframe-project-v1'
export const MIN_SCENE_DURATION = 1
export const MAX_SCENE_DURATION = 60

export interface ActionMeta {
  id: ActionId
  label: string
  hint: string
  group: 'Move' | 'Combat' | 'Pose'
  loop: boolean
  minDuration: number
}

export const ACTIONS: ActionMeta[] = [
  { id: 'idle', label: 'Idle', hint: 'Breathe and stand ready', group: 'Pose', loop: true, minDuration: 0.4 },
  { id: 'walk', label: 'Walk', hint: 'Walk from X to Move to', group: 'Move', loop: true, minDuration: 0.4 },
  { id: 'run', label: 'Run', hint: 'Fast run from X to Move to', group: 'Move', loop: true, minDuration: 0.3 },
  { id: 'jump', label: 'Jump', hint: 'Crouch, leap and land', group: 'Move', loop: false, minDuration: 0.5 },
  { id: 'punch', label: 'Punch', hint: 'Quick jab with the right arm', group: 'Combat', loop: true, minDuration: 0.35 },
  { id: 'kick', label: 'Kick', hint: 'High front kick', group: 'Combat', loop: true, minDuration: 0.4 },
  { id: 'block', label: 'Block', hint: 'Hold a guard stance', group: 'Combat', loop: true, minDuration: 0.25 },
  { id: 'hit', label: 'Hit', hint: 'Recoil backwards from a blow', group: 'Combat', loop: false, minDuration: 0.3 },
  { id: 'fall', label: 'Fall', hint: 'Knockdown and stay down', group: 'Combat', loop: false, minDuration: 0.6 },
  { id: 'wave', label: 'Wave', hint: 'Wave one hand in greeting', group: 'Pose', loop: true, minDuration: 0.4 },
  { id: 'dance', label: 'Dance', hint: 'Loosen up and groove', group: 'Pose', loop: true, minDuration: 0.5 },
  { id: 'cheer', label: 'Cheer', hint: 'Jump for joy', group: 'Pose', loop: true, minDuration: 0.4 },
]

export const ACTION_MAP: Record<ActionId, ActionMeta> = Object.fromEntries(
  ACTIONS.map((action) => [action.id, action]),
) as Record<ActionId, ActionMeta>

export function actionMovesActor(action: ActionId): boolean {
  return action === 'walk' || action === 'run' || action === 'jump' || action === 'hit' || action === 'fall'
}

export interface BackgroundMeta {
  id: BackgroundId
  name: string
  mood: string
  swatch: [string, string]
  swatchInk: string
}

export const BACKGROUNDS: BackgroundMeta[] = [
  { id: 'rooftop-dawn', name: 'Rooftop Dawn', mood: 'Warm sunrise over the city', swatch: ['#3b3278', '#ffb27a'], swatchInk: '#ffd9a8' },
  { id: 'city-night', name: 'City Night', mood: 'Neon windows and wet streets', swatch: ['#0b1230', '#31418f'], swatchInk: '#ffd66b' },
  { id: 'forest', name: 'Forest', mood: 'Sunbeams through green trees', swatch: ['#d8f0d6', '#3e8a6b'], swatchInk: '#245e4e' },
  { id: 'dojo', name: 'Dojo', mood: 'Paper screens and warm wood', swatch: ['#f8e8c7', '#b46a3d'], swatchInk: '#c43d2f' },
  { id: 'desert', name: 'Desert', mood: 'Golden dunes at sunset', swatch: ['#ffcb79', '#e4764a'], swatchInk: '#ffe3b0' },
  { id: 'space', name: 'Space', mood: 'Stars and a ringed planet', swatch: ['#08061c', '#3a2a80'], swatchInk: '#c8b8ff' },
  { id: 'beach', name: 'Beach', mood: 'Turquoise sea and soft sand', swatch: ['#78d5f5', '#f4d493'], swatchInk: '#16709e' },
  { id: 'snow', name: 'Snow Peaks', mood: 'Quiet pines under falling snow', swatch: ['#243a66', '#b9d6f0'], swatchInk: '#273b63' },
]

export const BACKGROUND_MAP: Record<BackgroundId, BackgroundMeta> = Object.fromEntries(
  BACKGROUNDS.map((background) => [background.id, background]),
) as Record<BackgroundId, BackgroundMeta>

export interface HairMeta {
  id: HairStyle
  label: string
}

export const HAIR_STYLES: HairMeta[] = [
  { id: 'none', label: 'Bald' },
  { id: 'tuft', label: 'Tuft' },
  { id: 'bob', label: 'Bob' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'cap', label: 'Cap' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'headband', label: 'Headband' },
  { id: 'long', label: 'Long' },
]

export interface AccessoryMeta {
  id: Accessory
  label: string
}

export const ACCESSORIES: AccessoryMeta[] = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'cape', label: 'Cape' },
  { id: 'sweatband', label: 'Wristbands' },
]

export interface Swatch {
  name: string
  value: string
}

export const SKIN_SWATCHES: Swatch[] = [
  { name: 'Peach', value: '#f4bd94' },
  { name: 'Honey', value: '#d99864' },
  { name: 'Cocoa', value: '#a86843' },
  { name: 'Umber', value: '#70452f' },
  { name: 'Rose', value: '#f7c9b6' },
  { name: 'Mint', value: '#9fd6b4' },
]

export const SHIRT_SWATCHES: Swatch[] = [
  { name: 'Coral', value: '#ff6b4a' },
  { name: 'Teal', value: '#20b8a6' },
  { name: 'Indigo', value: '#5b6ee1' },
  { name: 'Sun', value: '#ffc247' },
  { name: 'Berry', value: '#d94f8a' },
  { name: 'Lime', value: '#8cc63f' },
  { name: 'Cloud', value: '#eef1f6' },
  { name: 'Ink', value: '#2b2b3a' },
]

export const PANTS_SWATCHES: Swatch[] = [
  { name: 'Midnight', value: '#272a40' },
  { name: 'Denim', value: '#3f5b8f' },
  { name: 'Moss', value: '#3f6047' },
  { name: 'Plum', value: '#5b3a67' },
  { name: 'Sand', value: '#b39a7a' },
  { name: 'Slate', value: '#5d6577' },
]

export const ACCENT_SWATCHES: Swatch[] = [
  { name: 'Gold', value: '#ffd166' },
  { name: 'Coral', value: '#ff7a59' },
  { name: 'Sky', value: '#66c7f0' },
  { name: 'Mint', value: '#7be0c3' },
  { name: 'Rose', value: '#ff8fb1' },
  { name: 'Violet', value: '#b59cff' },
  { name: 'White', value: '#f6f3ec' },
]

export interface TransitionMeta {
  id: TransitionId
  label: string
}

export const TRANSITIONS: TransitionMeta[] = [
  { id: 'cut', label: 'Hard cut' },
  { id: 'fade', label: 'Fade' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'slide', label: 'Slide' },
  { id: 'flash', label: 'Flash' },
]

export interface TextKindMeta {
  id: TextKind
  label: string
  short: string
}

export const TEXT_KINDS: TextKindMeta[] = [
  { id: 'dialogue', label: 'Dialogue', short: 'Speech bubble' },
  { id: 'narration', label: 'Narration', short: 'Caption at the bottom' },
  { id: 'title', label: 'Title card', short: 'Large text in the center' },
]

export interface CameraMeta {
  id: CameraMove
  label: string
  hint: string
}

export const CAMERA_MOVES: CameraMeta[] = [
  { id: 'zoom-in', label: 'Zoom in', hint: 'Push in slowly' },
  { id: 'zoom-out', label: 'Zoom out', hint: 'Start close and pull back' },
  { id: 'pan-left', label: 'Pan left', hint: 'Glide the camera to the left' },
  { id: 'pan-right', label: 'Pan right', hint: 'Glide the camera to the right' },
  { id: 'shake', label: 'Shake', hint: 'Quick impact shake' },
]

export const CAMERA_MAP: Record<CameraMove, CameraMeta> = Object.fromEntries(
  CAMERA_MOVES.map((move) => [move.id, move]),
) as Record<CameraMove, CameraMeta>

export interface SfxMeta {
  id: SfxId
  label: string
  hint: string
  duration: number
}

export const SFX_LIBRARY: SfxMeta[] = [
  { id: 'punch', label: 'Punch', hint: 'Heavy thump with a snap', duration: 0.45 },
  { id: 'kick', label: 'Kick', hint: 'Low, meaty impact', duration: 0.5 },
  { id: 'block', label: 'Block', hint: 'Short wooden clack', duration: 0.3 },
  { id: 'whoosh', label: 'Whoosh', hint: 'Fast air swipe', duration: 0.6 },
  { id: 'jump', label: 'Jump', hint: 'Quick rising blip', duration: 0.5 },
  { id: 'land', label: 'Land', hint: 'Soft heavy landing', duration: 0.5 },
  { id: 'footstep', label: 'Footstep', hint: 'Soft walking step', duration: 0.25 },
  { id: 'runstep', label: 'Running step', hint: 'Quick, bright running step', duration: 0.25 },
  { id: 'hit', label: 'Hit', hint: 'Sharp slap and knock', duration: 0.4 },
  { id: 'fall', label: 'Fall', hint: 'Heavy body thud on the floor', duration: 0.7 },
  { id: 'cheer', label: 'Cheer', hint: 'Bright rising sparkle', duration: 0.8 },
  { id: 'ding', label: 'Ding', hint: 'Bright chime', duration: 0.9 },
  { id: 'pop', label: 'Pop', hint: 'Small bubble pop', duration: 0.3 },
  { id: 'riser', label: 'Riser', hint: 'Building tension sweep', duration: 1.1 },
  { id: 'boom', label: 'Boom', hint: 'Deep cinematic hit', duration: 1.3 },
]

export const SFX_MAP: Record<SfxId, SfxMeta> = Object.fromEntries(
  SFX_LIBRARY.map((sfx) => [sfx.id, sfx]),
) as Record<SfxId, SfxMeta>

export interface MusicMeta {
  id: string
  name: string
  mood: string
  bpm: number
  color: string
}

export const MUSIC_TRACKS: MusicMeta[] = [
  { id: 'sunrise', name: 'First Light', mood: 'Warm lo-fi bounce', bpm: 96, color: '#ffb85c' },
  { id: 'chase', name: 'Rooftop Chase', mood: 'Fast action pulse', bpm: 140, color: '#ff6b6b' },
  { id: 'tension', name: 'Before the Storm', mood: 'Dark, steady suspense', bpm: 84, color: '#7b7ff0' },
  { id: 'victory', name: 'Good Ending', mood: 'Bright feel-good groove', bpm: 120, color: '#34c7a4' },
]

export const MUSIC_MAP: Record<string, MusicMeta> = Object.fromEntries(
  MUSIC_TRACKS.map((track) => [track.id, track]),
)

export interface ExpressionMeta {
  id: ExpressionId
  label: string
  hint: string
}

export const EXPRESSIONS: ExpressionMeta[] = [
  { id: 'auto', label: 'Auto', hint: 'Use the face that fits the action' },
  { id: 'neutral', label: 'Neutral', hint: 'Calm, relaxed face' },
  { id: 'happy', label: 'Happy', hint: 'Smiling eyes and a grin' },
  { id: 'angry', label: 'Angry', hint: 'Sharp brows and a flat mouth' },
  { id: 'surprised', label: 'Surprised', hint: 'Wide eyes and an open mouth' },
  { id: 'pain', label: 'Pain', hint: 'Squeezed eyes and a groan' },
]

export interface PropMeta {
  id: PropId
  name: string
  hint: string
  /** Size multiplier used when the prop is placed on stage. */
  defaultSize: number
}

export const PROPS: PropMeta[] = [
  { id: 'crate', name: 'Wooden crate', hint: 'A sturdy shipping crate', defaultSize: 0.95 },
  { id: 'barrel', name: 'Barrel', hint: 'A metal storage barrel', defaultSize: 1 },
  { id: 'chest', name: 'Treasure chest', hint: 'A chest with gold trim', defaultSize: 0.9 },
  { id: 'cone', name: 'Traffic cone', hint: 'A bright orange cone', defaultSize: 0.9 },
  { id: 'ball', name: 'Football', hint: 'A classic black and white ball', defaultSize: 0.7 },
  { id: 'signpost', name: 'Street sign', hint: 'A sign that points the way', defaultSize: 1.05 },
  { id: 'streetlamp', name: 'Street lamp', hint: 'A warm glowing lamp post', defaultSize: 1.25 },
  { id: 'bench', name: 'Park bench', hint: 'A wooden bench to sit on', defaultSize: 1.05 },
  { id: 'tree', name: 'Tree', hint: 'A leafy park tree', defaultSize: 1.35 },
  { id: 'sword', name: 'Training sword', hint: 'A wooden practice sword', defaultSize: 1 },
]

export const PROP_MAP: Record<PropId, PropMeta> = Object.fromEntries(
  PROPS.map((prop) => [prop.id, prop]),
) as Record<PropId, PropMeta>

export const INK = '#201d2e'
export const PAPER_FONT = '"Plus Jakarta Sans", system-ui, sans-serif'
export const DISPLAY_FONT = '"Fraunces", Georgia, serif'

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
}

import { applyDemoVoices } from './demoVoices'
import { DEFAULT_MIXER } from './project'
import type {
  ActorClip,
  CameraClip,
  Character,
  MusicClip,
  Project,
  PropClip,
  Scene,
  SfxClip,
  TextClip,
} from './types'

/**
 * A complete short film that exercises every part of the studio: four scenes,
 * three characters, twelve actions, camera moves, transitions, dialogue,
 * narration, music, movement sound effects and spoken voices. The scenes grow
 * to fit the baked voices, so the full film runs about 37 seconds.
 */
export function createDemoProject(): Project {
  const characters: Character[] = [
    {
      id: 'char_milo', name: 'Milo', skin: '#f4bd94', shirt: '#ff6b4a', pants: '#272a40', accent: '#ffd166', hair: 'tuft', accessory: 'sweatband',
      voice: { voiceId: 'am_puck', speed: 1.04, pitch: 1, volume: 1, pauseMs: 180 },
    },
    {
      id: 'char_nova', name: 'Nova', skin: '#d99864', shirt: '#20b8a6', pants: '#3f5b8f', accent: '#ffd166', hair: 'bob', accessory: 'glasses',
      voice: { voiceId: 'af_nova', speed: 1, pitch: 0, volume: 1, pauseMs: 200 },
    },
    {
      id: 'char_pip', name: 'Pip', skin: '#f7c9b6', shirt: '#ffc247', pants: '#3f6047', accent: '#ff7a59', hair: 'cap', accessory: 'none',
      voice: { voiceId: 'af_sky', speed: 1.08, pitch: 2, volume: 1, pauseMs: 160 },
    },
  ]

  const scenes: Scene[] = [
    { id: 'scene_dawn', name: 'The Challenge', background: 'rooftop-dawn', duration: 5.5, transition: 'cut', transitionDuration: 0.5 },
    { id: 'scene_chase', name: 'The Chase', background: 'city-night', duration: 6, transition: 'wipe', transitionDuration: 0.45 },
    { id: 'scene_dojo', name: 'Showdown', background: 'dojo', duration: 6.5, transition: 'flash', transitionDuration: 0.28 },
    { id: 'scene_beach', name: 'Aftermath', background: 'beach', duration: 5, transition: 'fade', transitionDuration: 0.6 },
  ]

  const s1 = scenes[0].id
  const s2 = scenes[1].id
  const s3 = scenes[2].id
  const s4 = scenes[3].id

  const rawActors: Array<Omit<ActorClip, 'rotation' | 'expression'>> = [
    // Scene 1 — The Challenge
    { id: 'a01', sceneId: s1, characterId: 'char_nova', action: 'walk', start: 0.9, duration: 2.4, x: 0.93, x2: 0.67, facing: -1, size: 1.05 },
    { id: 'a02', sceneId: s1, characterId: 'char_nova', action: 'idle', start: 3.3, duration: 2.2, x: 0.67, x2: 0.67, facing: -1, size: 1.05 },
    { id: 'a03', sceneId: s1, characterId: 'char_milo', action: 'wave', start: 0, duration: 2.7, x: 0.3, x2: 0.3, facing: 1, size: 1.05 },
    { id: 'a04', sceneId: s1, characterId: 'char_milo', action: 'idle', start: 2.7, duration: 2.8, x: 0.3, x2: 0.3, facing: 1, size: 1.05 },

    // Scene 2 — The Chase (Nova clips come first so Milo stays in front while they run)
    { id: 'a05', sceneId: s2, characterId: 'char_nova', action: 'run', start: 0.15, duration: 3.2, x: 0.04, x2: 0.48, facing: 1, size: 1.05 },
    { id: 'a06', sceneId: s2, characterId: 'char_nova', action: 'jump', start: 3.35, duration: 0.9, x: 0.48, x2: 0.68, facing: 1, size: 1.05 },
    { id: 'a07', sceneId: s2, characterId: 'char_nova', action: 'run', start: 4.25, duration: 1.4, x: 0.68, x2: 0.8, facing: 1, size: 1.05 },
    { id: 'a08', sceneId: s2, characterId: 'char_nova', action: 'idle', start: 5.65, duration: 0.35, x: 0.8, x2: 0.8, facing: 1, size: 1.05 },
    { id: 'a09', sceneId: s2, characterId: 'char_milo', action: 'run', start: 0, duration: 3.36, x: 0.16, x2: 0.6, facing: 1, size: 1.05 },
    { id: 'a10', sceneId: s2, characterId: 'char_milo', action: 'jump', start: 3.36, duration: 0.9, x: 0.6, x2: 0.8, facing: 1, size: 1.05 },
    { id: 'a11', sceneId: s2, characterId: 'char_milo', action: 'run', start: 4.26, duration: 1.44, x: 0.8, x2: 0.92, facing: 1, size: 1.05 },
    { id: 'a12', sceneId: s2, characterId: 'char_milo', action: 'idle', start: 5.7, duration: 0.3, x: 0.92, x2: 0.92, facing: 1, size: 1.05 },

    // Scene 3 — Showdown
    { id: 'a13', sceneId: s3, characterId: 'char_nova', action: 'idle', start: 0, duration: 0.5, x: 0.66, x2: 0.66, facing: -1, size: 1.05 },
    { id: 'a14', sceneId: s3, characterId: 'char_nova', action: 'punch', start: 0.5, duration: 0.67, x: 0.66, x2: 0.66, facing: -1, size: 1.05 },
    { id: 'a15', sceneId: s3, characterId: 'char_nova', action: 'block', start: 1.17, duration: 0.93, x: 0.66, x2: 0.66, facing: -1, size: 1.05 },
    { id: 'a16', sceneId: s3, characterId: 'char_nova', action: 'kick', start: 2.1, duration: 0.76, x: 0.66, x2: 0.66, facing: -1, size: 1.05 },
    { id: 'a17', sceneId: s3, characterId: 'char_nova', action: 'block', start: 2.86, duration: 0.41, x: 0.66, x2: 0.66, facing: -1, size: 1.05 },
    { id: 'a18', sceneId: s3, characterId: 'char_nova', action: 'hit', start: 3.27, duration: 0.73, x: 0.66, x2: 0.72, facing: -1, size: 1.05 },
    { id: 'a19', sceneId: s3, characterId: 'char_nova', action: 'idle', start: 4, duration: 0.3, x: 0.72, x2: 0.72, facing: -1, size: 1.05 },
    { id: 'a20', sceneId: s3, characterId: 'char_nova', action: 'fall', start: 4.3, duration: 2.2, x: 0.72, x2: 0.86, facing: -1, size: 1.05 },
    { id: 'a21', sceneId: s3, characterId: 'char_milo', action: 'block', start: 0, duration: 1.25, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a22', sceneId: s3, characterId: 'char_milo', action: 'punch', start: 1.25, duration: 0.67, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a23', sceneId: s3, characterId: 'char_milo', action: 'block', start: 1.92, duration: 1.03, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a24', sceneId: s3, characterId: 'char_milo', action: 'punch', start: 2.95, duration: 0.67, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a25', sceneId: s3, characterId: 'char_milo', action: 'idle', start: 3.62, duration: 0.33, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a26', sceneId: s3, characterId: 'char_milo', action: 'kick', start: 3.95, duration: 0.76, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a27', sceneId: s3, characterId: 'char_milo', action: 'idle', start: 4.71, duration: 0.59, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },
    { id: 'a28', sceneId: s3, characterId: 'char_milo', action: 'cheer', start: 5.3, duration: 1.2, x: 0.34, x2: 0.34, facing: 1, size: 1.05 },

    // Scene 4 — Aftermath
    { id: 'a29', sceneId: s4, characterId: 'char_pip', action: 'cheer', start: 0.2, duration: 3, x: 0.65, x2: 0.65, facing: -1, size: 0.85 },
    { id: 'a30', sceneId: s4, characterId: 'char_pip', action: 'wave', start: 3.2, duration: 1.75, x: 0.65, x2: 0.65, facing: -1, size: 0.85 },
    { id: 'a31', sceneId: s4, characterId: 'char_milo', action: 'wave', start: 0, duration: 1.45, x: 0.4, x2: 0.4, facing: 1, size: 1.05 },
    { id: 'a32', sceneId: s4, characterId: 'char_milo', action: 'dance', start: 1.45, duration: 1.95, x: 0.4, x2: 0.4, facing: 1, size: 1.05 },
    { id: 'a33', sceneId: s4, characterId: 'char_milo', action: 'idle', start: 3.4, duration: 1.6, x: 0.4, x2: 0.4, facing: 1, size: 1.05 },
  ]

  const actors: ActorClip[] = rawActors.map((clip) => ({ ...clip, rotation: 0, expression: 'auto' }))

  const texts: TextClip[] = [
    { id: 't01', sceneId: s1, kind: 'narration', text: 'Rooftop nine. Sunrise. One last race across the city.', characterId: null, start: 0.5, duration: 1.9 },
    { id: 't02', sceneId: s1, kind: 'dialogue', text: "You're late, Nova.", characterId: 'char_milo', start: 2.85, duration: 1.3 },
    { id: 't03', sceneId: s1, kind: 'dialogue', text: 'I let you think you had a head start.', characterId: 'char_nova', start: 4.25, duration: 1.2 },

    { id: 't04', sceneId: s2, kind: 'dialogue', text: 'Last one to the dojo buys dinner!', characterId: 'char_milo', start: 0.8, duration: 1.45 },
    { id: 't05', sceneId: s2, kind: 'dialogue', text: 'You wish!', characterId: 'char_nova', start: 2.45, duration: 1.2 },
    { id: 't06', sceneId: s2, kind: 'narration', text: 'One rooftop gap. No looking down.', characterId: null, start: 4.55, duration: 1.35 },

    { id: 't07', sceneId: s3, kind: 'dialogue', text: 'Too slow!', characterId: 'char_milo', start: 0.25, duration: 0.95 },
    { id: 't08', sceneId: s3, kind: 'dialogue', text: 'Try this!', characterId: 'char_nova', start: 1.58, duration: 0.95 },
    { id: 't09', sceneId: s3, kind: 'dialogue', text: 'Hiii-ya!', characterId: 'char_milo', start: 3.62, duration: 0.9 },
    { id: 't10', sceneId: s3, kind: 'narration', text: 'Round over. Dinner is on Nova.', characterId: null, start: 5.35, duration: 1.1 },

    { id: 't11', sceneId: s4, kind: 'dialogue', text: 'Best two out of three?', characterId: 'char_milo', start: 0.5, duration: 1.65 },
    { id: 't12', sceneId: s4, kind: 'dialogue', text: 'Dinner first!', characterId: 'char_pip', start: 2.3, duration: 1.35 },
    { id: 't13', sceneId: s4, kind: 'narration', text: 'The city was quiet again. For now.', characterId: null, start: 3.85, duration: 1.1 },
  ]

  const cameras: CameraClip[] = [
    { id: 'c01', sceneId: s1, start: 0.3, duration: 5.2, move: 'pan-right', intensity: 0.9 },
    { id: 'c02', sceneId: s2, start: 0.1, duration: 5.9, move: 'pan-right', intensity: 1 },
    { id: 'c03', sceneId: s3, start: 0, duration: 2, move: 'zoom-in', intensity: 0.8 },
    { id: 'c04', sceneId: s3, start: 3.15, duration: 0.55, move: 'shake', intensity: 1 },
    { id: 'c05', sceneId: s3, start: 4.2, duration: 0.6, move: 'shake', intensity: 1 },
    { id: 'c06', sceneId: s3, start: 5, duration: 1.4, move: 'zoom-in', intensity: 0.55 },
    { id: 'c07', sceneId: s4, start: 0, duration: 5, move: 'zoom-out', intensity: 0.8 },
  ]

  const music: MusicClip[] = [
    { id: 'm01', sceneId: s1, trackId: 'sunrise', start: 0, duration: 5.5, volume: 0.62 },
    { id: 'm02', sceneId: s2, trackId: 'chase', start: 0, duration: 6, volume: 0.6 },
    { id: 'm03', sceneId: s3, trackId: 'tension', start: 0, duration: 6.5, volume: 0.64 },
    { id: 'm04', sceneId: s4, trackId: 'victory', start: 0, duration: 5, volume: 0.64 },
  ]

  const sfx: SfxClip[] = [
    // Scene 1 — footsteps as Nova walks in, pop on the title line, chime on Nova's reply
    { id: 'x01', sceneId: s1, kind: 'pop', start: 0.5, duration: 0.3, volume: 0.6 },
    { id: 'x02', sceneId: s1, kind: 'ding', start: 4.25, duration: 0.9, volume: 0.55 },
    { id: 'x30', sceneId: s1, kind: 'footstep', start: 0.95, duration: 0.25, volume: 0.5 },
    { id: 'x31', sceneId: s1, kind: 'footstep', start: 1.35, duration: 0.25, volume: 0.42 },
    { id: 'x32', sceneId: s1, kind: 'footstep', start: 1.75, duration: 0.25, volume: 0.5 },
    { id: 'x33', sceneId: s1, kind: 'footstep', start: 2.15, duration: 0.25, volume: 0.42 },
    { id: 'x34', sceneId: s1, kind: 'footstep', start: 2.55, duration: 0.25, volume: 0.5 },
    { id: 'x35', sceneId: s1, kind: 'footstep', start: 2.95, duration: 0.25, volume: 0.42 },

    // Scene 2 — running steps, jumps, landings and whooshes
    { id: 'x03', sceneId: s2, kind: 'whoosh', start: 0.35, duration: 0.6, volume: 0.55 },
    { id: 'x04', sceneId: s2, kind: 'riser', start: 2.65, duration: 1.1, volume: 0.4 },
    { id: 'x05', sceneId: s2, kind: 'jump', start: 3.36, duration: 0.5, volume: 0.55 },
    { id: 'x06', sceneId: s2, kind: 'jump', start: 3.44, duration: 0.5, volume: 0.45 },
    { id: 'x07', sceneId: s2, kind: 'land', start: 4.25, duration: 0.5, volume: 0.65 },
    { id: 'x08', sceneId: s2, kind: 'land', start: 4.33, duration: 0.5, volume: 0.55 },
    { id: 'x09', sceneId: s2, kind: 'whoosh', start: 4.95, duration: 0.6, volume: 0.45 },
    { id: 'x36', sceneId: s2, kind: 'runstep', start: 0.2, duration: 0.25, volume: 0.5 },
    { id: 'x37', sceneId: s2, kind: 'runstep', start: 0.42, duration: 0.25, volume: 0.38 },
    { id: 'x38', sceneId: s2, kind: 'runstep', start: 0.64, duration: 0.25, volume: 0.5 },
    { id: 'x39', sceneId: s2, kind: 'runstep', start: 0.86, duration: 0.25, volume: 0.38 },
    { id: 'x40', sceneId: s2, kind: 'runstep', start: 1.08, duration: 0.25, volume: 0.5 },
    { id: 'x41', sceneId: s2, kind: 'runstep', start: 1.3, duration: 0.25, volume: 0.38 },
    { id: 'x42', sceneId: s2, kind: 'runstep', start: 1.52, duration: 0.25, volume: 0.5 },
    { id: 'x43', sceneId: s2, kind: 'runstep', start: 1.74, duration: 0.25, volume: 0.38 },
    { id: 'x44', sceneId: s2, kind: 'runstep', start: 1.96, duration: 0.25, volume: 0.5 },
    { id: 'x45', sceneId: s2, kind: 'runstep', start: 2.18, duration: 0.25, volume: 0.38 },
    { id: 'x46', sceneId: s2, kind: 'runstep', start: 2.4, duration: 0.25, volume: 0.5 },
    { id: 'x47', sceneId: s2, kind: 'runstep', start: 2.62, duration: 0.25, volume: 0.38 },
    { id: 'x48', sceneId: s2, kind: 'runstep', start: 2.84, duration: 0.25, volume: 0.5 },
    { id: 'x49', sceneId: s2, kind: 'runstep', start: 3.06, duration: 0.25, volume: 0.38 },
    { id: 'x50', sceneId: s2, kind: 'runstep', start: 4.5, duration: 0.25, volume: 0.5 },
    { id: 'x51', sceneId: s2, kind: 'runstep', start: 4.72, duration: 0.25, volume: 0.38 },
    { id: 'x52', sceneId: s2, kind: 'runstep', start: 4.94, duration: 0.25, volume: 0.5 },
    { id: 'x53', sceneId: s2, kind: 'runstep', start: 5.16, duration: 0.25, volume: 0.38 },
    { id: 'x54', sceneId: s2, kind: 'runstep', start: 5.38, duration: 0.25, volume: 0.5 },
    { id: 'x55', sceneId: s2, kind: 'runstep', start: 5.6, duration: 0.25, volume: 0.38 },

    // Scene 3 — every strike lands, then Nova hits the floor
    { id: 'x10', sceneId: s3, kind: 'whoosh', start: 0.52, duration: 0.6, volume: 0.55 },
    { id: 'x11', sceneId: s3, kind: 'block', start: 0.78, duration: 0.3, volume: 0.7 },
    { id: 'x12', sceneId: s3, kind: 'whoosh', start: 1.28, duration: 0.6, volume: 0.5 },
    { id: 'x13', sceneId: s3, kind: 'block', start: 1.53, duration: 0.3, volume: 0.7 },
    { id: 'x14', sceneId: s3, kind: 'whoosh', start: 2.13, duration: 0.6, volume: 0.5 },
    { id: 'x15', sceneId: s3, kind: 'block', start: 2.42, duration: 0.3, volume: 0.75 },
    { id: 'x16', sceneId: s3, kind: 'whoosh', start: 2.98, duration: 0.6, volume: 0.5 },
    { id: 'x17', sceneId: s3, kind: 'punch', start: 3.24, duration: 0.45, volume: 0.9 },
    { id: 'x18', sceneId: s3, kind: 'whoosh', start: 3.98, duration: 0.6, volume: 0.55 },
    { id: 'x19', sceneId: s3, kind: 'kick', start: 4.27, duration: 0.5, volume: 0.9 },
    { id: 'x20', sceneId: s3, kind: 'boom', start: 5.84, duration: 1.3, volume: 0.5 },
    { id: 'x56', sceneId: s3, kind: 'hit', start: 3.27, duration: 0.4, volume: 0.8 },
    { id: 'x57', sceneId: s3, kind: 'fall', start: 5.06, duration: 0.7, volume: 0.8 },

    // Scene 4 — cheer, dance steps and a pop on the last line
    { id: 'x21', sceneId: s4, kind: 'ding', start: 0.3, duration: 0.9, volume: 0.55 },
    { id: 'x22', sceneId: s4, kind: 'whoosh', start: 1.45, duration: 0.6, volume: 0.45 },
    { id: 'x23', sceneId: s4, kind: 'pop', start: 2.32, duration: 0.3, volume: 0.6 },
    { id: 'x58', sceneId: s4, kind: 'cheer', start: 0.24, duration: 0.8, volume: 0.5 },
    { id: 'x59', sceneId: s4, kind: 'footstep', start: 1.6, duration: 0.25, volume: 0.4 },
    { id: 'x60', sceneId: s4, kind: 'footstep', start: 1.85, duration: 0.25, volume: 0.34 },
    { id: 'x61', sceneId: s4, kind: 'footstep', start: 2.1, duration: 0.25, volume: 0.4 },
    { id: 'x62', sceneId: s4, kind: 'footstep', start: 2.35, duration: 0.25, volume: 0.34 },
    { id: 'x63', sceneId: s4, kind: 'footstep', start: 2.6, duration: 0.25, volume: 0.4 },
    { id: 'x64', sceneId: s4, kind: 'footstep', start: 2.85, duration: 0.25, volume: 0.34 },
    { id: 'x65', sceneId: s4, kind: 'footstep', start: 3.1, duration: 0.25, volume: 0.4 },
  ]

  const props: PropClip[] = [
    { id: 'p01', sceneId: s1, kind: 'barrel', start: 0, duration: 5.5, x: 0.13, size: 1 },
    { id: 'p02', sceneId: s1, kind: 'cone', start: 0, duration: 5.5, x: 0.52, size: 0.85 },
    { id: 'p03', sceneId: s2, kind: 'streetlamp', start: 0, duration: 6, x: 0.9, size: 1.05 },
    { id: 'p04', sceneId: s2, kind: 'crate', start: 0, duration: 6, x: 0.3, size: 0.85 },
    { id: 'p05', sceneId: s3, kind: 'crate', start: 0, duration: 6.5, x: 0.14, size: 0.9 },
    { id: 'p06', sceneId: s3, kind: 'sword', start: 0, duration: 6.5, x: 0.88, size: 0.95 },
    { id: 'p07', sceneId: s4, kind: 'ball', start: 0, duration: 5, x: 0.53, size: 0.7 },
    { id: 'p08', sceneId: s4, kind: 'chest', start: 2.6, duration: 2.4, x: 0.86, size: 0.9 },
  ]

  const base: Project = {
    version: 1,
    title: 'Skyline Showdown',
    characters,
    scenes,
    actors,
    texts,
    cameras,
    music,
    sfx,
    assets: [],
    props,
    narrator: { voiceId: 'bm_george', speed: 0.96, pitch: -1, volume: 1, pauseMs: 320 },
    ducking: 0.6,
    mixer: { ...DEFAULT_MIXER },
  }

  return applyDemoVoices(base)
}

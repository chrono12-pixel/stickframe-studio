import { ACTION_MAP, CAMERA_MOVES, EXPRESSIONS, MAX_SCENE_DURATION, MIN_SCENE_DURATION, PROPS, SFX_MAP, TEXT_KINDS } from './constants'
import { clamp, fitClipTiming, sceneById } from './project'
import type { ActorClip, CameraClip, Character, ClipType, MusicClip, Project, PropClip, Scene, SfxClip, TextClip, VoiceSettings } from './types'

type Loose = Record<string, unknown>

/** Applies a patch to one clip, clamping times and values to valid ranges. */
export function updateClipInProject(project: Project, type: ClipType, id: string, patch: Loose): Project {
  switch (type) {
    case 'actor':
      return {
        ...project,
        actors: project.actors.map((clip) => {
          if (clip.id !== id) return clip
          const next: ActorClip = { ...clip, ...(patch as Partial<ActorClip>) }
          next.x = clamp(next.x, 0.02, 0.98)
          next.x2 = clamp(next.x2, 0.02, 0.98)
          next.size = clamp(next.size, 0.6, 1.6)
          next.facing = next.facing === -1 ? -1 : 1
          next.rotation = clamp(Number.isFinite(next.rotation) ? next.rotation : 0, -45, 45)
          if (!EXPRESSIONS.some((item) => item.id === next.expression)) next.expression = clip.expression
          if (!ACTION_MAP[next.action]) next.action = clip.action
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, next.duration, ACTION_MAP[next.action].minDuration))
          return next
        }),
      }
    case 'text':
      return {
        ...project,
        texts: project.texts.map((clip) => {
          if (clip.id !== id) return clip
          const next: TextClip = { ...clip, ...(patch as Partial<TextClip>) }
          if (!TEXT_KINDS.some((kind) => kind.id === next.kind)) next.kind = clip.kind
          if (next.kind !== 'dialogue') next.characterId = null
          if (next.kind === 'dialogue' && next.characterId && !project.characters.some((character) => character.id === next.characterId)) {
            next.characterId = project.characters[0]?.id ?? null
          }
          if (next.kind === 'dialogue' && !next.characterId) next.characterId = project.characters[0]?.id ?? null
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, next.duration, 0.3))
          if (next.kind === 'title') {
            delete next.voice
          } else if (clip.voice) {
            // Follow the text clip. Trimming the left edge moves the audio read point
            // so the voice that stays inside the clip is the same part of the line.
            const leftTrim = next.start - clip.start
            const trimmedLeft = next.duration < clip.duration - 0.0001 && leftTrim > 0.0001
            const voice = { ...clip.voice }
            if (trimmedLeft) voice.offset = voice.offset + leftTrim
            voice.offset = clamp(voice.offset, 0, Math.max(0, voice.audioDuration - 0.05))
            next.voice = voice
          }
          return next
        }),
      }
    case 'camera':
      return {
        ...project,
        cameras: project.cameras.map((clip) => {
          if (clip.id !== id) return clip
          const next: CameraClip = { ...clip, ...(patch as Partial<CameraClip>) }
          if (!CAMERA_MOVES.some((move) => move.id === next.move)) next.move = clip.move
          next.intensity = clamp(next.intensity, 0, 1)
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, next.duration, 0.2))
          return next
        }),
      }
    case 'music':
      return {
        ...project,
        music: project.music.map((clip) => {
          if (clip.id !== id) return clip
          const next: MusicClip = { ...clip, ...(patch as Partial<MusicClip>) }
          next.volume = clamp(next.volume, 0, 1)
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, next.duration, 0.3))
          return next
        }),
      }
    case 'sfx':
      return {
        ...project,
        sfx: project.sfx.map((clip) => {
          if (clip.id !== id) return clip
          const next: SfxClip = { ...clip, ...(patch as Partial<SfxClip>) }
          if (!SFX_MAP[next.kind]) next.kind = clip.kind
          next.volume = clamp(next.volume, 0, 1)
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, SFX_MAP[next.kind].duration, 0.2))
          return next
        }),
      }
    case 'prop':
      return {
        ...project,
        props: project.props.map((clip) => {
          if (clip.id !== id) return clip
          const next: PropClip = { ...clip, ...(patch as Partial<PropClip>) }
          if (!PROPS.some((item) => item.id === next.kind)) next.kind = clip.kind
          next.x = clamp(next.x, 0.02, 0.98)
          next.size = clamp(next.size, 0.4, 2.2)
          const scene = sceneById(project, next.sceneId)
          if (scene) Object.assign(next, fitClipTiming(scene, next.start, next.duration, 0.3))
          return next
        }),
      }
  }
}

function clampSceneClips(project: Project, scene: Scene): Project {
  return {
    ...project,
    actors: project.actors.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, ACTION_MAP[clip.action].minDuration) } : clip)),
    texts: project.texts.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, 0.3) } : clip)),
    cameras: project.cameras.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, 0.2) } : clip)),
    music: project.music.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, 0.3) } : clip)),
    sfx: project.sfx.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, 0.2) } : clip)),
    props: project.props.map((clip) => (clip.sceneId === scene.id ? { ...clip, ...fitClipTiming(scene, clip.start, clip.duration, 0.3) } : clip)),
  }
}

export function updateSceneInProject(project: Project, sceneId: string, patch: Partial<Scene>): Project {
  const original = sceneById(project, sceneId)
  if (!original) return project
  const next: Scene = { ...original, ...patch }
  next.duration = Math.round(clamp(next.duration, MIN_SCENE_DURATION, MAX_SCENE_DURATION) * 1000) / 1000
  next.transitionDuration = clamp(next.transitionDuration, 0, Math.min(1.5, next.duration))
  if (!next.name.trim()) next.name = original.name
  let updated: Project = { ...project, scenes: project.scenes.map((scene) => (scene.id === sceneId ? next : scene)) }
  if (next.duration !== original.duration) updated = clampSceneClips(updated, next)
  return updated
}

export function updateCharacterInProject(project: Project, characterId: string, patch: Partial<Character>): Project {
  return {
    ...project,
    characters: project.characters.map((character) => (character.id === characterId ? { ...character, ...patch } : character)),
  }
}

/** Changes one field group of a character's voice without touching the rest. */
export function updateCharacterVoice(project: Project, characterId: string, patch: Partial<VoiceSettings>): Project {
  return {
    ...project,
    characters: project.characters.map((character) => (character.id === characterId ? { ...character, voice: { ...character.voice, ...patch } } : character)),
  }
}

export function updateNarratorVoice(project: Project, patch: Partial<VoiceSettings>): Project {
  return { ...project, narrator: { ...project.narrator, ...patch } }
}

export function removeCharacterFromProject(project: Project, characterId: string): Project {
  if (project.characters.length <= 1) return project
  return {
    ...project,
    characters: project.characters.filter((character) => character.id !== characterId),
    actors: project.actors.filter((clip) => clip.characterId !== characterId),
    texts: project.texts.map((clip) => (clip.characterId === characterId ? { ...clip, characterId: null } : clip)),
  }
}

export function removeClipFromProject(project: Project, type: ClipType, id: string): Project {
  switch (type) {
    case 'actor':
      return { ...project, actors: project.actors.filter((clip) => clip.id !== id) }
    case 'text':
      return { ...project, texts: project.texts.filter((clip) => clip.id !== id) }
    case 'camera':
      return { ...project, cameras: project.cameras.filter((clip) => clip.id !== id) }
    case 'music':
      return { ...project, music: project.music.filter((clip) => clip.id !== id) }
    case 'sfx':
      return { ...project, sfx: project.sfx.filter((clip) => clip.id !== id) }
    case 'prop':
      return { ...project, props: project.props.filter((clip) => clip.id !== id) }
  }
}

/** Copies a clip a little later in the same scene, keeping it inside the scene bounds. */
export function duplicateClipInProject(project: Project, type: ClipType, id: string, newId: string): Project {
  const copyInto = <T extends { id: string; sceneId: string; start: number; duration: number }>(clip: T, minDuration: number): T | null => {
    const scene = sceneById(project, clip.sceneId)
    if (!scene) return null
    const room = scene.duration - (clip.start + clip.duration)
    const offset = room >= 0.4 ? 0.5 : room >= 0.15 ? 0.2 : 0.25
    const start = clamp(clip.start + offset, 0, Math.max(0, scene.duration - minDuration))
    const timing = fitClipTiming(scene, start, clip.duration, minDuration)
    return { ...clip, id: newId, ...timing }
  }

  switch (type) {
    case 'actor': {
      const source = project.actors.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, ACTION_MAP[source.action].minDuration) : null
      return copy ? { ...project, actors: [...project.actors, copy] } : project
    }
    case 'text': {
      const source = project.texts.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, 0.3) : null
      if (copy) copy.voice = source?.voice ? { ...source.voice } : undefined
      return copy ? { ...project, texts: [...project.texts, copy] } : project
    }
    case 'camera': {
      const source = project.cameras.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, 0.2) : null
      return copy ? { ...project, cameras: [...project.cameras, copy] } : project
    }
    case 'music': {
      const source = project.music.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, 0.3) : null
      return copy ? { ...project, music: [...project.music, copy] } : project
    }
    case 'sfx': {
      const source = project.sfx.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, 0.2) : null
      return copy ? { ...project, sfx: [...project.sfx, copy] } : project
    }
    case 'prop': {
      const source = project.props.find((clip) => clip.id === id)
      const copy = source ? copyInto(source, 0.3) : null
      return copy ? { ...project, props: [...project.props, copy] } : project
    }
  }
}

export function removeSceneFromProject(project: Project, sceneId: string): Project {
  if (project.scenes.length <= 1) return project
  return {
    ...project,
    scenes: project.scenes.filter((scene) => scene.id !== sceneId),
    actors: project.actors.filter((clip) => clip.sceneId !== sceneId),
    texts: project.texts.filter((clip) => clip.sceneId !== sceneId),
    cameras: project.cameras.filter((clip) => clip.sceneId !== sceneId),
    music: project.music.filter((clip) => clip.sceneId !== sceneId),
    sfx: project.sfx.filter((clip) => clip.sceneId !== sceneId),
    props: project.props.filter((clip) => clip.sceneId !== sceneId),
  }
}

/** Moves a scene up or down. Clips are tied to scene ids, so they travel with it. */
export function moveSceneInProject(project: Project, sceneId: string, direction: -1 | 1): Project {
  const index = project.scenes.findIndex((scene) => scene.id === sceneId)
  const target = index + direction
  if (index < 0 || target < 0 || target >= project.scenes.length) return project
  const scenes = [...project.scenes]
  const [scene] = scenes.splice(index, 1)
  scenes.splice(target, 0, scene)
  return { ...project, scenes }
}

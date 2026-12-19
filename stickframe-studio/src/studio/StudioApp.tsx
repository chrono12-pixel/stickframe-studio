import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  PanelLeft,
  Play,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react'
import {
  applyPreviewMix,
  forgetDecodedAsset,
  forgetDecodedVoice,
  invalidateProjectAudioCache,
  mixerGains,
  playPreviewAudio,
  prefetchProjectAudio,
  readAudioFile,
  readVoiceRecording,
  stopPreviewAudio,
  unlockPreviewAudio,
  type PreviewAudioOutcome,
} from './audio'
import { ExportModal } from './components/ExportModal'
import { Inspector } from './components/Inspector'
import { Library } from './components/Library'
import { MixerPanel } from './components/MixerPanel'
import { Stage } from './components/Stage'
import { Timeline } from './components/Timeline'
import { DEMO_VOICE_PREFIX, ensureDemoVoiceAudio } from './demoVoices'
import { FPS, MAX_SCENE_DURATION, PROP_MAP, SFX_MAP, uid } from './constants'
import {
  duplicateClipInProject,
  moveSceneInProject,
  removeCharacterFromProject,
  removeClipFromProject,
  removeSceneFromProject,
  updateCharacterInProject,
  updateCharacterVoice,
  updateClipInProject,
  updateNarratorVoice,
  updateSceneInProject,
} from './edits'
import { formatTime } from './format'
import {
  clamp,
  createActorClip,
  createCameraClip,
  createCharacter,
  createMusicClip,
  createPropClip,
  createScene,
  createSfxClip,
  createTextClip,
  fitSceneForVoice,
  loadProject,
  locateScene,
  saveProject,
  sceneStarts,
  snapTime,
  totalDuration,
  voiceOwnerFor,
} from './project'
import { createDemoProject } from './sample'
import { playVoiceDataUrl, synthesizeSpeech } from './tts'
import type {
  BackgroundId,
  Character,
  ClipType,
  MixerState,
  MusicAsset,
  Project,
  PropId,
  Scene,
  Selection,
  SfxId,
  TextKind,
  Toast,
  VoiceSettings,
} from './types'
import { deleteVoiceAudio, getVoiceAudio, putVoiceAudio } from './voiceStore'

const MAX_AUDIO_BYTES = 2.5 * 1024 * 1024
const MAX_RECORDING_BYTES = 12 * 1024 * 1024
const HISTORY_LIMIT = 80
const COALESCE_MS = 900

interface VoiceGenResult {
  ok: boolean
  duration: number
  start: number
  end: number
  extended: number
  clamped: boolean
}

function BrandMark() {
  return (
    <span className="brand__mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="16" cy="7.5" r="3.4" />
        <path d="M16 11v8M16 14l-6 4M16 14l6-2M16 19l-5 7M16 19l5 6" />
      </svg>
    </span>
  )
}

interface HistoryState {
  past: Project[]
  future: Project[]
}

interface VoiceJob {
  id: string
  label: string
  batch: boolean
}

export function StudioApp() {
  const initialRef = useRef<{ project: Project; restored: boolean } | null>(null)
  if (!initialRef.current) initialRef.current = loadProject(createDemoProject)
  const initial = initialRef.current

  const [project, setProject] = useState<Project>(initial.project)
  const [savedState, setSavedState] = useState<'saved' | 'saving' | 'error'>('saved')
  const [selection, setSelection] = useState<Selection>({ type: 'scene', id: initial.project.scenes[0].id })
  const [castId, setCastId] = useState<string>(initial.project.characters[0]?.id ?? '')
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [starting, setStarting] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [history, setHistory] = useState<HistoryState>({ past: [], future: [] })
  const [voiceJob, setVoiceJob] = useState<VoiceJob | null>(null)
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  const [mixerOpen, setMixerOpen] = useState(false)
  const [audioBlocked, setAudioBlocked] = useState(false)

  const projectRef = useRef(project)
  projectRef.current = project
  const timeRef = useRef(time)
  timeRef.current = time
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const castIdRef = useRef(castId)
  castIdRef.current = castId
  const playingRef = useRef(playing)
  playingRef.current = playing
  const startingRef = useRef(false)
  const playAnchorRef = useRef({ wall: 0, t0: 0 })
  const toastIdRef = useRef(0)
  const toastTimersRef = useRef<number[]>([])
  const voiceBusyRef = useRef(false)
  const lastPushRef = useRef<{ key: string; at: number }>({ key: '', at: 0 })
  const historyRef = useRef(history)
  historyRef.current = history
  const demoAudioStartedRef = useRef(false)

  /* ------------------------------ toasts ------------------------------ */

  function pushToast(message: string, tone: Toast['tone'] = 'success'): void {
    toastIdRef.current += 1
    const id = toastIdRef.current
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }])
    const timer = window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id))
      toastTimersRef.current = toastTimersRef.current.filter((item) => item !== timer)
    }, 4500)
    toastTimersRef.current.push(timer)
  }

  function dismissToast(id: number): void {
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }

  /* ------------------------------ persistence ------------------------------ */

  useEffect(() => {
    setSavedState('saving')
    const handle = window.setTimeout(() => {
      setSavedState(saveProject(project) ? 'saved' : 'error')
    }, 260)
    return () => window.clearTimeout(handle)
  }, [project])

  useEffect(() => {
    // Warm the soundtrack cache shortly after edits settle so Play starts quickly.
    const handle = window.setTimeout(() => prefetchProjectAudio(project), 500)
    return () => window.clearTimeout(handle)
  }, [project])

  useEffect(() => {
    // The demo film ships with spoken voices. Copy the voice files into the local
    // voice store once, then refresh the mix so the voices are heard right away.
    if (demoAudioStartedRef.current) return
    demoAudioStartedRef.current = true
    void ensureDemoVoiceAudio()
      .then((restored) => {
        if (restored === 0) return
        invalidateProjectAudioCache()
        prefetchProjectAudio(projectRef.current)
        if (projectRef.current.texts.some((clip) => clip.voice?.assetId.startsWith(DEMO_VOICE_PREFIX))) {
          pushToast('Demo voices loaded. Press Preview to watch and hear the film.', 'info')
        }
      })
      .catch(() => undefined)
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // The first click or key press unlocks sound for browsers that block autoplay.
    const unlock = () => {
      void unlockPreviewAudio().then((ok) => {
        if (ok) setAudioBlocked(false)
      })
    }
    window.addEventListener('pointerdown', unlock, { capture: true, once: true })
    window.addEventListener('keydown', unlock, { capture: true, once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [])

  useEffect(() => {
    const timers = toastTimersRef.current
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
      stopPreviewAudio()
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      pushToast(
        initial.restored
          ? 'Demo story loaded. Press Preview to watch it, or start editing anything.'
          : 'Welcome back. Your saved project is ready.',
        'info',
      )
    }, 550)
    return () => window.clearTimeout(handle)
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ------------------------------ history ------------------------------ */

  function pushHistory(previous: Project, coalesceKey?: string): void {
    const now = performance.now()
    if (coalesceKey && lastPushRef.current.key === coalesceKey && now - lastPushRef.current.at < COALESCE_MS) {
      lastPushRef.current.at = now
      return
    }
    lastPushRef.current = { key: coalesceKey ?? '', at: coalesceKey ? now : 0 }
    setHistory((current) => ({ past: [...current.past.slice(-(HISTORY_LIMIT - 1)), previous], future: [] }))
  }

  function updateProject(recipe: (previous: Project) => Project, coalesceKey?: string): void {
    pausePlayback()
    const previous = projectRef.current
    const next = recipe(previous)
    if (next === previous) return
    pushHistory(previous, coalesceKey)
    setProject(next)
  }

  function undo(): void {
    const current = historyRef.current
    if (current.past.length === 0) return
    pausePlayback()
    const previous = current.past[current.past.length - 1]
    lastPushRef.current = { key: '', at: 0 }
    setHistory({ past: current.past.slice(0, -1), future: [projectRef.current, ...current.future].slice(0, HISTORY_LIMIT) })
    setProject(previous)
  }

  function redo(): void {
    const current = historyRef.current
    if (current.future.length === 0) return
    pausePlayback()
    const next = current.future[0]
    lastPushRef.current = { key: '', at: 0 }
    setHistory({ past: [...current.past.slice(-(HISTORY_LIMIT - 1)), projectRef.current], future: current.future.slice(1) })
    setProject(next)
  }

  /* ------------------------------ playback ------------------------------ */

  function pausePlayback(): void {
    stopPreviewAudio()
    startingRef.current = false
    setStarting(false)
    if (playingRef.current) {
      playingRef.current = false
      setPlaying(false)
    }
  }

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const tick = () => {
      const totalNow = totalDuration(projectRef.current)
      const elapsed = Math.max(0, (performance.now() - playAnchorRef.current.wall) / 1000)
      const next = playAnchorRef.current.t0 + elapsed
      if (next >= totalNow) {
        timeRef.current = totalNow
        setTime(totalNow)
        playingRef.current = false
        setPlaying(false)
        stopPreviewAudio()
        return
      }
      timeRef.current = next
      setTime(next)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  async function togglePlay(): Promise<void> {
    if (playingRef.current) {
      pausePlayback()
      return
    }
    if (startingRef.current) return

    const totalNow = totalDuration(projectRef.current)
    let from = timeRef.current
    if (from >= totalNow - 0.04) {
      from = 0
      timeRef.current = 0
      setTime(0)
    }

    startingRef.current = true
    setStarting(true)
    let outcome: PreviewAudioOutcome = { ok: true, delayMs: 0 }
    try {
      outcome = await playPreviewAudio(projectRef.current, from)
    } catch {
      outcome = { ok: false, reason: 'error' }
    }
    if (!startingRef.current) return
    startingRef.current = false
    setStarting(false)
    if (outcome.reason === 'cancelled') return
    if (outcome.ok) {
      setAudioBlocked(false)
      playAnchorRef.current = { wall: performance.now() + (outcome.delayMs ?? 0), t0: from }
    } else {
      // The picture still plays, but the browser kept sound off. Say so clearly.
      setAudioBlocked(true)
      playAnchorRef.current = { wall: performance.now(), t0: from }
      pushToast(
        outcome.reason === 'blocked'
          ? 'The browser blocked sound. Press Enable audio or open the studio in its own tab.'
          : `Sound could not start: ${outcome.message ?? 'unknown audio error'}.`,
        'error',
      )
    }
    playingRef.current = true
    setPlaying(true)
  }

  /** Tries to switch sound on after the browser blocked it, and rejoins the picture if it is playing. */
  async function enableAudio(): Promise<void> {
    const ok = await unlockPreviewAudio()
    if (!ok) {
      setAudioBlocked(true)
      pushToast('This view still blocks sound. Open the studio in a new tab to hear it.', 'error')
      return
    }
    setAudioBlocked(false)
    if (playingRef.current) {
      const from = timeRef.current
      const outcome = await playPreviewAudio(projectRef.current, from)
      if (outcome.ok) {
        playAnchorRef.current = { wall: performance.now() + (outcome.delayMs ?? 0), t0: from }
        pushToast('Sound is on.', 'success')
        return
      }
    }
    pushToast('Sound is on. Press Preview to watch and hear the story.', 'success')
  }

  function openInNewTab(): void {
    window.open(window.location.href, '_blank', 'noopener,noreferrer')
  }

  /** Mixer changes take effect at once, even while the preview is playing (stems share gain nodes). */
  function changeMixer(patch: Partial<MixerState>, coalesceKey?: string): void {
    const previous = projectRef.current
    const next: Project = { ...previous, mixer: { ...previous.mixer, ...patch } }
    pushHistory(previous, coalesceKey)
    setProject(next)
    applyPreviewMix(next.mixer)
  }

  async function previewFromStart(): Promise<void> {
    pausePlayback()
    timeRef.current = 0
    setTime(0)
    await togglePlay()
  }

  function seek(nextTime: number): void {
    pausePlayback()
    const totalNow = totalDuration(projectRef.current)
    const next = clamp(nextTime, 0, totalNow)
    timeRef.current = next
    setTime(next)
  }

  /* ------------------------------ project helpers ------------------------------ */

  useEffect(() => {
    const totalNow = totalDuration(project)
    if (timeRef.current > totalNow) {
      timeRef.current = totalNow
      setTime(totalNow)
    }
  }, [project])

  useEffect(() => {
    if (!project.characters.some((character) => character.id === castId)) {
      setCastId(project.characters[0]?.id ?? '')
    }
  }, [project.characters, castId])

  // Clear a selection whose clip, character, or scene no longer exists.
  useEffect(() => {
    if (!selection) return
    let exists = true
    if (selection.type === 'scene') exists = project.scenes.some((scene) => scene.id === selection.id)
    else if (selection.type === 'character') exists = project.characters.some((character) => character.id === selection.id)
    else if (selection.type === 'narrator') exists = true
    else if (selection.type === 'actor') exists = project.actors.some((clip) => clip.id === selection.id)
    else if (selection.type === 'text') exists = project.texts.some((clip) => clip.id === selection.id)
    else if (selection.type === 'camera') exists = project.cameras.some((clip) => clip.id === selection.id)
    else if (selection.type === 'music') exists = project.music.some((clip) => clip.id === selection.id)
    else if (selection.type === 'sfx') exists = project.sfx.some((clip) => clip.id === selection.id)
    else exists = project.props.some((clip) => clip.id === selection.id)
    if (!exists) setSelection(null)
  }, [project, selection])

  function select(next: Selection): void {
    setSelection(next)
    if (!next) return
    if (next.type === 'actor') {
      const clip = projectRef.current.actors.find((item) => item.id === next.id)
      if (clip) setCastId(clip.characterId)
    } else if (next.type === 'character') {
      setCastId(next.id)
    } else if (next.type === 'text') {
      const clip = projectRef.current.texts.find((item) => item.id === next.id)
      if (clip?.kind === 'dialogue' && clip.characterId) setCastId(clip.characterId)
    }
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      setLeftOpen(false)
      setRightOpen(true)
    }
  }

  function updateClip(type: ClipType, id: string, patch: Record<string, unknown>): void {
    updateProject((previous) => updateClipInProject(previous, type, id, patch), `clip:${type}:${id}:${Object.keys(patch).sort().join(',')}`)
  }

  function timingClip(type: ClipType, id: string, start: number, duration: number): void {
    updateClip(type, id, { start, duration })
  }

  function deleteClip(type: ClipType, id: string): void {
    if (type === 'text') {
      const clip = projectRef.current.texts.find((item) => item.id === id)
      if (clip?.voice) {
        void deleteVoiceAudio(clip.voice.assetId)
        forgetDecodedVoice(clip.voice.assetId)
      }
    }
    updateProject((previous) => removeClipFromProject(previous, type, id))
    const current = selectionRef.current
    if (current && current.type === type && current.id === id) setSelection(null)
    pushToast('Clip deleted.', 'info')
  }

  function duplicateClip(type: ClipType, id: string): void {
    const newId = uid(type)
    updateProject((previous) => duplicateClipInProject(previous, type, id, newId))
    select({ type, id: newId })
  }

  /* ------------------------------ scenes ------------------------------ */

  function addScene(): void {
    const previous = projectRef.current
    const scene = createScene(previous.scenes.length)
    const start = totalDuration(previous)
    updateProject((current) => ({ ...current, scenes: [...current.scenes, scene] }))
    timeRef.current = start + 0.0001
    setTime(start + 0.0001)
    setSelection({ type: 'scene', id: scene.id })
    pushToast(`${scene.name} added at ${formatTime(start)}.`, 'success')
  }

  function changeScene(sceneId: string, patch: Partial<Scene>): void {
    updateProject((previous) => updateSceneInProject(previous, sceneId, patch), `scene:${sceneId}:${Object.keys(patch).sort().join(',')}`)
  }

  function setSceneBackground(sceneId: string, background: BackgroundId): void {
    const scene = projectRef.current.scenes.find((item) => item.id === sceneId)
    changeScene(sceneId, { background })
    pushToast(`${scene?.name ?? 'Scene'} background set to ${background.replace('-', ' ')}.`, 'success')
  }

  function deleteScene(sceneId: string): void {
    const previous = projectRef.current
    if (previous.scenes.length <= 1) {
      pushToast('A project needs at least one scene.', 'error')
      return
    }
    const index = previous.scenes.findIndex((scene) => scene.id === sceneId)
    if (index < 0) return
    for (const clip of previous.texts.filter((item) => item.sceneId === sceneId && item.voice)) {
      void deleteVoiceAudio(clip.voice!.assetId)
      forgetDecodedVoice(clip.voice!.assetId)
    }
    const start = sceneStarts(previous)[index]
    const next = removeSceneFromProject(previous, sceneId)
    const nextTotal = totalDuration(next)
    updateProject(() => next)
    setSelection(null)
    const target = Math.min(start, nextTotal)
    timeRef.current = target
    setTime(target)
    pushToast('Scene and its clips were deleted.', 'info')
  }

  function moveScene(sceneId: string, direction: -1 | 1): void {
    const previous = projectRef.current
    const moved = moveSceneInProject(previous, sceneId, direction)
    if (moved === previous) return
    const newIndex = moved.scenes.findIndex((scene) => scene.id === sceneId)
    const start = sceneStarts(moved)[newIndex]
    updateProject(() => moved)
    timeRef.current = start + 0.0001
    setTime(start + 0.0001)
    setSelection({ type: 'scene', id: sceneId })
  }

  /* ------------------------------ cast ------------------------------ */

  function changeCharacter(characterId: string, patch: Partial<Character>): void {
    updateProject((previous) => updateCharacterInProject(previous, characterId, patch), `char:${characterId}:${Object.keys(patch).sort().join(',')}`)
  }

  function changeCharacterVoice(characterId: string, patch: Partial<VoiceSettings>): void {
    updateProject((previous) => updateCharacterVoice(previous, characterId, patch), `charvoice:${characterId}:${Object.keys(patch).sort().join(',')}`)
  }

  function changeNarratorVoice(patch: Partial<VoiceSettings>): void {
    updateProject((previous) => updateNarratorVoice(previous, patch), `narrator:${Object.keys(patch).sort().join(',')}`)
  }

  function changeDucking(value: number): void {
    updateProject((previous) => ({ ...previous, ducking: value }), 'ducking')
  }

  function addCharacter(): void {
    const previous = projectRef.current
    const existingNames = new Set(previous.characters.map((character) => character.name))
    let name = 'New hero'
    let counter = 2
    while (existingNames.has(name)) {
      name = `New hero ${counter}`
      counter += 1
    }
    const character = createCharacter(name)
    updateProject((current) => ({ ...current, characters: [...current.characters, character] }))
    setCastId(character.id)
    setSelection({ type: 'character', id: character.id })
    pushToast('New character added. Style it and pick a voice in Properties.', 'success')
  }

  function deleteCharacter(characterId: string): void {
    const previous = projectRef.current
    if (previous.characters.length <= 1) {
      pushToast('A project needs at least one character.', 'error')
      return
    }
    const character = previous.characters.find((item) => item.id === characterId)
    const next = removeCharacterFromProject(previous, characterId)
    updateProject(() => next)
    const current = selectionRef.current
    if ((current?.type === 'actor' || current?.type === 'character') && (current.type === 'character' ? current.id === characterId : !next.actors.some((clip) => clip.id === current.id))) {
      setSelection(null)
    }
    if (castIdRef.current === characterId) setCastId(next.characters[0]?.id ?? '')
    pushToast(`${character?.name.trim() || 'Character'} and their actor clips were removed.`, 'info')
  }

  function addActor(characterId = castIdRef.current): void {
    const previous = projectRef.current
    const character = previous.characters.find((item) => item.id === characterId) ?? previous.characters[0]
    if (!character) {
      pushToast('Add a character in the Library first.', 'error')
      return
    }
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const count = previous.actors.filter((clip) => clip.sceneId === scene.id).length
    const startLeft = count % 2 === 0
    const x = startLeft ? 0.3 : 0.68
    const x2 = startLeft ? 0.66 : 0.34
    const clip = createActorClip(scene.id, character.id, location.local, scene, {
      action: 'walk',
      x,
      x2,
      facing: startLeft ? 1 : -1,
      size: 1.05,
      duration: Math.min(2, scene.duration),
    })
    updateProject((current) => ({ ...current, actors: [...current.actors, clip] }))
    setCastId(character.id)
    setSelection({ type: 'actor', id: clip.id })
    pushToast(`${character.name.trim() || 'Character'} added to ${scene.name}.`, 'success')
  }

  /* ------------------------------ text, camera, sound, props ------------------------------ */

  function addText(kind: TextKind): void {
    const previous = projectRef.current
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const speaker = previous.characters.find((character) => character.id === castIdRef.current)?.id ?? previous.characters[0]?.id ?? null
    const clip = createTextClip(scene.id, kind, location.local, scene, speaker)
    updateProject((current) => ({ ...current, texts: [...current.texts, clip] }))
    setSelection({ type: 'text', id: clip.id })
  }

  function addCamera(): void {
    const previous = projectRef.current
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const clip = createCameraClip(scene.id, location.local, scene, 'zoom-in')
    updateProject((current) => ({ ...current, cameras: [...current.cameras, clip] }))
    setSelection({ type: 'camera', id: clip.id })
  }

  function addSfx(kind: string): void {
    if (!(kind in SFX_MAP)) return
    const previous = projectRef.current
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const clip = createSfxClip(scene.id, kind as SfxId, location.local, scene)
    updateProject((current) => ({ ...current, sfx: [...current.sfx, clip] }))
    setSelection({ type: 'sfx', id: clip.id })
  }

  function addMusic(trackId: string): void {
    const previous = projectRef.current
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const clip = createMusicClip(scene.id, trackId, scene)
    updateProject((current) => ({
      ...current,
      music: [...current.music.filter((item) => item.sceneId !== scene.id), clip],
    }))
    setSelection({ type: 'music', id: clip.id })
    pushToast(`Music set for ${scene.name}.`, 'success')
  }

  function addProp(kind: PropId): void {
    const previous = projectRef.current
    const location = locateScene(previous, timeRef.current)
    const scene = location.scene
    const clip = createPropClip(scene.id, kind, location.local, scene)
    updateProject((current) => ({ ...current, props: [...current.props, clip] }))
    setSelection({ type: 'prop', id: clip.id })
    pushToast(`${PROP_MAP[kind].name} added to ${scene.name}. Drag its clip on the timeline to set when it shows.`, 'success')
  }

  async function addAsset(file: File): Promise<void> {
    if (file.size > MAX_AUDIO_BYTES) {
      pushToast('Audio files must be 2.5 MB or smaller so the project can save in this browser.', 'error')
      return
    }
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name)) {
      pushToast('Choose an audio file: MP3, WAV, M4A, or OGG.', 'error')
      return
    }
    try {
      const loaded = await readAudioFile(file)
      const asset: MusicAsset = {
        id: uid('audio'),
        name: loaded.name,
        dataUrl: loaded.dataUrl,
        duration: loaded.duration,
      }
      updateProject((previous) => ({ ...previous, assets: [...previous.assets, asset] }))
      pushToast(`Added "${asset.name}". Click it in the Audio library to set it as scene music.`, 'success')
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'That audio file could not be read.', 'error')
    }
  }

  function removeAsset(assetId: string): void {
    const previous = projectRef.current
    const next: Project = {
      ...previous,
      assets: previous.assets.filter((asset) => asset.id !== assetId),
      music: previous.music.filter((clip) => clip.trackId !== `file:${assetId}`),
    }
    const current = selectionRef.current
    if (current?.type === 'music' && !next.music.some((clip) => clip.id === current.id)) setSelection(null)
    updateProject(() => next)
    forgetDecodedAsset(assetId)
    pushToast('Uploaded track removed.', 'info')
  }

  /* ------------------------------ voices ------------------------------ */

  async function runVoiceGeneration(
    textId: string,
    options: { announce?: boolean; batch?: boolean; startAt?: number } = {},
  ): Promise<VoiceGenResult> {
    const failed: VoiceGenResult = { ok: false, duration: 0, start: 0, end: 0, extended: 0, clamped: false }
    const projectNow = projectRef.current
    const clip = projectNow.texts.find((item) => item.id === textId)
    if (!clip || clip.kind === 'title') return failed
    const text = clip.text.trim()
    if (!text) {
      if (options.announce !== false) pushToast('Type the line first, then generate the voice.', 'error')
      return failed
    }
    const owner = voiceOwnerFor(projectNow, clip)
    const plannedStart = options.startAt ?? clip.start
    const short = text.length > 30 ? `${text.slice(0, 28)}…` : text
    setVoiceJob({ id: textId, label: `Generating voice — ${owner.name}: “${short}”`, batch: !!options.batch })
    try {
      const result = await synthesizeSpeech(text, owner.settings, (progress) => {
        setVoiceJob((previousJob) =>
          previousJob
            ? {
                ...previousJob,
                label:
                  progress.total > 1
                    ? `Generating voice — ${owner.name}, sentence ${progress.part} of ${progress.total}…`
                    : `Generating voice — ${owner.name}: “${short}”`,
              }
            : previousJob,
        )
      })
      const assetId = uid('voice')
      const stored = await putVoiceAudio(assetId, result.dataUrl, result.duration)
      forgetDecodedVoice(assetId)
      const latest = projectRef.current
      const latestClip = latest.texts.find((item) => item.id === textId)
      if (!latestClip) {
        void deleteVoiceAudio(assetId)
        return failed
      }
      const latestOwner = voiceOwnerFor(latest, latestClip)
      const scene = latest.scenes.find((item) => item.id === latestClip.sceneId)
      if (!scene) {
        void deleteVoiceAudio(assetId)
        return failed
      }
      const audioDuration = Math.max(0.3, result.duration)
      const start = clamp(snapTime(plannedStart), 0, Math.max(0, MAX_SCENE_DURATION - 0.3))
      const fitted = fitSceneForVoice(latest, scene.id, start + audioDuration)
      const duration = Math.min(audioDuration, Math.max(0.3, MAX_SCENE_DURATION - start))
      // Batch voicing starts the next line at or after `end`, rounded up to a frame.
      const end = Math.ceil((start + duration) * FPS - 1e-6) / FPS
      const clamped = duration < audioDuration - 0.02
      const oldAsset = latestClip.voice?.assetId
      const next: Project = {
        ...fitted.project,
        texts: fitted.project.texts.map((item) =>
          item.id !== textId
            ? item
            : {
                ...item,
                start,
                duration,
                voice: {
                  assetId,
                  source: 'tts' as const,
                  voiceId: result.voiceId,
                  speed: latestOwner.settings.speed,
                  pitch: latestOwner.settings.pitch,
                  pauseMs: latestOwner.settings.pauseMs,
                  volume: latestOwner.settings.volume,
                  offset: 0,
                  audioDuration: result.duration,
                },
              },
        ),
      }
      updateProject(() => next)
      if (oldAsset && oldAsset !== assetId) {
        void deleteVoiceAudio(oldAsset)
        forgetDecodedVoice(oldAsset)
      }
      if (options.announce !== false) {
        const grew = fitted.extended > 0.05 ? ` The scene grew by ${fitted.extended.toFixed(1)} s so the whole line fits.` : ''
        const cut = clamped ? ' The line is longer than the 60 s scene limit, so its end is trimmed.' : ''
        pushToast(
          stored
            ? `Voice ready — ${duration.toFixed(1)} s. The subtitle now matches the speech.${grew}${cut}`
            : `Voice ready for this session. This browser could not store the audio for later.${grew}${cut}`,
          stored ? 'success' : 'info',
        )
      }
      return { ok: true, duration, start, end, extended: fitted.extended, clamped }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'The voice could not be generated.', 'error')
      return failed
    }
  }

  async function generateVoice(textId: string): Promise<void> {
    if (voiceBusyRef.current) {
      pushToast('A voice is still being generated. Wait for it to finish.', 'info')
      return
    }
    voiceBusyRef.current = true
    pausePlayback()
    try {
      await runVoiceGeneration(textId)
    } finally {
      voiceBusyRef.current = false
      setVoiceJob(null)
    }
  }

  async function generateAllVoices(): Promise<void> {
    if (voiceBusyRef.current) {
      pushToast('A voice is still being generated. Wait for it to finish.', 'info')
      return
    }
    const snapshot = projectRef.current
    const sceneOrder = snapshot.scenes.map((scene) => scene.id)
    const targets = snapshot.texts
      .filter((item) => item.kind !== 'title' && !item.voice && item.text.trim().length > 0)
      .sort((a, b) => sceneOrder.indexOf(a.sceneId) - sceneOrder.indexOf(b.sceneId) || a.start - b.start)
    if (targets.length === 0) {
      pushToast('Every line already has a voice.', 'info')
      return
    }
    voiceBusyRef.current = true
    pausePlayback()
    let done = 0
    let failed = 0
    let grown = 0
    // Lines in one scene are voiced one after another: each line starts after the
    // previous one ends, so batch voiceovers never talk over each other.
    const cursors = new Map<string, number>()
    try {
      for (let index = 0; index < targets.length; index += 1) {
        const target = targets[index]
        if (!projectRef.current.texts.some((item) => item.id === target.id)) continue
        setVoiceJob({ id: target.id, label: `Generating voices — ${index + 1} of ${targets.length}`, batch: true })
        const startAt = Math.max(target.start, cursors.get(target.sceneId) ?? 0)
        const result = await runVoiceGeneration(target.id, { announce: false, batch: true, startAt })
        if (result.ok) {
          done += 1
          cursors.set(target.sceneId, result.end)
          grown += result.extended
        } else {
          failed += 1
        }
      }
    } finally {
      voiceBusyRef.current = false
      setVoiceJob(null)
    }
    const grew = grown > 0.05 ? ` Scenes grew by ${grown.toFixed(1)} s in total to fit the lines.` : ''
    if (failed > 0) pushToast(`${done} voice${done === 1 ? '' : 's'} generated. ${failed} could not be generated.${grew}`, 'error')
    else pushToast(`${done} voice${done === 1 ? '' : 's'} generated and added to the Voiceover track.${grew}`, 'success')
  }

  async function playTextVoice(textId: string): Promise<void> {
    const clip = projectRef.current.texts.find((item) => item.id === textId)
    if (!clip?.voice) {
      pushToast('This line has no voice yet. Generate it first.', 'info')
      return
    }
    const dataUrl = await getVoiceAudio(clip.voice.assetId)
    if (!dataUrl) {
      pushToast('The audio for this line is not on this device. Generate it again.', 'error')
      return
    }
    pausePlayback()
    try {
      // Respect the mixer so a line preview sounds like it will in the film.
      const gains = mixerGains(projectRef.current.mixer)
      const volume = Math.min(1.2, clip.voice.volume * gains.voice * gains.master)
      await playVoiceDataUrl(dataUrl, volume)
    } catch {
      pushToast('This audio could not be played.', 'error')
    }
  }

  function removeVoice(textId: string): void {
    const clip = projectRef.current.texts.find((item) => item.id === textId)
    if (!clip?.voice) return
    const assetId = clip.voice.assetId
    updateProject((previous) => ({
      ...previous,
      texts: previous.texts.map((item) => {
        if (item.id !== textId) return item
        const next = { ...item }
        delete next.voice
        return next
      }),
    }))
    void deleteVoiceAudio(assetId)
    forgetDecodedVoice(assetId)
    pushToast('Voice removed. The text stays as a caption.', 'info')
  }

  async function uploadRecording(textId: string, file: File): Promise<void> {
    if (voiceBusyRef.current) {
      pushToast('A voice is still being generated. Wait for it to finish.', 'info')
      return
    }
    if (file.size > MAX_RECORDING_BYTES) {
      pushToast('Voice recordings must be 12 MB or smaller.', 'error')
      return
    }
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|aac|flac|webm)$/i.test(file.name)) {
      pushToast('Choose an audio file: MP3, WAV, M4A, OGG or WebM.', 'error')
      return
    }
    const clip = projectRef.current.texts.find((item) => item.id === textId)
    if (!clip) return
    try {
      const loaded = await readVoiceRecording(file)
      const assetId = uid('rec')
      const stored = await putVoiceAudio(assetId, loaded.dataUrl, loaded.duration)
      forgetDecodedVoice(assetId)
      const latest = projectRef.current
      const latestClip = latest.texts.find((item) => item.id === textId)
      if (!latestClip) {
        void deleteVoiceAudio(assetId)
        return
      }
      const scene = latest.scenes.find((item) => item.id === latestClip.sceneId)
      if (!scene) {
        void deleteVoiceAudio(assetId)
        return
      }
      const owner = voiceOwnerFor(latest, latestClip)
      const audioDuration = Math.max(0.3, loaded.duration)
      const start = clamp(snapTime(latestClip.start), 0, Math.max(0, MAX_SCENE_DURATION - 0.3))
      const fitted = fitSceneForVoice(latest, scene.id, start + audioDuration)
      const duration = Math.min(audioDuration, Math.max(0.3, MAX_SCENE_DURATION - start))
      const oldAsset = latestClip.voice?.assetId
      const next: Project = {
        ...fitted.project,
        texts: fitted.project.texts.map((item) =>
          item.id !== textId
            ? item
            : {
                ...item,
                start,
                duration,
                voice: {
                  assetId,
                  source: 'recording' as const,
                  voiceId: owner.settings.voiceId,
                  speed: 1,
                  pitch: 0,
                  pauseMs: 0,
                  volume: owner.settings.volume,
                  offset: 0,
                  audioDuration: loaded.duration,
                  label: loaded.name,
                },
              },
        ),
      }
      updateProject(() => next)
      if (oldAsset && oldAsset !== assetId) {
        void deleteVoiceAudio(oldAsset)
        forgetDecodedVoice(oldAsset)
      }
      const grew = fitted.extended > 0.05 ? ` The scene grew by ${fitted.extended.toFixed(1)} s so the whole line fits.` : ''
      pushToast(
        stored ? `Recording "${loaded.name}" added — ${duration.toFixed(1)} s.${grew}` : `Recording "${loaded.name}" ready for this session only.${grew}`,
        stored ? 'success' : 'info',
      )
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'That recording could not be read.', 'error')
    }
  }

  /* ------------------------------ reset ------------------------------ */

  function resetDemo(): void {
    pausePlayback()
    const previous = projectRef.current
    for (const clip of previous.texts) {
      // Demo voices come from the bundled files and stay in the local store.
      if (clip.voice && !clip.voice.assetId.startsWith(DEMO_VOICE_PREFIX)) {
        void deleteVoiceAudio(clip.voice.assetId)
        forgetDecodedVoice(clip.voice.assetId)
      }
    }
    const demo = createDemoProject()
    setHistory({ past: [], future: [] })
    lastPushRef.current = { key: '', at: 0 }
    setProject(demo)
    setSelection({ type: 'scene', id: demo.scenes[0].id })
    setCastId(demo.characters[0].id)
    timeRef.current = 0
    setTime(0)
    setConfirmReset(false)
    setAudioBlocked(false)
    pushToast('Demo story restored, with its voices, music and sound effects.', 'success')
    void ensureDemoVoiceAudio()
      .then(() => {
        invalidateProjectAudioCache()
        prefetchProjectAudio(projectRef.current)
      })
      .catch(() => undefined)
  }

  /* ------------------------------ keyboard shortcuts ------------------------------ */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (exportOpen || confirmReset) return
      const target = event.target as HTMLElement | null
      const editing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (editing) return

      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        event.preventDefault()
        redo()
        return
      }

      const onButton = !!target?.closest('button')
      const onSlider = !!target?.closest('[role="slider"]')

      if ((event.key === ' ' || event.code === 'Space') && !onButton) {
        event.preventDefault()
        void togglePlay()
        return
      }
      if (event.key === 'Home') {
        event.preventDefault()
        seek(0)
        return
      }
      if (event.key === 'End') {
        event.preventDefault()
        seek(totalDuration(projectRef.current))
        return
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (onSlider) return
        event.preventDefault()
        const delta = (event.key === 'ArrowLeft' ? -1 : 1) / FPS
        seek(timeRef.current + delta)
        return
      }
      if (event.key === 'Escape') {
        setLeftOpen(false)
        setRightOpen(false)
        return
      }
      const current = selectionRef.current
      if (!current || current.type === 'scene' || current.type === 'character' || current.type === 'narrator') return
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        deleteClip(current.type, current.id)
      } else if (mod && key === 'd') {
        event.preventDefault()
        duplicateClip(current.type, current.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const savedLabel = savedState === 'saved' ? 'All changes saved' : savedState === 'saving' ? 'Saving…' : 'Not saved — storage is full'
  const canUndo = history.past.length > 0
  const canRedo = history.future.length > 0
  const voiceBusyId = voiceJob && !voiceJob.batch ? voiceJob.id : null
  const voiceAllBusy = !!voiceJob?.batch
  const voiceJobLabel = voiceJob?.label ?? ''

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <div className="brand__name">
            <strong>Stickframe</strong>
            <span>Studio</span>
          </div>
        </div>

        <span className="topbar__divider" aria-hidden="true" />

        <label className="project-title">
          <span className="sr-only">Project title</span>
          <input
            type="text"
            value={project.title}
            maxLength={48}
            spellCheck={false}
            onChange={(event) => updateProject((previous) => ({ ...previous, title: event.target.value }), 'title')}
            onBlur={() => {
              if (!projectRef.current.title.trim()) updateProject((previous) => ({ ...previous, title: 'Untitled story' }))
            }}
            aria-label="Project title"
          />
        </label>

        <div className="topbar__spacer" />

        <div className="topbar__group topbar__toggles">
          <button type="button" className="btn btn--ghost" onClick={() => setLeftOpen((value) => !value)} title="Show or hide the Library" aria-label="Toggle library">
            <PanelLeft size={15} />
            <span>Library</span>
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setRightOpen((value) => !value)} title="Show or hide Properties" aria-label="Toggle properties">
            <SlidersHorizontal size={15} />
            <span>Properties</span>
          </button>
        </div>

        <div className="topbar__group" role="group" aria-label="History">
          <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Undo2 size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
            <Redo2 size={16} />
          </button>
        </div>

        <div className={`save-state save-state--${savedState}`} role="status" title="Projects save automatically in this browser">
          {savedState === 'saving' ? <Loader2 size={12} className="spin" /> : savedState === 'saved' ? <Check size={12} strokeWidth={3} /> : <AlertCircle size={12} />}
          <span>{savedLabel}</span>
        </div>

        <span className="topbar__divider" aria-hidden="true" />

        <button type="button" className="btn" onClick={() => void previewFromStart()} title="Play the story from the start">
          <Play size={14} />
          <span>Preview</span>
        </button>
        <button type="button" className="btn btn--accent" onClick={() => setExportOpen(true)} title="Export a 1080p MP4 video">
          <Download size={15} />
          <span>Export</span>
        </button>
        <button type="button" className="icon-btn topbar__reset" onClick={() => setConfirmReset(true)} title="Reset demo" aria-label="Reset demo project">
          <RotateCcw size={15} />
        </button>
      </header>

      <div className={`workspace ${leftOpen ? 'show-left' : ''} ${rightOpen ? 'show-right' : ''}`}>
        <Library
          project={project}
          time={time}
          selection={selection}
          voiceBusyId={voiceBusyId}
          voiceAllBusy={voiceAllBusy}
          voiceJobLabel={voiceJobLabel}
          onSelect={select}
          onSeek={seek}
          onCastId={setCastId}
          onCharacterAdd={addCharacter}
          onAddActor={(characterId) => addActor(characterId)}
          onSceneAdd={addScene}
          onSceneDelete={deleteScene}
          onSceneMove={moveScene}
          onSceneBackground={setSceneBackground}
          onAddProp={addProp}
          onClipDelete={deleteClip}
          onAddText={addText}
          onGenerateVoice={(textId) => void generateVoice(textId)}
          onPlayTextVoice={(textId) => void playTextVoice(textId)}
          onAddMusic={addMusic}
          onAddSfx={addSfx}
          onAddAsset={(file) => void addAsset(file)}
          onRemoveAsset={removeAsset}
          onGenerateAllVoices={() => void generateAllVoices()}
          onClose={() => setLeftOpen(false)}
        />

        <Stage
          project={project}
          time={time}
          playing={playing}
          starting={starting}
          audioBlocked={audioBlocked}
          masterMuted={project.mixer.muteMaster}
          onSeek={seek}
          onTogglePlay={() => void togglePlay()}
          onOpenMixer={() => setMixerOpen(true)}
          onEnableAudio={() => void enableAudio()}
          onOpenInNewTab={openInNewTab}
        />

        <Inspector
          project={project}
          time={time}
          selection={selection}
          castId={castId}
          voiceBusyId={voiceBusyId}
          voiceAllBusy={voiceAllBusy}
          voiceJobLabel={voiceJobLabel}
          onSelect={select}
          onSeek={seek}
          onCastId={setCastId}
          onClipChange={updateClip}
          onClipDelete={deleteClip}
          onClipDuplicate={duplicateClip}
          onSceneChange={changeScene}
          onSceneAdd={addScene}
          onSceneDelete={deleteScene}
          onSceneMove={moveScene}
          onAddCamera={addCamera}
          onCharacterChange={changeCharacter}
          onCharacterVoice={changeCharacterVoice}
          onCharacterAdd={addCharacter}
          onCharacterDelete={deleteCharacter}
          onAddActor={(characterId) => addActor(characterId)}
          onNarratorVoice={changeNarratorVoice}
          onDucking={changeDucking}
          onGenerateVoice={(textId) => void generateVoice(textId)}
          onPlayTextVoice={(textId) => void playTextVoice(textId)}
          onRemoveVoice={removeVoice}
          onUploadRecording={(textId, file) => void uploadRecording(textId, file)}
          onPause={pausePlayback}
          onClose={() => setRightOpen(false)}
        />

        {(leftOpen || rightOpen) && (
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close side panels"
            onClick={() => {
              setLeftOpen(false)
              setRightOpen(false)
            }}
          />
        )}
      </div>

      <Timeline
        project={project}
        time={time}
        playing={playing}
        selected={selection}
        onSeek={seek}
        onSelect={select}
        onTiming={timingClip}
        onSceneDuration={(sceneId, duration) => changeScene(sceneId, { duration })}
        onAddScene={addScene}
        onAddActor={() => addActor()}
        onAddText={addText}
        onAddCamera={addCamera}
        onAddSfx={() => addSfx('punch')}
      />

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
            {toast.tone === 'error' ? <AlertCircle size={15} /> : toast.tone === 'info' ? <Sparkles size={14} /> : <CheckCircle2 size={15} />}
            <span>{toast.message}</span>
            <button type="button" className="icon-btn toast__close" aria-label="Dismiss message" onClick={() => dismissToast(toast.id)}>
              <X size={12} />
            </button>
          </div>
        ))}
      </div>

      {mixerOpen && (
        <MixerPanel
          project={project}
          playing={playing}
          starting={starting}
          audioBlocked={audioBlocked}
          onMixer={changeMixer}
          onTogglePlay={() => void togglePlay()}
          onEnableAudio={() => void enableAudio()}
          onClose={() => setMixerOpen(false)}
        />
      )}

      {exportOpen && <ExportModal project={project} time={time} onClose={() => setExportOpen(false)} />}

      {confirmReset && (
        <div
          className="modal-backdrop"
          role="presentation"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) setConfirmReset(false)
          }}
        >
          <div className="modal modal--confirm" role="alertdialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-desc">
            <div className="modal__head">
              <div className="modal__title">
                <span className="icon-tile icon-tile--warn"><RotateCcw size={17} /></span>
                <div>
                  <h2 id="reset-title">Restore the demo story?</h2>
                  <p>This cannot be undone.</p>
                </div>
              </div>
            </div>
            <div className="modal__body">
              <p id="reset-desc" className="modal__text">
                This replaces “{project.title || 'Untitled story'}” with the sample film <strong>Skyline Showdown</strong>, including its voices, if you added any. Your current project on this device will be lost.
              </p>
            </div>
            <div className="modal__foot">
              <button type="button" className="btn" onClick={() => setConfirmReset(false)} autoFocus>
                Keep my project
              </button>
              <button type="button" className="btn btn--danger" onClick={resetDemo}>
                <RotateCcw size={14} />
                Restore demo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

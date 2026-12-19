import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  AudioLines,
  Boxes,
  Camera,
  Captions,
  Clapperboard,
  MessageSquareText,
  Mic,
  Music,
  Plus,
  Type,
  User,
  UserPlus,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { ACTION_MAP, BACKGROUND_MAP, CAMERA_MAP, FPS, MUSIC_MAP, PROP_MAP, TEXT_KINDS } from '../constants'
import { formatRuler, formatSeconds } from '../format'
import { clamp, locateScene, sceneStarts, snapTime, totalDuration } from '../project'
import type { ClipType, Project, Selection, TextClip, TextKind } from '../types'
import { getVoiceWaveform } from '../waveform'

const LABEL_W = 148
const MIN_PPS = 24
const MAX_PPS = 220

const COLORS: Record<string, string> = {
  camera: '#4f8ff7',
  dialogue: '#f0a93b',
  narration: '#93a1b8',
  title: '#b08cff',
  voice: '#7c6cff',
  music: '#2fbf8f',
  sfx: '#ef5d77',
  prop: '#e0894a',
}

interface TimelineProps {
  project: Project
  time: number
  playing: boolean
  selected: Selection
  onSeek: (time: number) => void
  onSelect: (selection: Selection) => void
  onTiming: (type: ClipType, id: string, start: number, duration: number) => void
  onSceneDuration: (sceneId: string, duration: number) => void
  onAddScene: () => void
  onAddActor: () => void
  onAddText: (kind: TextKind) => void
  onAddCamera: () => void
  onAddSfx: () => void
}

interface ClipDrag {
  kind: 'clip'
  type: ClipType
  id: string
  mode: 'move' | 'resize-left' | 'resize-right'
  startX: number
  origStart: number
  origDuration: number
  minDuration: number
  lastStart: number
  lastDuration: number
}

interface SceneDrag {
  kind: 'scene'
  id: string
  mode: 'resize-right'
  startX: number
  origStart: number
  origDuration: number
  minDuration: number
  lastStart: number
  lastDuration: number
}

type DragState = ClipDrag | SceneDrag

type ClipLike = { id: string; start: number; duration: number }

const ACTIONS_MIN: Record<string, number> = Object.fromEntries(Object.values(ACTION_MAP).map((action) => [action.id, action.minDuration]))

function minDurationFor(type: ClipType, action?: string): number {
  if (type === 'actor') return ACTIONS_MIN[action ?? 'idle'] ?? 0.3
  if (type === 'camera') return 0.2
  if (type === 'music') return 0.3
  if (type === 'sfx') return 0.2
  if (type === 'prop') return 0.3
  return 0.3
}

interface ClipBlockProps {
  type: ClipType
  clip: ClipLike
  globalStart: number
  pps: number
  color: string
  icon: ReactNode
  label: string
  selected: boolean
  minDuration: number
  resizable?: boolean
  variant?: 'voice'
  audioShare?: number
  /** Real waveform peaks for voice clips, loaded from the stored audio. */
  waveform?: number[] | null
  onSelect: (selection: Selection) => void
  onSeek: (time: number) => void
  onBeginDrag: (
    event: ReactPointerEvent<HTMLElement>,
    type: ClipType,
    clip: ClipLike,
    mode: ClipDrag['mode'],
    minDuration: number,
  ) => void
  onDragMove: (event: ReactPointerEvent<HTMLElement>) => void
  onDragEnd: (event: ReactPointerEvent<HTMLElement>) => void
}

function ClipBlock(props: ClipBlockProps) {
  const { type, clip, globalStart, pps, color, icon, label, selected, resizable = true, minDuration, variant } = props
  const width = Math.max(14, clip.duration * pps)
  return (
    <button
      type="button"
      className={`tl-clip tl-clip--${type} ${variant ? `tl-clip--${variant}` : ''} ${selected ? 'is-selected' : ''}`}
      style={{ left: globalStart * pps + 1, width: Math.max(12, width - 2), ['--clip-color' as string]: color }}
      title={`${label} · ${formatSeconds(clip.duration)} · drag to move${resizable ? ', drag the edges to trim' : ''} · double-click to jump`}
      aria-label={`${label} clip, ${formatSeconds(clip.duration)}`}
      aria-pressed={selected}
      onPointerDown={(event) => props.onBeginDrag(event, type, clip, 'move', minDuration)}
      onPointerMove={props.onDragMove}
      onPointerUp={props.onDragEnd}
      onPointerCancel={props.onDragEnd}
      onDoubleClick={(event) => {
        event.stopPropagation()
        props.onSeek(clamp(globalStart + 0.001, 0, Number.POSITIVE_INFINITY))
      }}
    >
      {resizable && (
        <span
          className="tl-clip__handle tl-clip__handle--left"
          aria-hidden="true"
          onPointerDown={(event) => props.onBeginDrag(event, type, clip, 'resize-left', minDuration)}
          onPointerMove={props.onDragMove}
          onPointerUp={props.onDragEnd}
          onPointerCancel={props.onDragEnd}
        />
      )}
      {variant === 'voice' && (
        <span className="tl-clip__wave" style={{ width: `${Math.round(clamp(props.audioShare ?? 1, 0, 1) * 100)}%` }} aria-hidden="true">
          {props.waveform && props.waveform.length > 0 && (
            <svg viewBox={`0 0 ${props.waveform.length * 3} 20`} preserveAspectRatio="none" focusable="false">
              {props.waveform.map((peak, index) => {
                const height = Math.max(1.5, peak * 18)
                return <rect key={index} x={index * 3 + 0.4} y={(20 - height) / 2} width={2.2} height={height} rx={0.8} />
              })}
            </svg>
          )}
        </span>
      )}
      <span className="tl-clip__icon">{icon}</span>
      <span className="tl-clip__label">{label}</span>
      {resizable && (
        <span
          className="tl-clip__handle tl-clip__handle--right"
          aria-hidden="true"
          onPointerDown={(event) => props.onBeginDrag(event, type, clip, 'resize-right', minDuration)}
          onPointerMove={props.onDragMove}
          onPointerUp={props.onDragEnd}
          onPointerCancel={props.onDragEnd}
        />
      )}
    </button>
  )
}

function speakerLabel(project: Project, clip: TextClip): string {
  if (clip.kind === 'dialogue') {
    const speaker = project.characters.find((character) => character.id === clip.characterId) ?? project.characters[0]
    return speaker?.name.trim() || 'Voice'
  }
  return 'Narrator'
}

/** Voiceover clip with the real waveform of its stored audio. */
function VoiceClipBlock({ clip, audioShare, ...props }: Omit<ClipBlockProps, 'clip' | 'variant' | 'audioShare' | 'waveform'> & { clip: TextClip; audioShare: number }) {
  const assetId = clip.voice?.assetId
  const [waveform, setWaveform] = useState<number[] | null>(null)
  useEffect(() => {
    let alive = true
    setWaveform(null)
    if (!assetId) return
    void getVoiceWaveform(assetId, 40)
      .then((peaks) => {
        if (alive) setWaveform(peaks)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [assetId, clip.id])
  return <ClipBlock {...props} clip={clip} audioShare={audioShare} variant="voice" waveform={waveform} />
}

export function Timeline({
  project,
  time,
  playing,
  selected,
  onSeek,
  onSelect,
  onTiming,
  onSceneDuration,
  onAddScene,
  onAddActor,
  onAddText,
  onAddCamera,
  onAddSfx,
}: TimelineProps) {
  const [pps, setPps] = useState(66)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const rulerRef = useRef<HTMLDivElement | null>(null)
  const scrubRef = useRef(false)
  const dragRef = useRef<DragState | null>(null)
  // Keep fresh project data available to pointer handlers without re-binding capture.
  const gestureRef = useRef({ pps, onTiming, onSceneDuration })
  gestureRef.current = { pps, onTiming, onSceneDuration }

  const starts = sceneStarts(project)
  const total = totalDuration(project)
  const contentW = Math.max(720, Math.ceil(total * pps) + 160)
  const activeScene = locateScene(project, time).scene
  const lanes = project.characters.filter((character) => project.actors.some((clip) => clip.characterId === character.id))
  const dialogueClips = project.texts.filter((clip) => clip.kind === 'dialogue')
  const captionClips = project.texts.filter((clip) => clip.kind === 'narration' || clip.kind === 'title')
  const voiceClips = project.texts.filter((clip) => clip.voice && clip.kind !== 'title').sort((a, b) => a.start - b.start)
  // Prop clips often span a whole scene, so overlapping props are stacked on separate lanes.
  const propLanes: typeof project.props[] = []
  const propLaneEnds: number[] = []
  for (const clip of [...project.props].sort(
    (a, b) => (starts[project.scenes.findIndex((scene) => scene.id === a.sceneId)] ?? 0) + a.start - ((starts[project.scenes.findIndex((scene) => scene.id === b.sceneId)] ?? 0) + b.start),
  )) {
    const startIndex = project.scenes.findIndex((scene) => scene.id === clip.sceneId)
    const globalStart = (starts[startIndex] ?? 0) + clip.start
    let lane = propLaneEnds.findIndex((end) => end <= globalStart + 0.001)
    if (lane === -1) {
      lane = propLaneEnds.length
      propLaneEnds.push(0)
      propLanes.push([])
    }
    propLaneEnds[lane] = globalStart + clip.duration
    propLanes[lane].push(clip)
  }

  useEffect(() => {
    if (!playing) return
    const scroller = scrollRef.current
    if (!scroller) return
    const playheadX = time * pps
    const visibleStart = scroller.scrollLeft
    const visibleEnd = scroller.scrollLeft + scroller.clientWidth - LABEL_W - 90
    if (playheadX > visibleEnd) scroller.scrollLeft = Math.max(0, playheadX - (scroller.clientWidth - LABEL_W) + 200)
    else if (playheadX < visibleStart) scroller.scrollLeft = Math.max(0, playheadX - 40)
  }, [time, playing, pps])

  /* ------------------------------ ruler scrubbing ------------------------------ */

  function seekFromRuler(clientX: number): void {
    const element = rulerRef.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    onSeek(clamp((clientX - rect.left) / pps, 0, total))
  }

  function onRulerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    event.preventDefault()
    scrubRef.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    onSelect(null)
    seekFromRuler(event.clientX)
  }

  function onRulerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (scrubRef.current) seekFromRuler(event.clientX)
  }

  function onRulerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    scrubRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Capture may already be released.
    }
  }

  function seekLane(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.target !== event.currentTarget) return
    const rect = event.currentTarget.getBoundingClientRect()
    onSelect(null)
    onSeek(clamp((event.clientX - rect.left) / pps, 0, total))
  }

  /* ------------------------------ clip dragging ------------------------------ */

  function beginDrag(
    event: ReactPointerEvent<HTMLElement>,
    type: ClipType,
    clip: ClipLike,
    mode: ClipDrag['mode'],
    minDuration: number,
  ): void {
    event.stopPropagation()
    event.preventDefault()
    onSelect({ type, id: clip.id })
    dragRef.current = {
      kind: 'clip',
      type,
      id: clip.id,
      mode,
      startX: event.clientX,
      origStart: clip.start,
      origDuration: clip.duration,
      minDuration,
      lastStart: clip.start,
      lastDuration: clip.duration,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Nested handle spans may not support capture; moves still bubble to the clip.
    }
  }

  function beginSceneDrag(event: ReactPointerEvent<HTMLElement>, sceneId: string, start: number, duration: number): void {
    event.stopPropagation()
    event.preventDefault()
    dragRef.current = {
      kind: 'scene',
      id: sceneId,
      mode: 'resize-right',
      startX: event.clientX,
      origStart: start,
      origDuration: duration,
      minDuration: 1,
      lastStart: start,
      lastDuration: duration,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Ignore capture failures.
    }
  }

  function dragMove(event: ReactPointerEvent<HTMLElement>): void {
    const drag = dragRef.current
    if (!drag) return
    event.stopPropagation()
    const { pps: currentPps, onTiming: applyTiming, onSceneDuration: applySceneDuration } = gestureRef.current
    const delta = (event.clientX - drag.startX) / currentPps

    if (drag.kind === 'scene') {
      const duration = clamp(snapTime(Math.max(1, drag.origDuration + delta)), 1, 60)
      if (duration === drag.lastDuration) return
      drag.lastDuration = duration
      applySceneDuration(drag.id, duration)
      return
    }

    const sceneId = [...project.actors, ...project.texts, ...project.cameras, ...project.music, ...project.sfx, ...project.props].find((clip) => clip.id === drag.id)?.sceneId
    const scene = project.scenes.find((item) => item.id === sceneId)
    const sceneDuration = scene?.duration ?? total
    let start = drag.origStart
    let duration = drag.origDuration

    if (drag.mode === 'move') {
      start = clamp(drag.origStart + delta, 0, Math.max(0, sceneDuration - drag.origDuration))
      start = snapTime(start)
      start = clamp(start, 0, Math.max(0, sceneDuration - drag.origDuration))
      if (start === drag.lastStart) return
      drag.lastStart = start
      applyTiming(drag.type, drag.id, start, drag.origDuration)
      return
    }

    if (drag.mode === 'resize-right') {
      duration = clamp(drag.origDuration + delta, drag.minDuration, sceneDuration - drag.origStart)
      duration = Math.max(drag.minDuration, snapTime(duration))
      duration = clamp(duration, drag.minDuration, sceneDuration - drag.origStart)
      if (duration === drag.lastDuration) return
      drag.lastDuration = duration
      applyTiming(drag.type, drag.id, drag.origStart, duration)
      return
    }

    const end = drag.origStart + drag.origDuration
    start = clamp(drag.origStart + delta, 0, end - drag.minDuration)
    start = snapTime(start)
    start = clamp(start, 0, end - drag.minDuration)
    duration = Math.max(drag.minDuration, end - start)
    if (start === drag.lastStart && duration === drag.lastDuration) return
    drag.lastStart = start
    drag.lastDuration = duration
    applyTiming(drag.type, drag.id, start, duration)
  }

  function dragEnd(event: ReactPointerEvent<HTMLElement>): void {
    if (!dragRef.current) return
    event.stopPropagation()
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Ignore released captures.
    }
  }

  /* ------------------------------ helper for scene time ------------------------------ */

  function globalTime(sceneId: string, local: number): number {
    const index = project.scenes.findIndex((scene) => scene.id === sceneId)
    return (starts[index] ?? 0) + local
  }

  function fitZoom(): void {
    const scroller = scrollRef.current
    if (!scroller) return
    const available = scroller.clientWidth - LABEL_W - 28
    if (available > 100 && total > 0) setPps(clamp(available / total, MIN_PPS, MAX_PPS))
  }

  /* ------------------------------ ruler ticks ------------------------------ */

  const tickSteps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60]
  const step = tickSteps.find((candidate) => candidate * pps >= 58) ?? 60
  const ticks: number[] = []
  for (let tick = 0; tick <= total + step * 0.5; tick += step) ticks.push(Math.round(tick * 1000) / 1000)
  const minorTicks: number[] = []
  for (let tick = step / 2; tick < total + step * 0.25; tick += step) minorTicks.push(Math.round(tick * 1000) / 1000)

  const selectedId = selected && selected.type !== 'scene' && selected.type !== 'character' && selected.type !== 'narrator' ? selected.id : null
  const commonClipProps = {
    pps,
    onSelect,
    onSeek: (next: number) => onSeek(clamp(next, 0, total)),
    onBeginDrag: beginDrag,
    onDragMove: dragMove,
    onDragEnd: dragEnd,
  }

  const laneEmpty = !lanes.length && project.props.length + project.cameras.length + dialogueClips.length + captionClips.length + voiceClips.length + project.music.length + project.sfx.length === 0

  return (
    <section className="timeline" aria-label="Timeline editor">
      <div className="tl-toolbar">
        <div className="tl-toolbar__group">
          <button type="button" className="btn btn--sm btn--accent" onClick={onAddScene} title="Add a scene at the end">
            <Clapperboard size={14} />
            <span>Scene</span>
          </button>
          <span className="tl-toolbar__divider" />
          <button type="button" className="tl-btn" onClick={onAddActor} title="Add the selected character at the playhead">
            <UserPlus size={14} />
            <span>Actor</span>
          </button>
          <button type="button" className="tl-btn" onClick={() => onAddText('dialogue')} title="Add a speech bubble at the playhead">
            <MessageSquareText size={14} />
            <span>Dialogue</span>
          </button>
          <button type="button" className="tl-btn" onClick={() => onAddText('narration')} title="Add a narration caption at the playhead">
            <Captions size={14} />
            <span>Narration</span>
          </button>
          <button type="button" className="tl-btn" onClick={() => onAddText('title')} title="Add a title card at the playhead">
            <Type size={14} />
            <span>Title</span>
          </button>
          <button type="button" className="tl-btn" onClick={onAddCamera} title="Add a camera move at the playhead">
            <Camera size={14} />
            <span>Camera</span>
          </button>
          <button type="button" className="tl-btn" onClick={onAddSfx} title="Add a punch sound effect at the playhead">
            <Volume2 size={14} />
            <span>SFX</span>
          </button>
        </div>
        <div className="tl-toolbar__zoom">
          <button type="button" className="icon-btn" onClick={() => setPps((value) => clamp(value - 10, MIN_PPS, MAX_PPS))} title="Zoom out" aria-label="Zoom timeline out">
            <ZoomOut size={14} />
          </button>
          <input
            type="range"
            min={MIN_PPS}
            max={MAX_PPS}
            step={2}
            value={pps}
            aria-label="Timeline zoom"
            onChange={(event) => setPps(Number(event.target.value))}
          />
          <button type="button" className="icon-btn" onClick={() => setPps((value) => clamp(value + 10, MIN_PPS, MAX_PPS))} title="Zoom in" aria-label="Zoom timeline in">
            <ZoomIn size={14} />
          </button>
          <button type="button" className="chip-btn" onClick={fitZoom} title="Fit the whole timeline in view">
            Fit all
          </button>
        </div>
      </div>

      <div className="tl-scroll" ref={scrollRef}>
        <div className="tl-inner" style={{ width: LABEL_W + contentW }}>
          <div className="tl-row tl-row--ruler">
            <div className="tl-corner">TIME · {formatSeconds(total)}</div>
            <div
              className="tl-ruler"
              ref={rulerRef}
              style={{ width: contentW }}
              onPointerDown={onRulerDown}
              onPointerMove={onRulerMove}
              onPointerUp={onRulerUp}
              onPointerCancel={onRulerUp}
              role="slider"
              aria-label="Timeline playhead"
              aria-valuemin={0}
              aria-valuemax={Math.round(total * 10) / 10}
              aria-valuenow={Math.round(time * 10) / 10}
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  onSeek(clamp(time - 1 / FPS, 0, total))
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  onSeek(clamp(time + 1 / FPS, 0, total))
                }
              }}
            >
              {ticks.map((tick) => (
                <div key={`major-${tick}`} className="tl-tick" style={{ left: tick * pps }}>
                  <span>{formatRuler(tick, step)}</span>
                </div>
              ))}
              {minorTicks.map((tick) => (
                <div key={`minor-${tick}`} className="tl-tick tl-tick--minor" style={{ left: tick * pps }} />
              ))}
            </div>
          </div>

          <div className="tl-row tl-row--scenes">
            <div className="tl-label">
              <Clapperboard size={13} />
              <span>Scenes</span>
            </div>
            <div className="tl-lane tl-lane--scenes" style={{ width: contentW }} onPointerDown={seekLane}>
              {project.scenes.map((scene, index) => {
                const swatch = BACKGROUND_MAP[scene.background].swatch
                const isActive = scene.id === activeScene.id
                return (
                  <div
                    key={scene.id}
                    className={`tl-scene ${isActive ? 'is-active' : ''}`}
                    style={{ left: starts[index] * pps + 2, width: Math.max(36, scene.duration * pps - 4), ['--scene-tint' as string]: swatch[0] }}
                  >
                    <span className="tl-scene__stripe" style={{ background: swatch[1] }} aria-hidden="true" />
                    <button
                      type="button"
                      className="tl-scene__main"
                      title={`${scene.name} — click to open, drag the right edge to change the scene length`}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => {
                        onSeek(starts[index] + 0.0001)
                        onSelect({ type: 'scene', id: scene.id })
                      }}
                    >
                      <span className="tl-scene__num">{index + 1}</span>
                      <span className="tl-scene__name">{scene.name}</span>
                      <span className="tl-scene__dur">{formatSeconds(scene.duration)}</span>
                    </button>
                    <span
                      className="tl-scene__handle"
                      title="Drag to change the scene length"
                      aria-hidden="true"
                      onPointerDown={(event) => beginSceneDrag(event, scene.id, starts[index], scene.duration)}
                      onPointerMove={dragMove}
                      onPointerUp={dragEnd}
                      onPointerCancel={dragEnd}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          {lanes.map((character) => (
            <div className="tl-row" key={character.id}>
              <div className="tl-label">
                <span className="tl-label__dot" style={{ background: character.shirt }} />
                <span className="tl-label__name">{character.name || 'Unnamed'}</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {project.actors
                  .filter((clip) => clip.characterId === character.id)
                  .map((clip) => (
                    <ClipBlock
                      key={clip.id}
                      {...commonClipProps}
                      type="actor"
                      clip={clip}
                      globalStart={globalTime(clip.sceneId, clip.start)}
                      color={character.shirt}
                      icon={<User size={12} />}
                      label={ACTION_MAP[clip.action]?.label ?? clip.action}
                      selected={selectedId === clip.id}
                      minDuration={minDurationFor('actor', clip.action)}
                    />
                  ))}
              </div>
            </div>
          ))}

          {propLanes.length > 0 && (
            <>
              {propLanes.map((laneClips, laneIndex) => (
                <div key={`prop-lane-${laneIndex}`} className="tl-row">
                  <div className={`tl-label ${laneIndex > 0 ? 'tl-label--sub' : ''}`}>
                    {laneIndex === 0 && <Boxes size={13} />}
                    <span>{laneIndex === 0 ? 'Props' : 'Props'}</span>
                  </div>
                  <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                    {laneClips.map((clip) => (
                      <ClipBlock
                        key={clip.id}
                        {...commonClipProps}
                        type="prop"
                        clip={clip}
                        globalStart={globalTime(clip.sceneId, clip.start)}
                        color={COLORS.prop}
                        icon={<Boxes size={12} />}
                        label={PROP_MAP[clip.kind]?.name ?? clip.kind}
                        selected={selectedId === clip.id}
                        minDuration={minDurationFor('prop')}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}

          {project.cameras.length > 0 && (
            <div className="tl-row">
              <div className="tl-label">
                <Camera size={13} />
                <span>Camera</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {project.cameras.map((clip) => (
                  <ClipBlock
                    key={clip.id}
                    {...commonClipProps}
                    type="camera"
                    clip={clip}
                    globalStart={globalTime(clip.sceneId, clip.start)}
                    color={COLORS.camera}
                    icon={<Camera size={12} />}
                    label={CAMERA_MAP[clip.move]?.label ?? clip.move}
                    selected={selectedId === clip.id}
                    minDuration={minDurationFor('camera')}
                  />
                ))}
              </div>
            </div>
          )}

          {dialogueClips.length > 0 && (
            <div className="tl-row">
              <div className="tl-label">
                <MessageSquareText size={13} />
                <span>Dialogue</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {dialogueClips.map((clip) => (
                  <ClipBlock
                    key={clip.id}
                    {...commonClipProps}
                    type="text"
                    clip={clip}
                    globalStart={globalTime(clip.sceneId, clip.start)}
                    color={COLORS.dialogue}
                    icon={<MessageSquareText size={12} />}
                    label={`${speakerLabel(project, clip)}: ${clip.text.trim() || 'Dialogue'}`}
                    selected={selectedId === clip.id}
                    minDuration={minDurationFor('text')}
                  />
                ))}
              </div>
            </div>
          )}

          {captionClips.length > 0 && (
            <div className="tl-row">
              <div className="tl-label">
                <Captions size={13} />
                <span>Narration</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {captionClips.map((clip) => (
                  <ClipBlock
                    key={clip.id}
                    {...commonClipProps}
                    type="text"
                    clip={clip}
                    globalStart={globalTime(clip.sceneId, clip.start)}
                    color={clip.kind === 'title' ? COLORS.title : COLORS.narration}
                    icon={clip.kind === 'title' ? <Type size={12} /> : <Captions size={12} />}
                    label={`${TEXT_KINDS.find((kind) => kind.id === clip.kind)?.label ?? 'Text'}: ${clip.text.trim() || '…'}`}
                    selected={selectedId === clip.id}
                    minDuration={minDurationFor('text')}
                  />
                ))}
              </div>
            </div>
          )}

          {voiceClips.length > 0 && (
            <div className="tl-row tl-row--voice">
              <div className="tl-label">
                <AudioLines size={13} />
                <span>Voiceover</span>
                <em>{voiceClips.length}</em>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {voiceClips.map((clip) => {
                  const track = clip.voice!
                  const audioShare = clip.duration > 0 ? Math.min(clip.duration, Math.max(0, track.audioDuration - track.offset)) / clip.duration : 1
                  return (
                    <VoiceClipBlock
                      key={`voice-${clip.id}`}
                      {...commonClipProps}
                      type="text"
                      clip={clip}
                      globalStart={globalTime(clip.sceneId, clip.start)}
                      color={COLORS.voice}
                      icon={track.source === 'recording' ? <Mic size={12} /> : <AudioLines size={12} />}
                      label={`${speakerLabel(project, clip)}: ${clip.text.trim() || 'Voiceover'}`}
                      selected={selectedId === clip.id}
                      minDuration={minDurationFor('text')}
                      audioShare={audioShare}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {project.music.length > 0 && (
            <div className="tl-row">
              <div className="tl-label">
                <Music size={13} />
                <span>Music</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {project.music.map((clip) => {
                  const asset = clip.trackId.startsWith('file:') ? project.assets.find((item) => item.id === clip.trackId.slice(5)) : undefined
                  const label = clip.trackId.startsWith('file:') ? asset?.name ?? 'Uploaded music' : MUSIC_MAP[clip.trackId]?.name ?? 'Music'
                  return (
                    <ClipBlock
                      key={clip.id}
                      {...commonClipProps}
                      type="music"
                      clip={clip}
                      globalStart={globalTime(clip.sceneId, clip.start)}
                      color={COLORS.music}
                      icon={<Music size={12} />}
                      label={label}
                      selected={selectedId === clip.id}
                      minDuration={minDurationFor('music')}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {project.sfx.length > 0 && (
            <div className="tl-row">
              <div className="tl-label">
                <Volume2 size={13} />
                <span>Sound FX</span>
              </div>
              <div className="tl-lane" style={{ width: contentW }} onPointerDown={seekLane}>
                {project.sfx.map((clip) => (
                  <ClipBlock
                    key={clip.id}
                    {...commonClipProps}
                    type="sfx"
                    clip={clip}
                    globalStart={globalTime(clip.sceneId, clip.start)}
                    color={COLORS.sfx}
                    icon={<Volume2 size={12} />}
                    label={clip.kind}
                    selected={selectedId === clip.id}
                    minDuration={minDurationFor('sfx')}
                    resizable={false}
                  />
                ))}
              </div>
            </div>
          )}

          {laneEmpty && (
            <div className="tl-row">
              <div className="tl-label">
                <Plus size={13} />
                <span>Start here</span>
              </div>
              <div className="tl-lane tl-lane--empty" style={{ width: contentW }} onPointerDown={seekLane}>
                <span className="tl-empty">Use the buttons above to add an actor, dialogue, camera move or sound.</span>
              </div>
            </div>
          )}

          <div className="tl-playhead" style={{ left: LABEL_W + clamp(time, 0, total) * pps }} aria-hidden="true">
            <span className="tl-playhead__knob" />
          </div>
        </div>
      </div>
    </section>
  )
}

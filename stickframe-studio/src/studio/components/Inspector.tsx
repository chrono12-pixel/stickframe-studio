import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, Copy, Trash2, UserPlus, X } from 'lucide-react'
import {
  ACCESSORIES,
  ACCENT_SWATCHES,
  ACTIONS,
  ACTION_MAP,
  CAMERA_MAP,
  CAMERA_MOVES,
  EXPRESSIONS,
  HAIR_STYLES,
  MUSIC_TRACKS,
  PANTS_SWATCHES,
  PROPS,
  PROP_MAP,
  SFX_LIBRARY,
  SHIRT_SWATCHES,
  SKIN_SWATCHES,
  TEXT_KINDS,
  TRANSITIONS,
  actionMovesActor,
} from '../constants'
import { formatSeconds } from '../format'
import { locateScene, sceneStarts } from '../project'
import type {
  ActionId,
  Character,
  ClipType,
  ExpressionId,
  Project,
  Scene,
  Selection,
  TextKind,
  TransitionId,
  VoiceSettings,
} from '../types'
import { VOICE_LIMITS, voiceLabel } from '../voice'
import { CharacterPreview } from './CharacterPreview'
import { NumberField, PanelSection, Segmented, SliderField, SwatchRow } from './controls'
import { LineVoiceEditor, VoiceSettingsEditor } from './VoiceControls'

export interface InspectorProps {
  project: Project
  time: number
  selection: Selection
  castId: string
  voiceBusyId: string | null
  voiceAllBusy: boolean
  voiceJobLabel: string
  onSelect: (selection: Selection) => void
  onSeek: (time: number) => void
  onCastId: (id: string) => void
  onClipChange: (type: ClipType, id: string, patch: Record<string, unknown>) => void
  onClipDelete: (type: ClipType, id: string) => void
  onClipDuplicate: (type: ClipType, id: string) => void
  onSceneChange: (sceneId: string, patch: Partial<Scene>) => void
  onSceneAdd: () => void
  onSceneDelete: (sceneId: string) => void
  onSceneMove: (sceneId: string, direction: -1 | 1) => void
  onAddCamera: () => void
  onCharacterChange: (id: string, patch: Partial<Character>) => void
  onCharacterVoice: (id: string, patch: Partial<VoiceSettings>) => void
  onCharacterAdd: () => void
  onCharacterDelete: (id: string) => void
  onAddActor: (characterId?: string) => void
  onNarratorVoice: (patch: Partial<VoiceSettings>) => void
  onDucking: (value: number) => void
  onGenerateVoice: (textId: string) => void
  onPlayTextVoice: (textId: string) => void
  onRemoveVoice: (textId: string) => void
  onUploadRecording: (textId: string, file: File) => void
  onPause: () => void
  onClose?: () => void
}

const PREVIEW_ACTIONS: ActionId[] = ['idle', 'walk', 'run', 'jump', 'punch', 'kick', 'block', 'hit', 'fall', 'wave', 'dance', 'cheer']

/* ------------------------------ small building blocks ------------------------------ */

function SectionButtons({ onDuplicate, onDelete, deleteTitle = 'Delete clip' }: { onDuplicate: () => void; onDelete: () => void; deleteTitle?: string }) {
  return (
    <>
      <button type="button" className="icon-btn" onClick={onDuplicate} title="Duplicate clip (Ctrl+D)" aria-label="Duplicate clip">
        <Copy size={14} />
      </button>
      <button type="button" className="icon-btn icon-btn--danger" onClick={onDelete} title={deleteTitle} aria-label={deleteTitle}>
        <Trash2 size={14} />
      </button>
    </>
  )
}

interface TimingFieldsProps {
  start: number
  duration: number
  minDuration: number
  showDuration?: boolean
  onStart: (value: number) => void
  onDuration: (value: number) => void
}

function TimingFields({ start, duration, minDuration, showDuration = true, onStart, onDuration }: TimingFieldsProps) {
  return (
    <div className={`field-grid ${showDuration ? '' : 'field-grid--single'}`}>
      <NumberField label="Start in scene" value={start} min={0} step={0.1} suffix="s" onChange={onStart} />
      {showDuration && <NumberField label="Duration" value={duration} min={minDuration} step={0.1} suffix="s" onChange={onDuration} />}
    </div>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="hint">{children}</p>
}

/* ------------------------------ character editor ------------------------------ */

interface CharacterEditorProps {
  character: Character
  canDelete: boolean
  onChange: (patch: Partial<Character>) => void
  onAddActor: () => void
  onDelete: () => void
}

function CharacterEditor({ character, canDelete, onChange, onAddActor, onDelete }: CharacterEditorProps) {
  const [previewAction, setPreviewAction] = useState<ActionId>('idle')

  return (
    <div className="char-editor">
      <div className="char-editor__top">
        <div className="char-preview-box">
          <CharacterPreview character={character} action={previewAction} />
        </div>
        <div className="char-editor__fields">
          <label className="field">
            <span className="field__label">Name</span>
            <input
              type="text"
              value={character.name}
              maxLength={18}
              placeholder="Character name"
              onChange={(event) => onChange({ name: event.target.value })}
            />
          </label>
          <label className="field">
            <span className="field__label">Test animation</span>
            <select value={previewAction} onChange={(event) => setPreviewAction(event.target.value as ActionId)}>
              {PREVIEW_ACTIONS.map((actionId) => (
                <option key={actionId} value={actionId}>
                  {ACTION_MAP[actionId].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="field-grid">
        <label className="field">
          <span className="field__label">Hair</span>
          <select value={character.hair} onChange={(event) => onChange({ hair: event.target.value as Character['hair'] })}>
            {HAIR_STYLES.map((style) => (
              <option key={style.id} value={style.id}>
                {style.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Accessory</span>
          <select value={character.accessory} onChange={(event) => onChange({ accessory: event.target.value as Character['accessory'] })}>
            {ACCESSORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="swatch-group">
        <span className="field__label">Shirt</span>
        <SwatchRow label="Shirt" colors={SHIRT_SWATCHES} value={character.shirt} onChange={(value) => onChange({ shirt: value })} />
      </div>
      <div className="swatch-group">
        <span className="field__label">Pants</span>
        <SwatchRow label="Pants" colors={PANTS_SWATCHES} value={character.pants} onChange={(value) => onChange({ pants: value })} />
      </div>
      <div className="swatch-group">
        <span className="field__label">Skin</span>
        <SwatchRow label="Skin" colors={SKIN_SWATCHES} value={character.skin} onChange={(value) => onChange({ skin: value })} />
      </div>
      <div className="swatch-group">
        <span className="field__label">Accent · shoes, hair and gear</span>
        <SwatchRow label="Accent" colors={ACCENT_SWATCHES} value={character.accent} onChange={(value) => onChange({ accent: value })} />
      </div>

      <div className="btn-row">
        <button type="button" className="btn btn--accent btn--grow" onClick={onAddActor}>
          <UserPlus size={14} />
          Add to scene at playhead
        </button>
        <button
          type="button"
          className="btn btn--danger-ghost"
          disabled={!canDelete}
          title={canDelete ? 'Remove this character and its clips' : 'A project needs at least one character'}
          onClick={onDelete}
        >
          <Trash2 size={14} />
        </button>
      </div>
      {!canDelete && <Hint>A project needs at least one character.</Hint>}
    </div>
  )
}

/* ------------------------------ scene editor ------------------------------ */

interface SceneEditorProps {
  project: Project
  scene: Scene
  sceneIndex: number
  onSceneChange: (sceneId: string, patch: Partial<Scene>) => void
  onDucking: (value: number) => void
}

function SceneEditor({ project, scene, sceneIndex, onSceneChange, onDucking }: SceneEditorProps) {
  return (
    <>
      <PanelSection
        title="Scene"
        subtitle={`Scene ${sceneIndex + 1} of ${project.scenes.length} · starts at ${formatSeconds(sceneStarts(project)[sceneIndex])}`}
      >
        <label className="field">
          <span className="field__label">Scene name</span>
          <input type="text" value={scene.name} maxLength={40} onChange={(event) => onSceneChange(scene.id, { name: event.target.value })} />
        </label>
        <SliderField
          label="Scene duration"
          value={scene.duration}
          min={1}
          max={30}
          step={0.1}
          display={formatSeconds(scene.duration)}
          onChange={(value) => onSceneChange(scene.id, { duration: value })}
        />
        <div className="field-grid">
          <label className="field">
            <span className="field__label">Transition in</span>
            <select value={scene.transition} onChange={(event) => onSceneChange(scene.id, { transition: event.target.value as TransitionId })}>
              {TRANSITIONS.map((transition) => (
                <option key={transition.id} value={transition.id}>
                  {transition.label}
                </option>
              ))}
            </select>
          </label>
          {scene.transition !== 'cut' && (
            <SliderField
              label="Length"
              value={scene.transitionDuration}
              min={0.2}
              max={Math.min(1.5, scene.duration)}
              step={0.05}
              display={`${scene.transitionDuration.toFixed(2)}s`}
              onChange={(value) => onSceneChange(scene.id, { transitionDuration: value })}
            />
          )}
        </div>
        <Hint>
          Background: {scene.background.replace('-', ' ')}. Pick another set in Library → Scenes. If you shorten a scene, clips inside it are trimmed to fit.
        </Hint>
      </PanelSection>

      <PanelSection title="Camera & sound balance" subtitle="Keep speech clear above the music.">
        <SliderField
          label="Duck music under voices"
          value={project.ducking}
          min={VOICE_LIMITS.ducking.min}
          max={VOICE_LIMITS.ducking.max}
          step={VOICE_LIMITS.ducking.step}
          display={project.ducking < 0.01 ? 'Off' : `−${Math.round(project.ducking * 100)}%`}
          onChange={onDucking}
        />
        <Hint>
          {project.ducking < 0.01
            ? 'Music keeps the same level while characters speak.'
            : `Music drops to ${Math.round((1 - project.ducking) * 100)}% of its level while a voice speaks, then rises again.`}
        </Hint>
      </PanelSection>
    </>
  )
}

/* ------------------------------ main panel ------------------------------ */

export function Inspector(props: InspectorProps) {
  const {
    project,
    time,
    selection,
    castId,
    voiceBusyId,
    voiceAllBusy,
    voiceJobLabel,
    onClipChange,
    onClipDelete,
    onClipDuplicate,
  } = props
  void props.onSelect
  void props.onSeek
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const selectionKey = selection ? `${selection.type}:${selection.id}` : 'none'

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [selectionKey])

  const { index: sceneIndex, scene } = locateScene(project, time)

  const selectedActor = selection?.type === 'actor' ? project.actors.find((clip) => clip.id === selection.id) ?? null : null
  const selectedText = selection?.type === 'text' ? project.texts.find((clip) => clip.id === selection.id) ?? null : null
  const selectedCamera = selection?.type === 'camera' ? project.cameras.find((clip) => clip.id === selection.id) ?? null : null
  const selectedMusic = selection?.type === 'music' ? project.music.find((clip) => clip.id === selection.id) ?? null : null
  const selectedSfx = selection?.type === 'sfx' ? project.sfx.find((clip) => clip.id === selection.id) ?? null : null
  const selectedProp = selection?.type === 'prop' ? project.props.find((clip) => clip.id === selection.id) ?? null : null

  const actorCharacter = selectedActor ? project.characters.find((character) => character.id === selectedActor.characterId) ?? null : null
  const castCharacter = selection?.type === 'character' ? project.characters.find((character) => character.id === selection.id) ?? null : null
  const narratorSelected = selection?.type === 'narrator'
  void castId

  let contextLabel = `Scene · ${scene.name}`
  if (selectedActor) contextLabel = `Actor clip · ${actorCharacter?.name || 'Character'}`
  else if (selectedText) contextLabel = `${TEXT_KINDS.find((kind) => kind.id === selectedText.kind)?.label ?? 'Text'} clip`
  else if (selectedCamera) contextLabel = 'Camera clip'
  else if (selectedMusic) contextLabel = 'Music clip'
  else if (selectedSfx) contextLabel = 'Sound effect clip'
  else if (selectedProp) contextLabel = `Prop · ${PROP_MAP[selectedProp.kind].name}`
  else if (narratorSelected) contextLabel = 'Narrator voice'
  else if (castCharacter) contextLabel = `Character · ${castCharacter.name || 'Unnamed'}`

  function characterVoiceTarget(): { name: string; settings: VoiceSettings } | null {
    if (selectedText && selectedText.kind !== 'title') {
      if (selectedText.kind === 'dialogue') {
        const speaker = project.characters.find((character) => character.id === selectedText.characterId) ?? project.characters[0]
        if (speaker) return { name: speaker.name.trim() || 'Unnamed', settings: speaker.voice }
      }
      return { name: 'Narrator', settings: project.narrator }
    }
    return null
  }

  const textOwner = characterVoiceTarget()

  return (
    <aside className="inspector" aria-label="Properties">
      <div className="panel-head">
        <div className="panel-head__stack">
          <span className="panel-head__title">Properties</span>
          <span className="panel-head__sub">{contextLabel}</span>
        </div>
        {props.onClose && (
          <button type="button" className="icon-btn" onClick={props.onClose} aria-label="Close properties">
            <X size={15} />
          </button>
        )}
      </div>

      <div className="inspector__body" ref={bodyRef}>
        {/* ------------------------------ actor clip ------------------------------ */}
        {selectedActor && actorCharacter && (
          <>
            <PanelSection
              title="Actor clip"
              subtitle={`${ACTION_MAP[selectedActor.action].label} · ${formatSeconds(selectedActor.start)}–${formatSeconds(selectedActor.start + selectedActor.duration)} · ${scene.name}`}
              action={
                <SectionButtons
                  onDuplicate={() => onClipDuplicate('actor', selectedActor.id)}
                  onDelete={() => onClipDelete('actor', selectedActor.id)}
                />
              }
            >
              <label className="field">
                <span className="field__label">Action</span>
                <select value={selectedActor.action} onChange={(event) => onClipChange('actor', selectedActor.id, { action: event.target.value })}>
                  {(['Move', 'Combat', 'Pose'] as const).map((group) => (
                    <optgroup key={group} label={group}>
                      {ACTIONS.filter((action) => action.group === group).map((action) => (
                        <option key={action.id} value={action.id}>
                          {action.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <Hint>
                {ACTION_MAP[selectedActor.action].hint}.
                {actionMovesActor(selectedActor.action) ? ' The character travels from X position to Move to X.' : ' This action stays at X position.'}
              </Hint>
              <label className="field">
                <span className="field__label">Facing</span>
                <Segmented
                  ariaLabel="Facing direction"
                  value={selectedActor.facing === -1 ? 'left' : 'right'}
                  options={[
                    { value: 'left', label: 'Left' },
                    { value: 'right', label: 'Right' },
                  ]}
                  onChange={(value) => onClipChange('actor', selectedActor.id, { facing: value === 'left' ? -1 : 1 })}
                />
              </label>
              <div className="field-grid">
                <SliderField
                  label="Position X"
                  value={selectedActor.x}
                  min={0.03}
                  max={0.97}
                  step={0.01}
                  display={`${Math.round(selectedActor.x * 100)}%`}
                  onChange={(value) => onClipChange('actor', selectedActor.id, { x: value })}
                />
                {actionMovesActor(selectedActor.action) && (
                  <SliderField
                    label="Move to X"
                    value={selectedActor.x2}
                    min={0.03}
                    max={0.97}
                    step={0.01}
                    display={`${Math.round(selectedActor.x2 * 100)}%`}
                    onChange={(value) => onClipChange('actor', selectedActor.id, { x2: value })}
                  />
                )}
              </div>
              <div className="field-grid">
                <SliderField
                  label="Scale"
                  value={selectedActor.size}
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  display={`× ${selectedActor.size.toFixed(2)}`}
                  onChange={(value) => onClipChange('actor', selectedActor.id, { size: value })}
                />
                <SliderField
                  label="Rotation"
                  value={selectedActor.rotation}
                  min={-45}
                  max={45}
                  step={1}
                  display={`${selectedActor.rotation > 0 ? '+' : ''}${Math.round(selectedActor.rotation)}°`}
                  onChange={(value) => onClipChange('actor', selectedActor.id, { rotation: value })}
                />
              </div>
              <TimingFields
                start={selectedActor.start}
                duration={selectedActor.duration}
                minDuration={ACTION_MAP[selectedActor.action].minDuration}
                onStart={(value) => onClipChange('actor', selectedActor.id, { start: value })}
                onDuration={(value) => onClipChange('actor', selectedActor.id, { duration: value })}
              />
            </PanelSection>

            <PanelSection title="Facial expression" subtitle={selectedActor.expression === 'auto' ? 'Auto uses the face that fits the action.' : 'The chosen face overrides the action face.'}>
              <div className="expr-grid" role="group" aria-label="Facial expression">
                {EXPRESSIONS.map((expression) => {
                  const active = selectedActor.expression === expression.id
                  return (
                    <button
                      key={expression.id}
                      type="button"
                      className={`expr-btn ${active ? 'is-active' : ''}`}
                      title={expression.hint}
                      aria-pressed={active}
                      onClick={() => onClipChange('actor', selectedActor.id, { expression: expression.id as ExpressionId })}
                    >
                      {expression.label}
                    </button>
                  )
                })}
              </div>
            </PanelSection>

            <PanelSection title="Character" subtitle="Changes apply to every clip of this character.">
              <CharacterEditor
                character={actorCharacter}
                canDelete={project.characters.length > 1}
                onChange={(patch) => props.onCharacterChange(actorCharacter.id, patch)}
                onAddActor={() => props.onAddActor(actorCharacter.id)}
                onDelete={() => props.onCharacterDelete(actorCharacter.id)}
              />
            </PanelSection>

            <PanelSection title="Voice" subtitle={`${actorCharacter.name.trim() || 'This character'} keeps this voice in every scene.`}>
              <VoiceSettingsEditor
                settings={actorCharacter.voice}
                name={actorCharacter.name}
                onChange={(patch) => props.onCharacterVoice(actorCharacter.id, patch)}
                onBeforePreview={props.onPause}
              />
            </PanelSection>
          </>
        )}

        {/* ------------------------------ character (no clip) ------------------------------ */}
        {castCharacter && !selectedActor && (
          <>
            <PanelSection
              title="Character"
              subtitle={`${project.actors.filter((clip) => clip.characterId === castCharacter.id).length} actor clips · edit an actor clip on the stage timeline for position, scale and rotation.`}
            >
              <CharacterEditor
                character={castCharacter}
                canDelete={project.characters.length > 1}
                onChange={(patch) => props.onCharacterChange(castCharacter.id, patch)}
                onAddActor={() => props.onAddActor(castCharacter.id)}
                onDelete={() => props.onCharacterDelete(castCharacter.id)}
              />
            </PanelSection>
            <PanelSection title="Voice assignment" subtitle={`${castCharacter.name.trim() || 'This character'} keeps this voice in every scene.`}>
              <VoiceSettingsEditor
                settings={castCharacter.voice}
                name={castCharacter.name}
                onChange={(patch) => props.onCharacterVoice(castCharacter.id, patch)}
                onBeforePreview={props.onPause}
              />
            </PanelSection>
          </>
        )}

        {/* ------------------------------ narrator ------------------------------ */}
        {narratorSelected && (
          <PanelSection title="Narrator voice" subtitle="Narration lines use this voice. Preview it before you assign it.">
            <VoiceSettingsEditor
              settings={project.narrator}
              name="Narrator"
              onChange={props.onNarratorVoice}
              onBeforePreview={props.onPause}
            />
          </PanelSection>
        )}

        {/* ------------------------------ text clip ------------------------------ */}
        {selectedText && (
          <>
            <PanelSection
              title="Line"
              subtitle={`${formatSeconds(selectedText.start)}–${formatSeconds(selectedText.start + selectedText.duration)} · ${scene.name}`}
              action={
                <SectionButtons
                  onDuplicate={() => onClipDuplicate('text', selectedText.id)}
                  onDelete={() => onClipDelete('text', selectedText.id)}
                />
              }
            >
              <label className="field">
                <span className="field__label">Type</span>
                <Segmented
                  ariaLabel="Text type"
                  value={selectedText.kind}
                  options={TEXT_KINDS.map((kind) => ({ value: kind.id, label: kind.label }))}
                  onChange={(kind) =>
                    onClipChange('text', selectedText.id, {
                      kind: kind as TextKind,
                      characterId: kind === 'dialogue' ? selectedText.characterId ?? project.characters[0]?.id ?? null : null,
                    })
                  }
                />
              </label>
              {selectedText.kind === 'dialogue' && (
                <label className="field">
                  <span className="field__label">Speaker</span>
                  <select
                    value={selectedText.characterId ?? project.characters[0]?.id ?? ''}
                    onChange={(event) => onClipChange('text', selectedText.id, { characterId: event.target.value })}
                  >
                    {project.characters.map((character) => (
                      <option key={character.id} value={character.id}>
                        {character.name || 'Unnamed'} — {voiceLabel(character.voice.voiceId)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span className="field__label">Words</span>
                <textarea
                  rows={selectedText.kind === 'title' ? 2 : 3}
                  value={selectedText.text}
                  maxLength={240}
                  placeholder="Type the line…"
                  onChange={(event) => onClipChange('text', selectedText.id, { text: event.target.value })}
                />
              </label>
              <Hint>
                {selectedText.kind === 'dialogue'
                  ? 'Dialogue appears in a speech bubble that follows the speaker on stage.'
                  : selectedText.kind === 'narration'
                    ? 'Narration appears in a caption bar at the bottom of the frame. Narrator voice reads it.'
                    : 'A title card is large, centered lettering. Press Enter for a second line.'}
              </Hint>
              <TimingFields
                start={selectedText.start}
                duration={selectedText.duration}
                minDuration={0.3}
                onStart={(value) => onClipChange('text', selectedText.id, { start: value })}
                onDuration={(value) => onClipChange('text', selectedText.id, { duration: value })}
              />
            </PanelSection>

            {selectedText.kind !== 'title' && textOwner && (
              <>
                <PanelSection title="Voiceover" subtitle={selectedText.voice ? 'The voice clip lives on the Voiceover track.' : 'No voice on this line yet.'}>
                  <LineVoiceEditor
                    clip={selectedText}
                    ownerName={textOwner.name}
                    ownerSettings={textOwner.settings}
                    busy={voiceBusyId === selectedText.id}
                    disabled={voiceAllBusy}
                    busyLabel={voiceBusyId === selectedText.id ? voiceJobLabel : ''}
                    onGenerate={() => props.onGenerateVoice(selectedText.id)}
                    onPlay={() => props.onPlayTextVoice(selectedText.id)}
                    onRemove={() => props.onRemoveVoice(selectedText.id)}
                    onUpload={(file) => props.onUploadRecording(selectedText.id, file)}
                    onVolume={(value) => onClipChange('text', selectedText.id, { voice: selectedText.voice ? { ...selectedText.voice, volume: value } : undefined })}
                  />
                </PanelSection>

                <PanelSection title={`Voice settings — ${textOwner.name}`} subtitle="Speed, pitch and pauses are saved to the voice. Regenerate lines to apply changes.">
                  <VoiceSettingsEditor
                    settings={textOwner.settings}
                    name={textOwner.name}
                    onChange={(patch) => {
                      if (selectedText.kind === 'dialogue') {
                        const speaker = project.characters.find((character) => character.id === selectedText.characterId) ?? project.characters[0]
                        if (speaker) props.onCharacterVoice(speaker.id, patch)
                      } else {
                        props.onNarratorVoice(patch)
                      }
                    }}
                    onBeforePreview={props.onPause}
                  />
                </PanelSection>
              </>
            )}
          </>
        )}

        {/* ------------------------------ camera clip ------------------------------ */}
        {selectedCamera && (
          <PanelSection
            title="Camera clip"
            subtitle={`${CAMERA_MAP[selectedCamera.move].label} · ${formatSeconds(selectedCamera.start)}–${formatSeconds(selectedCamera.start + selectedCamera.duration)} · ${scene.name}`}
            action={
              <SectionButtons
                onDuplicate={() => onClipDuplicate('camera', selectedCamera.id)}
                onDelete={() => onClipDelete('camera', selectedCamera.id)}
              />
            }
          >
            <label className="field">
              <span className="field__label">Camera move</span>
              <select value={selectedCamera.move} onChange={(event) => onClipChange('camera', selectedCamera.id, { move: event.target.value })}>
                {CAMERA_MOVES.map((move) => (
                  <option key={move.id} value={move.id}>
                    {move.label}
                  </option>
                ))}
              </select>
            </label>
            <SliderField
              label="Intensity"
              value={selectedCamera.intensity}
              min={0.1}
              max={1}
              step={0.05}
              display={`${Math.round(selectedCamera.intensity * 100)}%`}
              onChange={(value) => onClipChange('camera', selectedCamera.id, { intensity: value })}
            />
            <Hint>{CAMERA_MAP[selectedCamera.move].hint}. The move eases back to a wide shot at the end of the clip.</Hint>
            <TimingFields
              start={selectedCamera.start}
              duration={selectedCamera.duration}
              minDuration={0.2}
              onStart={(value) => onClipChange('camera', selectedCamera.id, { start: value })}
              onDuration={(value) => onClipChange('camera', selectedCamera.id, { duration: value })}
            />
          </PanelSection>
        )}

        {/* ------------------------------ music clip ------------------------------ */}
        {selectedMusic && (
          <PanelSection
            title="Music clip"
            subtitle={`${formatSeconds(selectedMusic.start)}–${formatSeconds(selectedMusic.start + selectedMusic.duration)} · ${scene.name}`}
            action={
              <SectionButtons
                onDuplicate={() => onClipDuplicate('music', selectedMusic.id)}
                onDelete={() => onClipDelete('music', selectedMusic.id)}
              />
            }
          >
            <label className="field">
              <span className="field__label">Track</span>
              <select value={selectedMusic.trackId} onChange={(event) => onClipChange('music', selectedMusic.id, { trackId: event.target.value })}>
                <optgroup label="Built-in music">
                  {MUSIC_TRACKS.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.name}
                    </option>
                  ))}
                </optgroup>
                {project.assets.length > 0 && (
                  <optgroup label="Uploaded audio">
                    {project.assets.map((asset) => (
                      <option key={asset.id} value={`file:${asset.id}`}>
                        {asset.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <SliderField
              label="Music volume"
              value={selectedMusic.volume}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(selectedMusic.volume * 100)}%`}
              onChange={(value) => onClipChange('music', selectedMusic.id, { volume: value })}
            />
            <Hint>
              The music fades out at the end of the clip.
              {project.ducking > 0.01 ? ` While a voice speaks, it drops to ${Math.round((1 - project.ducking) * 100)}% (see Scene properties).` : ' Music ducking is off (see Scene properties).'}
            </Hint>
            <TimingFields
              start={selectedMusic.start}
              duration={selectedMusic.duration}
              minDuration={0.3}
              onStart={(value) => onClipChange('music', selectedMusic.id, { start: value })}
              onDuration={(value) => onClipChange('music', selectedMusic.id, { duration: value })}
            />
          </PanelSection>
        )}

        {/* ------------------------------ sfx clip ------------------------------ */}
        {selectedSfx && (
          <PanelSection
            title="Sound effect clip"
            subtitle={`${formatSeconds(selectedSfx.start)} · ${scene.name}`}
            action={
              <SectionButtons
                onDuplicate={() => onClipDuplicate('sfx', selectedSfx.id)}
                onDelete={() => onClipDelete('sfx', selectedSfx.id)}
              />
            }
          >
            <label className="field">
              <span className="field__label">Effect</span>
              <select value={selectedSfx.kind} onChange={(event) => onClipChange('sfx', selectedSfx.id, { kind: event.target.value })}>
                {SFX_LIBRARY.map((sfx) => (
                  <option key={sfx.id} value={sfx.id}>
                    {sfx.label} — {sfx.hint}
                  </option>
                ))}
              </select>
            </label>
            <SliderField
              label="Effect volume"
              value={selectedSfx.volume}
              min={0}
              max={1}
              step={0.01}
              display={`${Math.round(selectedSfx.volume * 100)}%`}
              onChange={(value) => onClipChange('sfx', selectedSfx.id, { volume: value })}
            />
            <Hint>The effect fires once at its start time. Drag the clip on the timeline to sync it with an action.</Hint>
            <TimingFields
              start={selectedSfx.start}
              duration={selectedSfx.duration}
              minDuration={0.2}
              showDuration={false}
              onStart={(value) => onClipChange('sfx', selectedSfx.id, { start: value })}
              onDuration={() => undefined}
            />
          </PanelSection>
        )}

        {/* ------------------------------ prop clip ------------------------------ */}
        {selectedProp && (
          <PanelSection
            title="Prop clip"
            subtitle={`${formatSeconds(selectedProp.start)}–${formatSeconds(selectedProp.start + selectedProp.duration)} · ${scene.name}`}
            action={
              <SectionButtons
                onDuplicate={() => onClipDuplicate('prop', selectedProp.id)}
                onDelete={() => onClipDelete('prop', selectedProp.id)}
              />
            }
          >
            <label className="field">
              <span className="field__label">Prop</span>
              <select value={selectedProp.kind} onChange={(event) => onClipChange('prop', selectedProp.id, { kind: event.target.value })}>
                {PROPS.map((prop) => (
                  <option key={prop.id} value={prop.id}>
                    {prop.name}
                  </option>
                ))}
              </select>
            </label>
            <Hint>{PROP_MAP[selectedProp.kind].hint}.</Hint>
            <SliderField
              label="Position X"
              value={selectedProp.x}
              min={0.03}
              max={0.97}
              step={0.01}
              display={`${Math.round(selectedProp.x * 100)}%`}
              onChange={(value) => onClipChange('prop', selectedProp.id, { x: value })}
            />
            <SliderField
              label="Scale"
              value={selectedProp.size}
              min={0.4}
              max={2.2}
              step={0.05}
              display={`× ${selectedProp.size.toFixed(2)}`}
              onChange={(value) => onClipChange('prop', selectedProp.id, { size: value })}
            />
            <TimingFields
              start={selectedProp.start}
              duration={selectedProp.duration}
              minDuration={0.3}
              onStart={(value) => onClipChange('prop', selectedProp.id, { start: value })}
              onDuration={(value) => onClipChange('prop', selectedProp.id, { duration: value })}
            />
          </PanelSection>
        )}

        {/* ------------------------------ scene settings (scene, camera clip, or nothing selected) ------------------------------ */}
        {!selectedActor && !selectedText && !selectedMusic && !selectedSfx && !selectedProp && !narratorSelected && !castCharacter && (
          <SceneEditor
            project={project}
            scene={scene}
            sceneIndex={sceneIndex}
            onSceneChange={props.onSceneChange}
            onDucking={props.onDucking}
          />
        )}

        <PanelSection title="Camera" subtitle="Add a move at the playhead of the current scene.">
          <button type="button" className="btn btn--block" onClick={props.onAddCamera}>
            <Camera size={14} />
            Add camera move here
          </button>
          <Hint>
            {project.cameras.filter((clip) => clip.sceneId === scene.id).length} camera clip{project.cameras.filter((clip) => clip.sceneId === scene.id).length === 1 ? '' : 's'} in {scene.name}. Click a camera clip on the timeline to edit it.
          </Hint>
        </PanelSection>
      </div>
    </aside>
  )
}


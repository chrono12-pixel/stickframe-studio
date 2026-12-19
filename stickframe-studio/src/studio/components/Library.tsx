import { useState, type ReactNode } from 'react'
import {
  AudioLines,
  Boxes,
  Captions,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Loader2,
  MessageSquareText,
  Mic,
  Music,
  Plus,
  Trash2,
  Type,
  Upload,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { BACKGROUNDS, BACKGROUND_MAP, MUSIC_TRACKS, PROPS, PROP_MAP, SFX_LIBRARY, TEXT_KINDS } from '../constants'
import { formatRuler, formatSeconds } from '../format'
import { locateScene, sceneStarts } from '../project'
import type { BackgroundId, ClipType, Project, PropId, Selection, TextClip, TextKind } from '../types'
import { voiceLabel, voiceMeta } from '../voice'
import { BackgroundThumb } from './BackgroundThumb'
import { PropThumb } from './PropThumb'

export type LibrarySection = 'characters' | 'scenes' | 'props' | 'words' | 'audio'

interface LibraryProps {
  project: Project
  time: number
  selection: Selection
  voiceBusyId: string | null
  voiceAllBusy: boolean
  voiceJobLabel: string
  onSelect: (selection: Selection) => void
  onSeek: (time: number) => void
  onCastId: (id: string) => void
  onCharacterAdd: () => void
  onAddActor: (characterId: string) => void
  onSceneAdd: () => void
  onSceneDelete: (sceneId: string) => void
  onSceneMove: (sceneId: string, direction: -1 | 1) => void
  onSceneBackground: (sceneId: string, background: BackgroundId) => void
  onAddProp: (kind: PropId) => void
  onClipDelete: (type: ClipType, id: string) => void
  onAddText: (kind: TextKind) => void
  onGenerateVoice: (textId: string) => void
  onPlayTextVoice: (textId: string) => void
  onAddMusic: (trackId: string) => void
  onAddSfx: (kind: string) => void
  onAddAsset: (file: File) => void
  onRemoveAsset: (assetId: string) => void
  onGenerateAllVoices: () => void
  onClose?: () => void
}

const SECTIONS: Array<{ id: LibrarySection; label: string; icon: typeof Users }> = [
  { id: 'characters', label: 'Characters', icon: Users },
  { id: 'scenes', label: 'Scenes', icon: Clapperboard },
  { id: 'props', label: 'Props & assets', icon: Boxes },
  { id: 'words', label: 'Dialogue', icon: MessageSquareText },
  { id: 'audio', label: 'Audio', icon: AudioLines },
]

const KIND_COLOR: Record<TextClip['kind'], string> = {
  dialogue: '#f0a93b',
  narration: '#93a1b8',
  title: '#b08cff',
}

function speakable(clip: TextClip): boolean {
  return clip.kind !== 'title' && clip.text.trim().length > 0
}

export function Library(props: LibraryProps) {
  const { project, time, selection, voiceBusyId, voiceAllBusy, voiceJobLabel } = props
  const [section, setSection] = useState<LibrarySection>('characters')
  const { index: sceneIndex, scene } = locateScene(project, time)
  const starts = sceneStarts(project)
  const sceneTexts = project.texts.filter((clip) => clip.sceneId === scene.id).sort((a, b) => a.start - b.start)
  const sceneProps = project.props.filter((clip) => clip.sceneId === scene.id).sort((a, b) => a.start - b.start)
  const lines = project.texts.filter(speakable)
  const voiced = lines.filter((clip) => clip.voice)

  return (
    <aside className="library" aria-label="Library">
      <div className="panel-head">
        <span className="panel-head__title">Library</span>
        {props.onClose && (
          <button type="button" className="icon-btn" onClick={props.onClose} aria-label="Close library">
            <X size={15} />
          </button>
        )}
      </div>

      <nav className="library__nav" aria-label="Library sections">
        {SECTIONS.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`library__tab ${section === item.id ? 'is-active' : ''}`}
              aria-pressed={section === item.id}
              onClick={() => setSection(item.id)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
              {item.id === 'words' && <em>{project.texts.length}</em>}
              {item.id === 'scenes' && <em>{project.scenes.length}</em>}
            </button>
          )
        })}
      </nav>

      <div className="library__body">
        {section === 'characters' && (
          <>
            <div className="lib-head">
              <div>
                <h3>Characters</h3>
                <p>Each character keeps one voice for the whole story.</p>
              </div>
              <button type="button" className="btn btn--sm" onClick={props.onCharacterAdd}>
                <Plus size={14} />
                New
              </button>
            </div>
            <div className="cast-list">
              {project.characters.map((character) => {
                const clips = project.actors.filter((clip) => clip.characterId === character.id).length
                const active = selection?.type === 'character' && selection.id === character.id
                return (
                  <div key={character.id} className={`cast-row ${active ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className="cast-row__main"
                      onClick={() => {
                        props.onCastId(character.id)
                        props.onSelect({ type: 'character', id: character.id })
                      }}
                    >
                      <span className="avatar" style={{ background: character.shirt }}>
                        <span style={{ background: character.skin }} />
                      </span>
                      <span className="cast-row__text">
                        <strong>{character.name.trim() || 'Unnamed'}</strong>
                        <small>
                          {voiceMeta(character.voice.voiceId).name} · {voiceMeta(character.voice.voiceId).accent} {voiceMeta(character.voice.voiceId).gender} · {clips} clip{clips === 1 ? '' : 's'}
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title={`Add ${character.name.trim() || 'character'} to ${scene.name} at the playhead`}
                      aria-label={`Add ${character.name || 'character'} to the scene`}
                      onClick={() => props.onAddActor(character.id)}
                    >
                      <UserPlus size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
            <p className="hint">Pick a character to restyle it, choose its voice and test its animation in the Properties panel.</p>
          </>
        )}

        {section === 'scenes' && (
          <>
            <div className="lib-head">
              <div>
                <h3>Scenes</h3>
                <p>Click a scene to open it. Shorten scenes by dragging their right edge on the timeline.</p>
              </div>
              <button type="button" className="btn btn--sm" onClick={props.onSceneAdd}>
                <Plus size={14} />
                Scene
              </button>
            </div>
            <div className="scene-list">
              {project.scenes.map((item, itemIndex) => {
                const swatch = BACKGROUND_MAP[item.background].swatch
                const active = item.id === scene.id
                return (
                  <div key={item.id} className={`scene-row ${active ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className="scene-row__main"
                      onClick={() => {
                        props.onSeek(starts[itemIndex] + 0.0001)
                        props.onSelect({ type: 'scene', id: item.id })
                      }}
                    >
                      <span className="scene-row__num" style={{ background: swatch[0], color: swatch[1] }}>{itemIndex + 1}</span>
                      <span className="scene-row__text">
                        <strong>{item.name}</strong>
                        <small>{BACKGROUND_MAP[item.background].name} · {formatSeconds(item.duration)}</small>
                      </span>
                    </button>
                    <div className="row-actions">
                      <button type="button" className="icon-btn" disabled={itemIndex === 0} title="Move scene earlier" aria-label={`Move ${item.name} earlier`} onClick={() => props.onSceneMove(item.id, -1)}>
                        <ChevronUp size={14} />
                      </button>
                      <button type="button" className="icon-btn" disabled={itemIndex === project.scenes.length - 1} title="Move scene later" aria-label={`Move ${item.name} later`} onClick={() => props.onSceneMove(item.id, 1)}>
                        <ChevronDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        disabled={project.scenes.length <= 1}
                        title={project.scenes.length <= 1 ? 'A project needs at least one scene' : 'Delete scene and its clips'}
                        aria-label={`Delete ${item.name}`}
                        onClick={() => props.onSceneDelete(item.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="lib-subhead">
              <h4>Background for {scene.name}</h4>
              <span>{formatRuler(starts[sceneIndex], 1)} – {formatRuler(starts[sceneIndex] + scene.duration, 1)}</span>
            </div>
            <div className="bg-grid" role="group" aria-label="Scene background">
              {BACKGROUNDS.map((background) => {
                const active = background.id === scene.background
                return (
                  <button
                    key={background.id}
                    type="button"
                    className={`bg-card ${active ? 'is-active' : ''}`}
                    title={background.mood}
                    aria-pressed={active}
                    onClick={() => props.onSceneBackground(scene.id, background.id)}
                  >
                    <BackgroundThumb id={background.id} />
                    <span className="bg-card__name">{background.name}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {section === 'props' && (
          <>
            <div className="lib-head">
              <div>
                <h3>Stage props</h3>
                <p>Click a prop to place it in {scene.name} at the playhead.</p>
              </div>
            </div>
            <div className="prop-grid">
              {PROPS.map((prop) => (
                <button key={prop.id} type="button" className="prop-card" title={`${prop.hint}. Click to add to the scene.`} onClick={() => props.onAddProp(prop.id)}>
                  <PropThumb id={prop.id} />
                  <span className="prop-card__name">{prop.name}</span>
                </button>
              ))}
            </div>

            <div className="lib-subhead">
              <h4>In {scene.name}</h4>
              <span>{sceneProps.length} prop{sceneProps.length === 1 ? '' : 's'}</span>
            </div>
            {sceneProps.length === 0 ? (
              <p className="hint">No props in this scene yet.</p>
            ) : (
              <div className="mini-list">
                {sceneProps.map((clip) => (
                  <div key={clip.id} className={`mini-row ${selection?.type === 'prop' && selection.id === clip.id ? 'is-active' : ''}`}>
                    <button type="button" className="mini-row__main" onClick={() => { props.onSeek(starts[sceneIndex] + clip.start + 0.001); props.onSelect({ type: 'prop', id: clip.id }) }}>
                      <span className="mini-row__dot" style={{ background: '#e0894a' }} />
                      <span className="mini-row__text">
                        <strong>{PROP_MAP[clip.kind].name}</strong>
                        <small>{formatSeconds(clip.start)}–{formatSeconds(clip.start + clip.duration)} · X {Math.round(clip.x * 100)}%</small>
                      </span>
                    </button>
                    <button type="button" className="icon-btn icon-btn--danger" title="Delete prop clip" aria-label={`Delete ${PROP_MAP[clip.kind].name}`} onClick={() => props.onClipDelete('prop', clip.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="lib-subhead">
              <h4>Uploaded assets</h4>
              <span>{project.assets.length} file{project.assets.length === 1 ? '' : 's'}</span>
            </div>
            {project.assets.length === 0 ? (
              <p className="hint">No uploaded files yet. Add music or backing tracks in the Audio tab.</p>
            ) : (
              <div className="mini-list">
                {project.assets.map((asset) => (
                  <div key={asset.id} className="mini-row">
                    <span className="mini-row__icon"><Music size={14} /></span>
                    <span className="mini-row__text">
                      <strong>{asset.name}</strong>
                      <small>{formatSeconds(asset.duration)} · audio asset</small>
                    </span>
                    <button type="button" className="icon-btn" title="Set as music for the current scene" aria-label={`Add ${asset.name} as music`} onClick={() => props.onAddMusic(`file:${asset.id}`)}>
                      <Plus size={14} />
                    </button>
                    <button type="button" className="icon-btn icon-btn--danger" title="Remove uploaded asset" aria-label={`Remove ${asset.name}`} onClick={() => props.onRemoveAsset(asset.id)}>
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'words' && (
          <>
            <div className="lib-head">
              <div>
                <h3>Dialogue &amp; narration</h3>
                <p>New lines start at the playhead in {scene.name}.</p>
              </div>
            </div>
            <div className="add-grid">
              <button type="button" className="add-tile" onClick={() => props.onAddText('dialogue')}>
                <MessageSquareText size={16} />
                <span><strong>Dialogue</strong><small>Speech bubble</small></span>
              </button>
              <button type="button" className="add-tile" onClick={() => props.onAddText('narration')}>
                <Captions size={16} />
                <span><strong>Narration</strong><small>Caption bar</small></span>
              </button>
              <button type="button" className="add-tile" onClick={() => props.onAddText('title')}>
                <Type size={16} />
                <span><strong>Title card</strong><small>Big lettering</small></span>
              </button>
            </div>

            <div className="voice-summary">
              <div className="voice-summary__text">
                <strong>Voiceovers</strong>
                <small>{voiced.length} of {lines.length} speakable line{lines.length === 1 ? '' : 's'} have audio</small>
              </div>
              <button
                type="button"
                className="btn btn--sm btn--accent"
                disabled={voiceAllBusy || lines.length === 0 || voiced.length === lines.length}
                onClick={props.onGenerateAllVoices}
                title={voiced.length === lines.length ? 'Every line already has a voice' : 'Generate speech for every line that has no voice yet'}
              >
                {voiceAllBusy ? <Loader2 size={13} className="spin" /> : <AudioLines size={13} />}
                {voiceAllBusy ? 'Working…' : 'Voice all lines'}
              </button>
            </div>
            {voiceAllBusy && voiceJobLabel && <p className="hint hint--accent">{voiceJobLabel}</p>}

            <div className="lib-subhead">
              <h4>Lines in {scene.name}</h4>
              <span>{sceneTexts.length}</span>
            </div>
            {sceneTexts.length === 0 ? (
              <p className="hint">No dialogue, narration or titles in this scene yet.</p>
            ) : (
              <div className="mini-list">
                {sceneTexts.map((clip) => {
                  const busy = voiceBusyId === clip.id
                  const canSpeak = speakable(clip)
                  const active = selection?.type === 'text' && selection.id === clip.id
                  return (
                    <div key={clip.id} className={`mini-row ${active ? 'is-active' : ''}`}>
                      <button type="button" className="mini-row__main" onClick={() => { props.onSeek(starts[sceneIndex] + clip.start + 0.001); props.onSelect({ type: 'text', id: clip.id }) }}>
                        <span className="mini-row__dot" style={{ background: KIND_COLOR[clip.kind] }} />
                        <span className="mini-row__text">
                          <strong>{clip.text.trim() || 'Empty text'}</strong>
                          <small>
                            {TEXT_KINDS.find((kind) => kind.id === clip.kind)?.label} · {formatSeconds(clip.start)}–{formatSeconds(clip.start + clip.duration)}
                            {clip.voice ? ` · ${clip.voice.source === 'recording' ? 'recording' : 'voice'}` : canSpeak ? ' · no voice' : ''}
                          </small>
                        </span>
                      </button>
                      {canSpeak && (
                        <button
                          type="button"
                          className={`icon-btn ${clip.voice ? 'icon-btn--accent' : ''}`}
                          disabled={voiceAllBusy || busy}
                          title={clip.voice ? 'Play this line' : 'Generate a voice for this line'}
                          aria-label={clip.voice ? `Play voice for "${clip.text.slice(0, 24)}"` : `Generate voice for "${clip.text.slice(0, 24)}"`}
                          onClick={() => (clip.voice ? props.onPlayTextVoice(clip.id) : props.onGenerateVoice(clip.id))}
                        >
                          {busy ? <Loader2 size={14} className="spin" /> : clip.voice ? <Volume2 size={14} /> : <Mic size={14} />}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {section === 'audio' && (
          <>
            <div className="lib-head">
              <div>
                <h3>Audio library</h3>
                <p>Narrator, music and sound effects. Voices are generated on this device.</p>
              </div>
            </div>

            <button
              type="button"
              className={`narrator-card ${selection?.type === 'narrator' ? 'is-active' : ''}`}
              onClick={() => props.onSelect({ type: 'narrator', id: 'narrator' })}
            >
              <span className="narrator-card__icon"><AudioLines size={17} /></span>
              <span className="narrator-card__text">
                <strong>Narrator</strong>
                <small>{voiceLabel(project.narrator.voiceId)}</small>
              </span>
              <span className="narrator-card__cta">Voice settings</span>
            </button>

            <div className="lib-subhead">
              <h4>Scene music</h4>
              <span>for {scene.name}</span>
            </div>
            <div className="track-list">
              {MUSIC_TRACKS.map((track) => {
                const inUse = project.music.some((clip) => clip.sceneId === scene.id && clip.trackId === track.id)
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`track-row ${inUse ? 'is-active' : ''}`}
                    title={`Set ${track.name} as the music for ${scene.name}`}
                    onClick={() => props.onAddMusic(track.id)}
                  >
                    <span className="track-row__dot" style={{ background: track.color }} />
                    <span className="track-row__text">
                      <strong>{track.name}</strong>
                      <small>{track.mood}</small>
                    </span>
                    <span className="track-row__meta">{inUse ? 'In scene' : `${track.bpm} BPM`}</span>
                    <Plus size={14} />
                  </button>
                )
              })}
            </div>

            <div className="upload-row">
              <label className="btn btn--sm upload-btn">
                <Upload size={13} />
                Upload audio
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) props.onAddAsset(file)
                    event.target.value = ''
                  }}
                />
              </label>
              <span className="hint">MP3, WAV, M4A or OGG up to 2.5 MB, stored in this browser.</span>
            </div>
            {project.assets.length > 0 && (
              <div className="mini-list">
                {project.assets.map((asset) => (
                  <div key={asset.id} className="mini-row">
                    <span className="mini-row__icon"><Music size={14} /></span>
                    <span className="mini-row__text">
                      <strong>{asset.name}</strong>
                      <small>{formatSeconds(asset.duration)} · uploaded</small>
                    </span>
                    <button type="button" className="icon-btn" title="Set as music for the current scene" aria-label={`Add ${asset.name} as music`} onClick={() => props.onAddMusic(`file:${asset.id}`)}>
                      <Plus size={14} />
                    </button>
                    <button type="button" className="icon-btn icon-btn--danger" title="Remove uploaded track" aria-label={`Remove ${asset.name}`} onClick={() => props.onRemoveAsset(asset.id)}>
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="lib-subhead">
              <h4>Sound effects</h4>
              <span>click to add at playhead</span>
            </div>
            <div className="sfx-grid">
              {SFX_LIBRARY.map((sfx) => (
                <button key={sfx.id} type="button" className="sfx-btn" title={`${sfx.hint} · ${sfx.duration}s`} onClick={() => props.onAddSfx(sfx.id)}>
                  <Volume2 size={12} />
                  <span>{sfx.label}</span>
                </button>
              ))}
            </div>
            <p className="hint">Music drops automatically while a voice speaks. You can change how much in the Scene properties.</p>
          </>
        )}
      </div>
    </aside>
  )
}

export function SectionIcon({ icon }: { icon: ReactNode }) {
  return <span className="section-icon">{icon}</span>
}

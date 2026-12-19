import { sampleActor, type ActorSample, type Pose } from './animation'
import { drawBackground } from './backgrounds'
import {
  CHARACTER_BASE_SCALE,
  DISPLAY_FONT,
  FPS,
  GROUND_Y,
  INK,
  PAPER_FONT,
  STAGE_H as H,
  STAGE_W as W,
} from './constants'
import { clamp, locateScene, sceneStarts, totalDuration } from './project'
import { drawProp } from './props'
import { drawStickman } from './stickman'
import type { ActorClip, CameraClip, Character, Project, Scene, TextClip } from './types'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

const TAU = Math.PI * 2

function easeInOut(u: number): number {
  const c = clamp(u, 0, 1)
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2
}

function smooth(u: number): number {
  const c = clamp(u, 0, 1)
  return c * c * (3 - 2 * c)
}

function easeOutBack(u: number): number {
  const c = clamp(u, 0, 1)
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2)
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function wrapText(ctx: Ctx, text: string, maxWidth: number): string[] {
  const result: string[] = []
  const paragraphs = text.replace(/\r/g, '').split('\n')
  for (const paragraph of paragraphs) {
    const clean = paragraph.trim()
    if (!clean) {
      result.push('')
      continue
    }
    const words = clean.split(/\s+/)
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate
        continue
      }
      if (line) result.push(line)
      if (ctx.measureText(word).width <= maxWidth) {
        line = word
      } else {
        // Break a single very long word into chunks.
        let chunk = ''
        for (const char of word) {
          if (chunk && ctx.measureText(chunk + char).width > maxWidth) {
            result.push(chunk)
            chunk = char
          } else {
            chunk += char
          }
        }
        line = chunk
      }
    }
    if (line) result.push(line)
  }
  return result.length ? result : ['']
}

function isDark(hex: string): boolean {
  const value = hex.replace('#', '')
  if (value.length !== 6) return true
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 150
}

/* ------------------------------ camera ------------------------------ */

interface CameraState {
  zoom: number
  cx: number
  cy: number
  shakeX: number
  shakeY: number
}

function cameraStateAt(project: Project, sceneId: string, local: number): CameraState | null {
  let active: CameraClip | null = null
  for (const clip of project.cameras) {
    if (clip.sceneId !== sceneId) continue
    if (local >= clip.start && local < clip.start + clip.duration) active = clip
  }
  if (!active) return null
  const p = clamp((local - active.start) / Math.max(0.001, active.duration), 0, 1)
  const ease = easeInOut(p)
  const i = active.intensity
  let zoom = 1
  let cx = W / 2
  let cy = H / 2
  let shakeX = 0
  let shakeY = 0

  if (active.move === 'zoom-in') {
    zoom = 1 + 0.26 * i * ease
  } else if (active.move === 'zoom-out') {
    zoom = 1 + 0.26 * i * (1 - ease)
  } else if (active.move === 'shake') {
    zoom = 1.05 + 0.035 * i
    const decay = 1 - p
    shakeX = Math.sin(p * 46) * 13 * i * decay
    shakeY = Math.cos(p * 61) * 10 * i * decay
  } else if (active.move === 'pan-left' || active.move === 'pan-right') {
    const env = smooth(clamp(p / 0.12, 0, 1)) * (1 - smooth(clamp((p - 0.88) / 0.12, 0, 1)))
    zoom = 1 + (0.12 + 0.045 * i) * env
    const direction = active.move === 'pan-right' ? 1 : -1
    cx = W / 2 + direction * (ease * 2 - 1) * 72 * i * env
  }

  const halfW = W / (2 * zoom)
  const halfH = H / (2 * zoom)
  cx = clamp(cx, halfW, W - halfW)
  cy = clamp(cy, halfH, H - halfH)
  return { zoom, cx, cy, shakeX, shakeY }
}

/* ------------------------------ dialogue bubbles ------------------------------ */

interface DialogueAnchor {
  x: number
  topY: number
}

function drawDialogue(
  ctx: Ctx,
  clip: TextClip,
  speaker: Character | null,
  anchor: DialogueAnchor,
  age: number,
  remaining: number,
  time: number,
): void {
  const alpha = Math.min(smooth(age / 0.14), smooth(remaining / 0.14))
  if (alpha <= 0.001) return
  const scale = 0.86 + 0.14 * easeOutBack(clamp(age / 0.2, 0, 1))

  ctx.save()
  ctx.font = `600 33px ${PAPER_FONT}`
  ctx.textBaseline = 'top'
  const maxTextWidth = 500
  const lines = wrapText(ctx, clip.text || '…', maxTextWidth)
  const lineHeight = 43
  const padX = 26
  const padY = 19
  let widest = 0
  for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width)
  const bubbleW = Math.max(150, widest + padX * 2)
  const bubbleH = lines.length * lineHeight + padY * 2 - 4

  const name = speaker?.name ?? ''
  let nameWidth = 0
  if (name) {
    ctx.font = `700 22px ${PAPER_FONT}`
    nameWidth = ctx.measureText(name).width + 30
  }

  const cx = clamp(anchor.x, bubbleW / 2 + 22, W - bubbleW / 2 - 22)
  let bubbleTop = anchor.topY - 18 - bubbleH
  if (bubbleTop < 24) bubbleTop = 24
  const bubbleBottom = bubbleTop + bubbleH
  const left = cx - bubbleW / 2
  const tailTipY = bubbleBottom + 19
  const tailCenterX = clamp(anchor.x, left + 36, left + bubbleW - 36)

  ctx.translate(cx, tailTipY)
  ctx.scale(scale, scale)
  ctx.translate(-cx, -tailTipY)
  ctx.globalAlpha = alpha

  // Tail
  ctx.beginPath()
  ctx.moveTo(tailCenterX - 17, bubbleBottom - 6)
  ctx.lineTo(anchor.x, tailTipY)
  ctx.lineTo(tailCenterX + 13, bubbleBottom - 6)
  ctx.closePath()
  ctx.fillStyle = '#fffdf8'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Bubble body with soft shadow
  ctx.save()
  ctx.shadowColor = 'rgba(12,8,28,0.26)'
  ctx.shadowBlur = 22
  ctx.shadowOffsetY = 10
  rr(ctx, left, bubbleTop, bubbleW, bubbleH, 26)
  ctx.fillStyle = '#fffdf8'
  ctx.fill()
  ctx.restore()
  rr(ctx, left, bubbleTop, bubbleW, bubbleH, 26)
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.stroke()

  // Re-draw the small join so the tail looks attached.
  ctx.beginPath()
  ctx.moveTo(tailCenterX - 9, bubbleBottom - 10)
  ctx.lineTo(tailCenterX + 5, bubbleBottom - 10)
  ctx.lineTo(tailCenterX, bubbleBottom + 2)
  ctx.closePath()
  ctx.fillStyle = '#fffdf8'
  ctx.fill()

  // Text
  ctx.fillStyle = INK
  ctx.font = `600 33px ${PAPER_FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  let textY = bubbleTop + padY
  for (const line of lines) {
    ctx.fillText(line, left + padX, textY)
    textY += lineHeight
  }

  // Speaker name tag
  if (name) {
    const pillColor = speaker?.shirt ?? '#5b6ee1'
    ctx.font = `700 22px ${PAPER_FONT}`
    const textColor = isDark(pillColor) ? '#fffaf2' : INK
    rr(ctx, left + 20, bubbleTop - 27, nameWidth, 38, 19)
    ctx.fillStyle = pillColor
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = textColor
    ctx.textBaseline = 'middle'
    ctx.fillText(name, left + 35, bubbleTop - 7)
  }

  ctx.restore()
  void time
}

/* ------------------------------ narration and titles ------------------------------ */

function drawNarration(ctx: Ctx, clip: TextClip, age: number, remaining: number): void {
  const inAlpha = smooth(age / 0.22)
  const outAlpha = smooth(remaining / 0.2)
  const alpha = Math.min(inAlpha, outAlpha)
  if (alpha <= 0.001) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `500 38px ${PAPER_FONT}`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  const lines = wrapText(ctx, clip.text || '…', 1460)
  const lineHeight = 50
  let widest = 0
  for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width)
  const boxW = Math.max(580, widest + 76)
  const boxH = 26 + 24 + 10 + lines.length * lineHeight + 22
  const left = (W - boxW) / 2
  const top = H - 32 - boxH + (1 - inAlpha) * 16

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  rr(ctx, left, top, boxW, boxH, 24)
  ctx.fillStyle = 'rgba(19,16,28,0.88)'
  ctx.fill()
  ctx.restore()

  rr(ctx, left, top, boxW, boxH, 24)
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 2.5
  ctx.stroke()
  rr(ctx, left + 18, top + 24, 7, boxH - 48, 3.5)
  ctx.fillStyle = '#ff8a5c'
  ctx.fill()

  ctx.fillStyle = '#ffbe73'
  ctx.font = `700 20px ${PAPER_FONT}`
  ctx.fillText('NARRATOR', left + 44, top + 26)

  ctx.fillStyle = '#fff8ed'
  ctx.font = `500 38px ${PAPER_FONT}`
  let y = top + 26 + 24 + 8
  for (const line of lines) {
    ctx.fillText(line, left + 44, y)
    y += lineHeight
  }
  ctx.restore()
}

function drawTitle(ctx: Ctx, clip: TextClip, age: number, remaining: number): void {
  const inAlpha = smooth(age / 0.3)
  const outAlpha = smooth(remaining / 0.25)
  const alpha = Math.min(inAlpha, outAlpha)
  if (alpha <= 0.001) return

  // Dim the whole frame so the title stays readable over any scene or bubble.
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = 'rgba(9,7,20,0.82)'
  ctx.fillRect(0, 0, W, H)
  ctx.restore()

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const paragraphs = (clip.text || '…').split('\n')
  let size = 118
  const setFont = (px: number) => {
    ctx.font = `700 ${px}px ${DISPLAY_FONT}`
  }
  setFont(size)
  let widest = 0
  for (const line of paragraphs) widest = Math.max(widest, ctx.measureText(line).width)
  if (widest > 1640) {
    size = Math.max(48, Math.floor(size * (1640 / widest)))
    setFont(size)
  }
  const lineHeight = size * 1.06
  const totalH = paragraphs.length * lineHeight
  const centerY = H * 0.42
  const scale = 0.92 + 0.08 * easeOutBack(clamp(age / 0.35, 0, 1))

  ctx.translate(W / 2, centerY)
  ctx.scale(scale, scale)
  ctx.shadowColor = 'rgba(8,6,22,0.55)'
  ctx.shadowBlur = 28
  ctx.shadowOffsetY = 10
  ctx.fillStyle = '#fffaf0'

  let y = -totalH / 2 + lineHeight / 2
  for (const line of paragraphs) {
    ctx.fillText(line, 0, y)
    y += lineHeight
  }
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  rr(ctx, -64, totalH / 2 + 20, 128, 9, 4.5)
  ctx.fillStyle = '#ffb056'
  ctx.fill()
  ctx.restore()
}

/* ------------------------------ scene drawing ------------------------------ */

function drawScene(ctx: Ctx, project: Project, scene: Scene, local: number, globalTime: number): void {
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.clip()

  const characterMap = new Map(project.characters.map((character) => [character.id, character]))
  const sceneActors = project.actors.filter((clip) => clip.sceneId === scene.id)
  const sceneTexts = project.texts.filter((clip) => clip.sceneId === scene.id)

  const camera = cameraStateAt(project, scene.id, local)
  ctx.save()
  if (camera) {
    ctx.translate(W / 2 + camera.shakeX, H / 2 + camera.shakeY)
    ctx.scale(camera.zoom, camera.zoom)
    ctx.translate(-camera.cx, -camera.cy)
  }

  drawBackground(ctx, scene.background, globalTime)

  // Stage props sit behind the characters.
  for (const prop of project.props) {
    if (prop.sceneId !== scene.id) continue
    if (local < prop.start || local >= prop.start + prop.duration) continue
    drawProp(ctx, prop.kind, prop.x * W, GROUND_Y, prop.size, globalTime)
  }

  const activeActors: Array<{ clip: ActorClip; character: Character; sample: ActorSample }> = []
  for (const clip of sceneActors) {
    const sample = sampleActor(clip, local)
    if (!sample) continue
    const character = characterMap.get(clip.characterId)
    if (!character) continue
    activeActors.push({ clip, character, sample })
  }

  for (const entry of activeActors) {
    const { clip, character, sample } = entry
    const scale = CHARACTER_BASE_SCALE * clip.size
    // A chosen expression replaces the one that belongs to the action.
    const pose: Pose = clip.expression === 'auto' ? sample.pose : { ...sample.pose, expression: clip.expression }
    ctx.save()
    if (clip.rotation) {
      ctx.translate(sample.x * W, GROUND_Y)
      ctx.rotate((clip.rotation * Math.PI) / 180)
      ctx.translate(-sample.x * W, -GROUND_Y)
    }
    drawStickman(
      ctx,
      character,
      pose,
      sample.x * W,
      GROUND_Y,
      clip.facing,
      scale,
      local - clip.start,
    )
    ctx.restore()
  }

  for (const clip of sceneTexts) {
    if (clip.kind !== 'dialogue') continue
    if (local < clip.start || local >= clip.start + clip.duration) continue
    const speaker = clip.characterId ? characterMap.get(clip.characterId) ?? null : null
    const speakerActor = clip.characterId
      ? activeActors.find((entry) => entry.clip.characterId === clip.characterId)
      : undefined
    let anchor: DialogueAnchor
    if (speakerActor) {
      const scale = CHARACTER_BASE_SCALE * speakerActor.clip.size
      const pose = speakerActor.sample.pose
      anchor = {
        x: speakerActor.sample.x * W,
        topY: GROUND_Y - (174.5 - pose.py + pose.lift) * scale,
      }
    } else {
      const other = sceneActors.find((entry) => entry.characterId === clip.characterId)
      anchor = {
        x: (other ? other.x : 0.5) * W,
        topY: GROUND_Y - 330,
      }
    }
    drawDialogue(ctx, clip, speaker, anchor, local - clip.start, clip.start + clip.duration - local, local)
  }

  ctx.restore()

  for (const clip of sceneTexts) {
    if (clip.kind !== 'narration') continue
    if (local < clip.start || local >= clip.start + clip.duration) continue
    drawNarration(ctx, clip, local - clip.start, clip.start + clip.duration - local)
  }
  for (const clip of sceneTexts) {
    if (clip.kind !== 'title') continue
    if (local < clip.start || local >= clip.start + clip.duration) continue
    drawTitle(ctx, clip, local - clip.start, clip.start + clip.duration - local)
  }

  ctx.restore()
}

function drawFrameScene(ctx: Ctx, project: Project, scene: Scene, local: number, globalTime: number): void {
  drawScene(ctx, project, scene, local, globalTime)
}

/** Draws the full project at an arbitrary time (seconds) onto the canvas context. */
export function renderFrame(
  ctx: Ctx,
  project: Project,
  time: number,
  width = W,
  height = H,
): void {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#0b0914'
  ctx.fillRect(0, 0, width, height)
  ctx.scale(width / W, height / H)

  const total = totalDuration(project)
  const t = clamp(time, 0, total)
  const { index, scene, local } = locateScene(project, t)
  const starts = sceneStarts(project)
  const frameLocal = clamp(local, 0, Math.max(0, scene.duration - 1 / FPS))

  if (index === 0) {
    drawFrameScene(ctx, project, scene, frameLocal, t)
    if (scene.transition !== 'cut' && scene.transitionDuration > 0 && local < scene.transitionDuration) {
      const p = clamp(local / scene.transitionDuration, 0, 1)
      if (scene.transition === 'flash') {
        ctx.fillStyle = `rgba(255,247,235,${Math.pow(1 - p, 1.5)})`
        ctx.fillRect(0, 0, W, H)
      } else {
        ctx.fillStyle = `rgba(8,7,14,${Math.pow(1 - p, 1.3)})`
        ctx.fillRect(0, 0, W, H)
      }
    }
  } else {
    const prevScene = project.scenes[index - 1]
    const prevStart = starts[index - 1]
    const transitionDur = Math.min(scene.transitionDuration, prevScene.duration, scene.duration)
    if (scene.transition !== 'cut' && transitionDur > 0.001 && local < transitionDur) {
      const p = clamp(local / transitionDur, 0, 1)
      const prevLocal = Math.max(0, prevScene.duration - 1 / FPS)
      drawFrameScene(ctx, project, prevScene, prevLocal, prevStart + prevLocal)

      if (scene.transition === 'fade') {
        ctx.save()
        ctx.globalAlpha = easeInOut(p)
        drawFrameScene(ctx, project, scene, frameLocal, t)
        ctx.restore()
      } else if (scene.transition === 'wipe') {
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, W * easeInOut(p), H)
        ctx.clip()
        drawFrameScene(ctx, project, scene, frameLocal, t)
        ctx.restore()
      } else if (scene.transition === 'slide') {
        ctx.save()
        ctx.translate(W * (1 - easeInOut(p)), 0)
        drawFrameScene(ctx, project, scene, frameLocal, t)
        ctx.restore()
      } else {
        drawFrameScene(ctx, project, scene, frameLocal, t)
        ctx.fillStyle = `rgba(255,247,235,${Math.pow(1 - p, 1.6) * 0.96})`
        ctx.fillRect(0, 0, W, H)
      }
    } else {
      drawFrameScene(ctx, project, scene, frameLocal, t)
    }
  }

  ctx.restore()
}

/** Returns the pose for an actor clip at a scene time, useful for tests and debugging. */
export function debugPoseAt(clip: ActorClip, time: number): Pose | null {
  return sampleActor(clip, time)?.pose ?? null
}

export const STUDIO_PREVIEW_SIZE = { width: 1280, height: 720 }
export const ROOT_TAU = TAU

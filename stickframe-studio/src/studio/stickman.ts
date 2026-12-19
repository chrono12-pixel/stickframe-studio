import { getActionPose, rotateVec, type Expression, type Pose, type Vec } from './animation'
import { INK } from './constants'
import type { ActionId, Character } from './types'

const TAU = Math.PI * 2
const HAIR_COLOR = '#2a2235'

function add(a: Vec, b: Vec): Vec {
  return { x: a.x + b.x, y: a.y + b.y }
}

function lerpVec(a: Vec, b: Vec, u: number): Vec {
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
}

function limb(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, points: Vec[], outlineWidth: number, innerWidth: number, innerColor: string): void {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y)
  ctx.strokeStyle = INK
  ctx.lineWidth = outlineWidth
  ctx.stroke()
  ctx.strokeStyle = innerColor
  ctx.lineWidth = innerWidth
  ctx.stroke()
}

function roundRectPath(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2)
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

function drawShadow(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, groundY: number, scale: number, lift: number): void {
  const shrink = Math.max(0.42, 1 - lift / 170)
  ctx.save()
  ctx.fillStyle = `rgba(12,10,26,${0.24 * shrink})`
  ctx.beginPath()
  ctx.ellipse(x, groundY + 5 * scale, 56 * scale * shrink, 10 * scale * shrink, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawHairBack(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, style: Character['hair']): void {
  if (style !== 'bob' && style !== 'long') return
  ctx.save()
  ctx.fillStyle = HAIR_COLOR
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  if (style === 'bob') {
    ctx.beginPath()
    ctx.ellipse(0, 3, 32, 33, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(-29, -18)
    ctx.quadraticCurveTo(-38, 20, -32, 50)
    ctx.quadraticCurveTo(-22, 58, -14, 46)
    ctx.quadraticCurveTo(0, 60, 16, 46)
    ctx.quadraticCurveTo(26, 56, 34, 44)
    ctx.quadraticCurveTo(38, 14, 29, -18)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

function drawFringe(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, long = false): void {
  ctx.save()
  ctx.fillStyle = HAIR_COLOR
  ctx.beginPath()
  ctx.moveTo(-24, -5)
  ctx.quadraticCurveTo(-25, -29, 0, -29)
  ctx.quadraticCurveTo(25, -29, 24, -6)
  ctx.quadraticCurveTo(17, -14, 7, -11)
  ctx.quadraticCurveTo(-3, -19, -13, -11)
  ctx.quadraticCurveTo(-19, -11, -24, -5)
  ctx.closePath()
  ctx.fill()
  if (long) {
    ctx.beginPath()
    ctx.ellipse(-24, 10, 6, 20, 0.12, 0, TAU)
    ctx.ellipse(24, 10, 6, 20, -0.12, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawHairFront(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, character: Character): void {
  const accent = character.accent
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  switch (character.hair) {
    case 'none':
      break
    case 'tuft': {
      ctx.strokeStyle = HAIR_COLOR
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(-7, -21)
      ctx.quadraticCurveTo(-13, -35, -23, -34)
      ctx.moveTo(0, -23)
      ctx.quadraticCurveTo(1, -40, 11, -42)
      ctx.moveTo(8, -21)
      ctx.quadraticCurveTo(16, -32, 23, -29)
      ctx.stroke()
      ctx.fillStyle = HAIR_COLOR
      ctx.beginPath()
      ctx.ellipse(0, -24, 16, 5, 0, 0, TAU)
      ctx.fill()
      break
    }
    case 'bob':
      drawFringe(ctx)
      break
    case 'long':
      drawFringe(ctx, true)
      break
    case 'spiky': {
      ctx.fillStyle = HAIR_COLOR
      ctx.strokeStyle = HAIR_COLOR
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(-23, -7)
      ctx.lineTo(-28, -30)
      ctx.lineTo(-15, -24)
      ctx.lineTo(-12, -40)
      ctx.lineTo(-2, -25)
      ctx.lineTo(6, -43)
      ctx.lineTo(12, -25)
      ctx.lineTo(25, -35)
      ctx.lineTo(20, -16)
      ctx.lineTo(29, -12)
      ctx.lineTo(23, -5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'cap': {
      ctx.fillStyle = accent
      ctx.strokeStyle = INK
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(0, -5, 25, Math.PI, TAU)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(7, -5)
      ctx.quadraticCurveTo(34, -8, 41, 4)
      ctx.quadraticCurveTo(24, 8, 5, 3)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, -30, 4.5, 0, TAU)
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'beanie': {
      ctx.fillStyle = accent
      ctx.strokeStyle = INK
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(0, -8, 25, Math.PI, TAU)
      ctx.lineTo(25, -6)
      ctx.quadraticCurveTo(0, -12, -25, -6)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      roundRectPath(ctx, -26, -14, 52, 12, 6)
      ctx.fillStyle = accent
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'
      ctx.lineWidth = 2.5
      for (let x = -16; x <= 16; x += 8) {
        ctx.beginPath()
        ctx.moveTo(x, -4)
        ctx.lineTo(x, -14)
        ctx.stroke()
      }
      ctx.fillStyle = '#fff6e8'
      ctx.strokeStyle = INK
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(0, -35, 8, 0, TAU)
      ctx.fill()
      ctx.stroke()
      break
    }
    case 'headband': {
      ctx.fillStyle = accent
      ctx.strokeStyle = INK
      ctx.lineWidth = 4.5
      ctx.beginPath()
      ctx.moveTo(-25, -11)
      ctx.quadraticCurveTo(0, -17, 25, -11)
      ctx.lineTo(24, -3)
      ctx.quadraticCurveTo(0, -9, -24, -3)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-24, -6)
      ctx.quadraticCurveTo(-36, 0, -39, 12)
      ctx.lineTo(-31, 14)
      ctx.quadraticCurveTo(-28, 4, -23, -2)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-23, -2)
      ctx.quadraticCurveTo(-30, 8, -28, 20)
      ctx.lineTo(-21, 19)
      ctx.quadraticCurveTo(-22, 8, -19, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      break
    }
  }
  ctx.restore()
}

function drawFace(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, expression: Expression): void {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = INK
  ctx.fillStyle = INK
  ctx.lineWidth = 3.2

  const eyes = expression === 'surprised' ? 3.7 : 2.9
  ctx.beginPath()
  ctx.arc(-8, -2, eyes, 0, TAU)
  ctx.arc(8, -2, eyes, 0, TAU)
  ctx.fill()

  // Brows
  ctx.lineWidth = 3.3
  ctx.beginPath()
  if (expression === 'angry') {
    ctx.moveTo(-14, -12)
    ctx.lineTo(-4, -8)
    ctx.moveTo(4, -8)
    ctx.lineTo(14, -12)
  } else if (expression === 'surprised') {
    ctx.moveTo(-13, -13)
    ctx.quadraticCurveTo(-8, -17, -4, -13)
    ctx.moveTo(4, -13)
    ctx.quadraticCurveTo(8, -17, 13, -13)
  } else if (expression === 'happy') {
    ctx.moveTo(-13, -10)
    ctx.quadraticCurveTo(-8, -14, -3, -11)
    ctx.moveTo(3, -11)
    ctx.quadraticCurveTo(8, -14, 13, -10)
  } else if (expression === 'pain') {
    ctx.moveTo(-14, -10)
    ctx.lineTo(-4, -7)
    ctx.moveTo(4, -7)
    ctx.lineTo(14, -10)
  } else {
    ctx.moveTo(-12, -10)
    ctx.lineTo(-4, -10)
    ctx.moveTo(4, -10)
    ctx.lineTo(12, -10)
  }
  ctx.stroke()

  // Mouth
  ctx.lineWidth = 3.3
  ctx.beginPath()
  switch (expression) {
    case 'happy':
      ctx.arc(0, 7, 8.5, 0.2 * Math.PI, 0.8 * Math.PI)
      ctx.stroke()
      break
    case 'angry':
      ctx.moveTo(-6, 11)
      ctx.lineTo(6, 11)
      ctx.stroke()
      break
    case 'surprised':
      ctx.ellipse(0, 11, 4.8, 5.8, 0, 0, TAU)
      ctx.fill()
      break
    case 'pain':
      ctx.ellipse(0, 11, 6.5, 5, 0, 0, TAU)
      ctx.fill()
      break
    default:
      ctx.moveTo(-5, 10)
      ctx.quadraticCurveTo(0, 12, 5, 10)
      ctx.stroke()
  }

  if (expression === 'pain') {
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(-13, -7)
    ctx.lineTo(-6, -2)
    ctx.lineTo(-13, 3)
    ctx.moveTo(13, -7)
    ctx.lineTo(6, -2)
    ctx.lineTo(13, 3)
    ctx.stroke()
  }
  ctx.restore()
}

function drawGlasses(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): void {
  ctx.save()
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.beginPath()
  ctx.arc(-9.5, -2, 9, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(9.5, -2, 9, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-0.5, -2)
  ctx.lineTo(0.5, -2)
  ctx.moveTo(-18.5, -3)
  ctx.lineTo(-24, -6)
  ctx.moveTo(18.5, -3)
  ctx.lineTo(24, -6)
  ctx.stroke()
  ctx.restore()
}

function drawWristband(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  elbow: Vec,
  hand: Vec,
  color: string,
): void {
  const at = lerpVec(elbow, hand, 0.76)
  const dx = hand.x - elbow.x
  const dy = hand.y - elbow.y
  const length = Math.hypot(dx, dy) || 1
  const nx = -dy / length
  const ny = dx / length
  const a = { x: at.x + nx * 5, y: at.y + ny * 5 }
  const b = { x: at.x - nx * 5, y: at.y - ny * 5 }
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(a.x, a.y)
  ctx.lineTo(b.x, b.y)
  ctx.strokeStyle = INK
  ctx.lineWidth = 11.5
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 6.5
  ctx.stroke()
}

function drawShoe(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  foot: Vec,
  color: string,
): void {
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(foot.x - 3, foot.y - 1)
  ctx.lineTo(foot.x + 16, foot.y + 2)
  ctx.strokeStyle = INK
  ctx.lineWidth = 13.5
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 8
  ctx.stroke()
}

function drawHand(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, at: Vec, color: string): void {
  ctx.beginPath()
  ctx.arc(at.x, at.y, 6.6, 0, TAU)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 4.2
  ctx.stroke()
}

function drawCape(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, character: Character, bodyRot: number, time: number): void {
  const flutter = Math.sin(time * 5.2) * 6 + Math.sin(time * 8.1 + 1) * 2.5
  ctx.save()
  ctx.rotate(bodyRot)
  ctx.beginPath()
  ctx.moveTo(-16, -56)
  ctx.lineTo(16, -56)
  ctx.quadraticCurveTo(36 + flutter * 0.3, -4, 46 + flutter, 34)
  ctx.quadraticCurveTo(24 + flutter * 0.5, 20, 8, 34 + Math.sin(time * 6.2) * 3)
  ctx.quadraticCurveTo(-18 + flutter * 0.4, 18, -40 + flutter, 30)
  ctx.quadraticCurveTo(-36 + flutter * 0.4, -12, -16, -56)
  ctx.closePath()
  ctx.fillStyle = character.accent
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(-2, -50)
  ctx.quadraticCurveTo(2 + flutter * 0.3, -4, 10 + flutter * 0.6, 26)
  ctx.stroke()
  ctx.restore()
}

function drawScarf(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, character: Character, bodyRot: number, time: number): void {
  const wave = Math.sin(time * 6.5) * 5
  ctx.save()
  ctx.rotate(bodyRot)
  ctx.fillStyle = character.accent
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  // Hanging tail
  ctx.beginPath()
  ctx.moveTo(6, -58)
  ctx.quadraticCurveTo(20, -42, 22 + wave, -22)
  ctx.lineTo(10 + wave * 0.8, -18)
  ctx.quadraticCurveTo(10, -40, -2, -58)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Wrap around neck
  roundRectPath(ctx, -18, -68, 36, 13, 6.5)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(4, -42)
  ctx.lineTo(15 + wave * 0.8, -25)
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws a complete stickman. `scale` converts local rig units to canvas pixels.
 * `time` is only used for small secondary motion such as cape flutter.
 */
export function drawStickman(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  character: Character,
  pose: Pose,
  x: number,
  groundY: number,
  facing: 1 | -1,
  scale: number,
  time = 0,
): void {
  drawShadow(ctx, x, groundY, scale, pose.lift)

  ctx.save()
  ctx.translate(x, groundY)
  ctx.scale(facing * scale, scale)
  ctx.translate(pose.px, -64 + pose.py - pose.lift)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const bodyRot = pose.bodyRot
  const torsoTop = rotateVec({ x: 0, y: -62 }, bodyRot)
  const shoulderL = rotateVec({ x: -12, y: -54 }, bodyRot)
  const shoulderR = rotateVec({ x: 12, y: -54 }, bodyRot)
  const elbowL = rotateVec(pose.elbowL, bodyRot)
  const elbowR = rotateVec(pose.elbowR, bodyRot)
  const handL = rotateVec(pose.handL, bodyRot)
  const handR = rotateVec(pose.handR, bodyRot)
  const headCenter = add(torsoTop, rotateVec({ x: 0, y: -25 }, bodyRot))
  const headAngle = bodyRot + pose.headTilt

  const hipL: Vec = { x: -7, y: 2 }
  const hipR: Vec = { x: 7, y: 2 }

  if (character.accessory === 'cape') drawCape(ctx, character, bodyRot, time)

  // Legs (back leg first, then front leg)
  limb(ctx, [hipL, pose.kneeL, pose.footL], 12.5, 7.2, character.pants)
  drawShoe(ctx, pose.footL, character.accent)
  limb(ctx, [hipR, pose.kneeR, pose.footR], 12.5, 7.2, character.pants)
  drawShoe(ctx, pose.footR, character.accent)

  // Back arm
  limb(ctx, [shoulderL, elbowL, handL], 11.5, 6.2, character.skin)
  if (character.accessory === 'sweatband') drawWristband(ctx, elbowL, handL, character.accent)
  drawHand(ctx, handL, character.skin)

  // Torso (shirt)
  limb(ctx, [{ x: 0, y: 0 }, torsoTop], 25, 18.2, character.shirt)

  if (character.accessory === 'scarf') drawScarf(ctx, character, bodyRot, time)

  // Head and hair
  ctx.save()
  ctx.translate(headCenter.x, headCenter.y)
  ctx.rotate(headAngle)
  drawHairBack(ctx, character.hair)
  ctx.beginPath()
  ctx.arc(0, 0, 23.5, 0, TAU)
  ctx.fillStyle = character.skin
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 5.5
  ctx.stroke()
  drawHairFront(ctx, character)
  drawFace(ctx, pose.expression)
  if (character.accessory === 'glasses') drawGlasses(ctx)
  ctx.restore()

  // Front arm
  limb(ctx, [shoulderR, elbowR, handR], 11.5, 6.2, character.skin)
  if (character.accessory === 'sweatband') drawWristband(ctx, elbowR, handR, character.accent)
  drawHand(ctx, handR, character.skin)

  ctx.restore()
}

/** Lightweight helper for UI thumbnails and the character editor. */
export function drawCharacterPreview(
  ctx: CanvasRenderingContext2D,
  character: Character,
  action: ActionId,
  time: number,
  width: number,
  height: number,
): void {
  ctx.clearRect(0, 0, width, height)
  const pose = getActionPose(action, time, 2)
  // Leave headroom for jumps, kicks, and tall hair so the whole character stays in frame.
  const scale = Math.min(width / 160, height / 230) * 1.02
  drawStickman(ctx, character, pose, width / 2, height - 16, 1, scale, time)
}

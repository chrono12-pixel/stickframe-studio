import { CHARACTER_BASE_SCALE, INK } from './constants'
import type { PropId } from './types'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function paint(ctx: Ctx, fill: string | null, stroke: string | null = INK, lineWidth = 4): void {
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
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

function drawPropShape(ctx: Ctx, kind: PropId): void {
  switch (kind) {
    case 'crate': {
      ctx.beginPath()
      ctx.rect(-34, -64, 68, 64)
      paint(ctx, '#b07b45')
      ctx.beginPath()
      ctx.moveTo(-34, -42)
      ctx.lineTo(34, -42)
      ctx.moveTo(-34, -21)
      ctx.lineTo(34, -21)
      ctx.moveTo(-34, -64)
      ctx.lineTo(34, 0)
      ctx.moveTo(34, -64)
      ctx.lineTo(-34, 0)
      paint(ctx, null, '#855a31', 3.5)
      ctx.beginPath()
      ctx.rect(-34, -64, 68, 64)
      paint(ctx, null, INK, 4.5)
      ctx.beginPath()
      ctx.moveTo(-28, -58)
      ctx.lineTo(28, -58)
      paint(ctx, null, 'rgba(255,236,200,0.35)', 2.5)
      break
    }
    case 'barrel': {
      rounded(ctx, -27, -76, 54, 76, 12)
      paint(ctx, '#4f7fa8')
      for (const y of [-16, -38, -60]) {
        rounded(ctx, -28, y, 56, 9, 4)
        paint(ctx, '#cfd6e0', INK, 3.5)
      }
      ctx.beginPath()
      ctx.moveTo(-16, -70)
      ctx.lineTo(-14, -8)
      paint(ctx, null, 'rgba(255,255,255,0.22)', 4)
      break
    }
    case 'chest': {
      ctx.beginPath()
      ctx.rect(-42, -38, 84, 38)
      paint(ctx, '#9a5a2e')
      ctx.beginPath()
      ctx.moveTo(-42, -38)
      ctx.quadraticCurveTo(-42, -72, 0, -72)
      ctx.quadraticCurveTo(42, -72, 42, -38)
      ctx.closePath()
      paint(ctx, '#b06a36')
      for (const x of [-28, 20]) {
        ctx.beginPath()
        ctx.rect(x, -38, 8, 38)
        paint(ctx, '#f2c14e', INK, 3.5)
      }
      ctx.beginPath()
      ctx.moveTo(-42, -38)
      ctx.lineTo(42, -38)
      paint(ctx, null, '#f2c14e', 7)
      ctx.beginPath()
      ctx.moveTo(-42, -38)
      ctx.lineTo(42, -38)
      paint(ctx, null, INK, 3.5)
      rounded(ctx, -8, -46, 16, 18, 3)
      paint(ctx, '#ffd76a', INK, 3.5)
      break
    }
    case 'cone': {
      ctx.beginPath()
      ctx.rect(-26, -9, 52, 9)
      paint(ctx, '#e2632f')
      ctx.beginPath()
      ctx.moveTo(-17, -9)
      ctx.lineTo(-8, -74)
      ctx.lineTo(8, -74)
      ctx.lineTo(17, -9)
      ctx.closePath()
      paint(ctx, '#ff7a3d')
      ctx.beginPath()
      ctx.moveTo(-13.5, -28)
      ctx.lineTo(-11, -46)
      ctx.lineTo(11, -46)
      ctx.lineTo(13.5, -28)
      ctx.closePath()
      paint(ctx, '#fff6ec', null)
      ctx.beginPath()
      ctx.moveTo(-17, -9)
      ctx.lineTo(-8, -74)
      ctx.lineTo(8, -74)
      ctx.lineTo(17, -9)
      ctx.closePath()
      paint(ctx, null, INK, 4.5)
      break
    }
    case 'ball': {
      ctx.beginPath()
      ctx.arc(0, -23, 23, 0, Math.PI * 2)
      paint(ctx, '#f7f4ee')
      ctx.beginPath()
      ctx.moveTo(0, -38)
      ctx.lineTo(8, -32)
      ctx.lineTo(5, -22)
      ctx.lineTo(-5, -22)
      ctx.lineTo(-8, -32)
      ctx.closePath()
      paint(ctx, '#22202c', null)
      for (const [x, y] of [[-16, -14], [16, -14], [0, -8]] as const) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 5, y + 3)
        ctx.lineTo(x + 3, y + 8)
        ctx.lineTo(x - 3, y + 8)
        ctx.lineTo(x - 5, y + 3)
        ctx.closePath()
        paint(ctx, '#22202c', null)
      }
      ctx.beginPath()
      ctx.arc(0, -23, 23, 0, Math.PI * 2)
      paint(ctx, null, INK, 4.5)
      break
    }
    case 'signpost': {
      ctx.beginPath()
      ctx.rect(-5, -112, 10, 112)
      paint(ctx, '#8a8f9e', INK, 4)
      ctx.save()
      ctx.translate(0, -104)
      ctx.rotate(-0.06)
      ctx.beginPath()
      ctx.moveTo(-42, -15)
      ctx.lineTo(28, -15)
      ctx.lineTo(44, 0)
      ctx.lineTo(28, 15)
      ctx.lineTo(-42, 15)
      ctx.closePath()
      paint(ctx, '#f0b23f', INK, 4.5)
      ctx.beginPath()
      ctx.moveTo(-26, 0)
      ctx.lineTo(18, 0)
      ctx.moveTo(8, -8)
      ctx.lineTo(18, 0)
      ctx.lineTo(8, 8)
      paint(ctx, null, INK, 5)
      ctx.restore()
      break
    }
    case 'streetlamp': {
      ctx.beginPath()
      ctx.rect(-14, -10, 28, 10)
      paint(ctx, '#3c4254', INK, 4)
      ctx.beginPath()
      ctx.rect(-5, -150, 10, 142)
      paint(ctx, '#4b5266', INK, 4)
      ctx.beginPath()
      ctx.moveTo(0, -148)
      ctx.quadraticCurveTo(2, -168, 30, -166)
      paint(ctx, null, INK, 9)
      ctx.beginPath()
      ctx.moveTo(0, -148)
      ctx.quadraticCurveTo(2, -168, 30, -166)
      paint(ctx, null, '#4b5266', 4.5)
      const glow = ctx.createRadialGradient(34, -156, 4, 34, -156, 62)
      glow.addColorStop(0, 'rgba(255,214,120,0.55)')
      glow.addColorStop(1, 'rgba(255,214,120,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(34, -156, 62, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(22, -168)
      ctx.lineTo(48, -168)
      ctx.lineTo(42, -152)
      ctx.lineTo(28, -152)
      ctx.closePath()
      paint(ctx, '#ffe08a', INK, 4.5)
      break
    }
    case 'bench': {
      for (const x of [-40, 34]) {
        ctx.beginPath()
        ctx.rect(x, -44, 7, 44)
        paint(ctx, '#343948', INK, 4)
      }
      for (const y of [-74, -60]) {
        rounded(ctx, -46, y, 92, 11, 4)
        paint(ctx, '#b57b45')
      }
      rounded(ctx, -48, -40, 96, 11, 4)
      paint(ctx, '#c98a50')
      ctx.beginPath()
      ctx.rect(-49, -29, 7, 29)
      ctx.rect(42, -29, 7, 29)
      paint(ctx, '#343948', INK, 4)
      break
    }
    case 'tree': {
      ctx.beginPath()
      ctx.moveTo(-10, 0)
      ctx.lineTo(-8, -64)
      ctx.lineTo(8, -64)
      ctx.lineTo(11, 0)
      ctx.closePath()
      paint(ctx, '#8a5b3a')
      ctx.beginPath()
      ctx.arc(-34, -92, 36, 0, Math.PI * 2)
      ctx.arc(30, -98, 40, 0, Math.PI * 2)
      ctx.arc(0, -136, 46, 0, Math.PI * 2)
      ctx.arc(-4, -88, 38, 0, Math.PI * 2)
      paint(ctx, '#3f9b62')
      ctx.beginPath()
      ctx.arc(-14, -138, 22, 0, Math.PI * 2)
      ctx.arc(24, -110, 16, 0, Math.PI * 2)
      paint(ctx, 'rgba(180,232,160,0.45)', null)
      break
    }
    case 'sword': {
      ctx.save()
      ctx.rotate(0.3)
      ctx.beginPath()
      ctx.moveTo(-6, -56)
      ctx.lineTo(-4, -118)
      ctx.lineTo(0, -132)
      ctx.lineTo(4, -118)
      ctx.lineTo(6, -56)
      ctx.closePath()
      paint(ctx, '#dcb271')
      ctx.beginPath()
      ctx.rect(-16, -60, 32, 9)
      paint(ctx, '#c98a50')
      rounded(ctx, -5, -24, 10, 36, 3)
      paint(ctx, '#6b4226', INK, 3.5)
      for (const y of [-42, -32]) {
        ctx.beginPath()
        ctx.moveTo(-5, y)
        ctx.lineTo(5, y)
        paint(ctx, null, '#d9a55f', 3)
      }
      ctx.beginPath()
      ctx.arc(0, -22, 7, 0, Math.PI * 2)
      paint(ctx, '#f2c14e', INK, 3.5)
      ctx.restore()
      break
    }
  }
}

/** Small preview for the prop library. Fits the prop inside the given box. */
export function drawPropPreview(ctx: Ctx, kind: PropId, time: number, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height)
  const scale = Math.min(width / 150, height / 180)
  const groundY = height - 6
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(width / 2, groundY, 30 * scale, 5 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(width / 2, groundY)
  ctx.scale(scale, scale)
  drawPropShape(ctx, kind)
  ctx.restore()
  void time
}

/** Draws a prop on stage. `size` is the clip size multiplier. */
export function drawProp(ctx: Ctx, kind: PropId, x: number, groundY: number, size: number, time = 0): void {
  const scale = CHARACTER_BASE_SCALE * 0.72 * size
  void time
  ctx.save()
  ctx.fillStyle = 'rgba(12,10,26,0.2)'
  ctx.beginPath()
  ctx.ellipse(x, groundY + 4 * scale, 42 * scale, 8 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(x, groundY)
  ctx.scale(scale, scale)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  drawPropShape(ctx, kind)
  ctx.restore()
}

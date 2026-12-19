import { GROUND_Y, STAGE_H as H, STAGE_W as W } from './constants'
import type { BackgroundId } from './types'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Stop = [number, string]

const G = GROUND_Y
const TAU = Math.PI * 2

/* ------------------------------ small drawing helpers ------------------------------ */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function linear(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stop[]): CanvasGradient {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1)
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  return gradient
}

function radial(ctx: Ctx, cx: number, cy: number, r0: number, r1: number, stops: Stop[]): CanvasGradient {
  const gradient = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1)
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  return gradient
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

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string): void {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = fill
  ctx.fill()
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0): void {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU)
  ctx.fillStyle = fill
  ctx.fill()
}

function glow(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, color], [1, 'rgba(0,0,0,0)']])
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function stars(ctx: Ctx, t: number, count: number, seed: number, maxY: number): void {
  const rnd = mulberry32(seed)
  ctx.save()
  for (let index = 0; index < count; index += 1) {
    const x = rnd() * W
    const y = rnd() * maxY
    const r = 1 + rnd() * 2.4
    const phase = rnd() * TAU
    const speed = 0.6 + rnd() * 1.8
    const alpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * speed + phase))
    ctx.globalAlpha = alpha
    ctx.fillStyle = index % 7 === 0 ? '#ffe2b0' : '#f2f4ff'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
    if (r > 2.6) {
      ctx.globalAlpha = alpha * 0.5
      ctx.fillRect(x - r * 3, y - 0.7, r * 6, 1.4)
      ctx.fillRect(x - 0.7, y - r * 3, 1.4, r * 6)
    }
  }
  ctx.restore()
}

function cloud(ctx: Ctx, x: number, y: number, scale: number, color: string, alpha: number): void {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, 94 * scale, 26 * scale, 0, 0, TAU)
  ctx.ellipse(x - 52 * scale, y + 4 * scale, 54 * scale, 20 * scale, 0, 0, TAU)
  ctx.ellipse(x + 34 * scale, y - 20 * scale, 52 * scale, 30 * scale, 0, 0, TAU)
  ctx.ellipse(x + 92 * scale, y + 2 * scale, 54 * scale, 19 * scale, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function pine(ctx: Ctx, x: number, baseY: number, scale: number, dark: string, light: string, snow?: string): void {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(scale, scale)
  rect(ctx, -11, -40, 22, 44, '#3c2c25')
  for (let tier = 0; tier < 4; tier += 1) {
    const y = -30 - tier * 92
    const half = 136 - tier * 26
    ctx.beginPath()
    ctx.moveTo(0, y - 176)
    ctx.lineTo(half, y + 24)
    ctx.quadraticCurveTo(half * 0.45, y + 4, 0, y + 18)
    ctx.quadraticCurveTo(-half * 0.45, y + 4, -half, y + 24)
    ctx.closePath()
    ctx.fillStyle = tier % 2 === 0 ? dark : light
    ctx.fill()
    if (snow) {
      ctx.beginPath()
      ctx.moveTo(0, y - 176)
      ctx.lineTo(half * 0.62, y - 58)
      ctx.quadraticCurveTo(half * 0.28, y - 76, 0, y - 54)
      ctx.quadraticCurveTo(-half * 0.28, y - 76, -half * 0.62, y - 58)
      ctx.closePath()
      ctx.fillStyle = snow
      ctx.fill()
    }
  }
  ctx.restore()
}

function roundTree(ctx: Ctx, x: number, baseY: number, scale: number, colors: string[]): void {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#513a2b'
  ctx.beginPath()
  ctx.moveTo(-24, 10)
  ctx.quadraticCurveTo(-12, -160, -16, -330)
  ctx.lineTo(18, -330)
  ctx.quadraticCurveTo(12, -160, 30, 10)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#513a2b'
  ctx.lineCap = 'round'
  ctx.lineWidth = 24
  ctx.beginPath()
  ctx.moveTo(0, -210)
  ctx.lineTo(-96, -310)
  ctx.moveTo(2, -250)
  ctx.lineTo(102, -336)
  ctx.stroke()
  const blobs: Array<[number, number, number, number]> = [
    [-120, -330, 112, 0],
    [118, -350, 118, 1],
    [0, -410, 150, 1],
    [-58, -470, 108, 2],
    [76, -490, 100, 2],
    [-10, -320, 120, 0],
    [0, -560, 80, 2],
  ]
  for (const [bx, by, br, ci] of blobs) {
    circle(ctx, bx, by, br, colors[ci % colors.length])
  }
  ctx.globalAlpha = 0.35
  circle(ctx, -72, -520, 52, '#c9efad')
  circle(ctx, 58, -566, 36, '#c9efad')
  ctx.restore()
}

function cactus(ctx: Ctx, x: number, baseY: number, scale: number): void {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(scale, scale)
  const body = '#3f7d62'
  const light = '#5c9b7b'
  const dark = '#2f614d'
  ctx.fillStyle = body
  rr(ctx, -28, -260, 56, 264, 28)
  ctx.fill()
  rr(ctx, -112, -190, 38, 100, 19)
  ctx.fill()
  rr(ctx, -112, -92, 104, 38, 19)
  ctx.fill()
  rr(ctx, 70, -220, 38, 118, 19)
  ctx.fill()
  rr(ctx, 24, -140, 84, 38, 19)
  ctx.fill()
  ctx.fillStyle = light
  rr(ctx, -20, -250, 10, 230, 5)
  ctx.fill()
  rr(ctx, -104, -182, 8, 72, 4)
  ctx.fill()
  ctx.strokeStyle = dark
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  for (let y = -220; y < 0; y += 40) {
    ctx.beginPath()
    ctx.moveTo(18, y)
    ctx.lineTo(30, y - 6)
    ctx.stroke()
  }
  ctx.restore()
}

function tinyBirds(ctx: Ctx, t: number, yBase: number, color: string, alpha: number): void {
  ctx.save()
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  const drift = (t * 14) % (W + 300)
  const birds: Array<[number, number, number]> = [
    [120 + drift * 0.5, yBase, 1],
    [230 + drift * 0.5, yBase - 46, 0.8],
    [330 + drift * 0.5, yBase + 14, 0.65],
    [1180 + drift * 0.3, yBase - 90, 0.7],
  ]
  for (const [bx, by, bs] of birds) {
    const x = ((bx % (W + 200)) + (W + 200)) % (W + 200) - 100
    const flap = Math.sin(t * 4 + bx * 0.02) * 8 * bs
    ctx.beginPath()
    ctx.moveTo(x - 20 * bs, by - flap)
    ctx.quadraticCurveTo(x - 8 * bs, by - 4 * bs, x, by + 4 * bs)
    ctx.quadraticCurveTo(x + 8 * bs, by - 4 * bs, x + 20 * bs, by - flap)
    ctx.stroke()
  }
  ctx.restore()
}

/* ------------------------------ rooftop dawn ------------------------------ */

function drawRooftopDawn(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 140, [
    [0, '#262459'],
    [0.32, '#6d3f80'],
    [0.58, '#d35f76'],
    [0.78, '#ff9a6c'],
    [1, '#ffd49b'],
  ])
  ctx.fillRect(0, 0, W, H)
  stars(ctx, t, 46, 11, 360)

  glow(ctx, 1370, 620, 460, 'rgba(255,230,170,0.55)')
  circle(ctx, 1370, 620, 128, '#fff0c4')
  circle(ctx, 1370, 620, 104, '#fff7dd')

  cloud(ctx, 260 + Math.sin(t * 0.08) * 30, 380, 1.25, '#ffd0b8', 0.36)
  cloud(ctx, 860 + Math.sin(t * 0.06 + 1) * 36, 300, 0.9, '#ffb9b0', 0.3)
  cloud(ctx, 1570 + Math.sin(t * 0.07 + 2) * 24, 450, 1.1, '#ffe0bd', 0.34)

  drawSkyline(ctx, 21, G - 6, 150, 330, '#8a4a79', '#ffd58a', 0.22, t, 0, 70)
  drawSkyline(ctx, 22, G, 110, 280, '#633263', '#ffcf7f', 0.32, t, 90, 96)
  drawSkyline(ctx, 23, G, 80, 220, '#3c2148', '#ffc56f', 0.36, t, 0, 110)

  // Rooftop floor
  ctx.fillStyle = linear(ctx, 0, G, 0, H, [[0, '#35284f'], [0.4, '#2a2040'], [1, '#1d1730']])
  ctx.fillRect(0, G, W, H - G)
  ctx.fillStyle = linear(ctx, 0, G - 4, 0, G + 14, [[0, '#ffd29a'], [0.45, '#ffb37a'], [1, '#6d4465']])
  ctx.fillRect(0, G - 4, W, 16)
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.lineWidth = 3
  for (const y of [G + 54, G + 112]) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  for (let x = -160; x < W + 300; x += 250) {
    ctx.beginPath()
    ctx.moveTo(x, G + 12)
    ctx.lineTo(x - 110, H)
    ctx.stroke()
  }
  // Sun reflection on the roof edge
  ctx.fillStyle = linear(ctx, 1050, 0, 1690, 0, [[0, 'rgba(255,200,140,0)'], [0.5, 'rgba(255,200,140,0.25)'], [1, 'rgba(255,200,140,0)']])
  ctx.fillRect(1050, G - 4, 640, 12)

  // AC unit on the left
  ctx.save()
  ctx.fillStyle = '#211a37'
  ctx.beginPath()
  ctx.ellipse(170, G + 4, 126, 16, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#44365f'
  rr(ctx, 64, G - 108, 208, 114, 14)
  ctx.fill()
  ctx.fillStyle = '#5a4a7b'
  rr(ctx, 64, G - 108, 208, 22, 11)
  ctx.fill()
  ctx.strokeStyle = '#2b2142'
  ctx.lineWidth = 5
  for (let y = G - 68; y < G - 10; y += 17) {
    ctx.beginPath()
    ctx.moveTo(92, y)
    ctx.lineTo(244, y)
    ctx.stroke()
  }
  circle(ctx, 86, G - 94, 6, '#ff9a6c')
  ctx.restore()

  // Antenna on the right
  ctx.save()
  ctx.strokeStyle = '#2a1f42'
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(1790, G)
  ctx.lineTo(1790, G - 300)
  ctx.moveTo(1744, G - 236)
  ctx.lineTo(1836, G - 236)
  ctx.moveTo(1758, G - 188)
  ctx.lineTo(1822, G - 188)
  ctx.stroke()
  const blink = 0.55 + 0.45 * Math.sin(t * 3)
  ctx.globalAlpha = blink
  glow(ctx, 1790, G - 306, 34, 'rgba(255,110,110,0.65)')
  circle(ctx, 1790, G - 306, 8, '#ff6b6b')
  ctx.restore()

  // Soft warm vignette
  ctx.fillStyle = radial(ctx, W / 2, H * 0.52, H * 0.35, H * 0.95, [[0, 'rgba(20,10,40,0)'], [1, 'rgba(20,10,40,0.32)']])
  ctx.fillRect(0, 0, W, H)
}

function drawSkyline(
  ctx: Ctx,
  seed: number,
  baseY: number,
  minH: number,
  maxH: number,
  color: string,
  windowColor: string,
  windowChance: number,
  t: number,
  startX: number,
  width: number,
): void {
  const rnd = mulberry32(seed)
  ctx.save()
  let x = startX - 30
  while (x < startX + width) {
    const bw = 48 + rnd() * 86
    const bh = minH + rnd() * (maxH - minH)
    ctx.fillStyle = color
    ctx.fillRect(x, baseY - bh, bw, bh)
    const kind = rnd()
    if (kind > 0.72) {
      ctx.fillRect(x + bw * 0.42, baseY - bh - 34, 5, 34)
      ctx.fillRect(x + bw * 0.42 - 10, baseY - bh - 24, 25, 4)
    } else if (kind > 0.45) {
      ctx.fillStyle = color
      ctx.fillRect(x + bw * 0.2, baseY - bh - 14, bw * 0.6, 14)
    }
    const cols = Math.floor((bw - 16) / 18)
    const rows = Math.floor((bh - 18) / 25)
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const lit = rnd() < windowChance
        if (!lit) continue
        const flicker = 0.55 + 0.35 * Math.sin(t * 0.9 + row * 1.7 + col * 2.3 + x * 0.01)
        ctx.globalAlpha = flicker
        ctx.fillStyle = windowColor
        ctx.fillRect(x + 10 + col * 18, baseY - bh + 14 + row * 25, 9, 13)
      }
    }
    ctx.globalAlpha = 1
    x += bw + 3 + rnd() * 7
  }
  ctx.restore()
}

/* ------------------------------ city night ------------------------------ */

function drawCityNight(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 100, [
    [0, '#040817'],
    [0.35, '#0c1538'],
    [0.68, '#20275f'],
    [0.9, '#3a3276'],
    [1, '#4b3a80'],
  ])
  ctx.fillRect(0, 0, W, H)
  stars(ctx, t, 120, 33, 560)

  glow(ctx, 1570, 200, 230, 'rgba(220,225,255,0.28)')
  circle(ctx, 1570, 200, 80, '#f6efcf')
  circle(ctx, 1596, 180, 16, 'rgba(190,188,190,0.35)')
  circle(ctx, 1544, 226, 11, 'rgba(190,188,190,0.3)')
  circle(ctx, 1548, 170, 7, 'rgba(190,188,190,0.28)')

  cloud(ctx, 420 + Math.sin(t * 0.05) * 30, 250, 1.5, '#1b2454', 0.6)
  cloud(ctx, 1040 + Math.sin(t * 0.04 + 2) * 24, 340, 1.1, '#222c60', 0.5)

  drawSkyline(ctx, 41, G - 10, 150, 330, '#182154', '#ffd66b', 0.3, t, 0, W)
  drawSkyline(ctx, 42, G, 120, 320, '#0e1436', '#ffca5c', 0.32, t, 40, 760)
  drawSkyline(ctx, 43, G, 90, 250, '#0a0f29', '#7de3ff', 0.22, t, 980, 980)

  // Street
  ctx.fillStyle = linear(ctx, 0, G, 0, H, [[0, '#161b3b'], [0.45, '#0f1430'], [1, '#080b1e']])
  ctx.fillRect(0, G, W, H - G)
  ctx.fillStyle = '#2a3260'
  ctx.fillRect(0, G - 4, W, 14)
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(0, G + 10, W, 4)
  ctx.fillStyle = 'rgba(255,214,120,0.55)'
  for (let x = 80; x < W; x += 300) {
    ctx.beginPath()
    ctx.moveTo(x, G + 92)
    ctx.lineTo(x + 130, G + 92)
    ctx.lineTo(x + 112, G + 108)
    ctx.lineTo(x - 18, G + 108)
    ctx.closePath()
    ctx.fill()
  }
  // Warm and cyan reflections
  const reflect = (x: number, w: number, color: string) => {
    ctx.fillStyle = linear(ctx, 0, G + 20, 0, H, [[0, color], [1, 'rgba(0,0,0,0)']])
    ctx.fillRect(x, G + 18, w, H - G - 18)
  }
  reflect(150, 90, 'rgba(255,190,100,0.14)')
  reflect(870, 70, 'rgba(255,190,100,0.09)')
  reflect(1670, 95, 'rgba(255,190,100,0.14)')
  reflect(1320, 60, 'rgba(110,220,255,0.10)')

  // Street lamps
  drawStreetLamp(ctx, 150, G + 26, 1, t, Math.PI)
  drawStreetLamp(ctx, 1770, G + 26, 1, t, 0)

  ctx.fillStyle = radial(ctx, W / 2, H * 0.52, H * 0.3, H * 0.95, [[0, 'rgba(5,8,30,0)'], [1, 'rgba(5,8,30,0.42)']])
  ctx.fillRect(0, 0, W, H)
}

function drawStreetLamp(ctx: Ctx, x: number, baseY: number, scale: number, t: number, armDirection: number): void {
  ctx.save()
  ctx.translate(x, baseY)
  ctx.scale(scale, scale)
  const arm = armDirection === 0 ? -1 : 1
  ctx.strokeStyle = '#080c20'
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, -330)
  ctx.quadraticCurveTo(0, -384, arm * 72, -384)
  ctx.stroke()
  const lx = arm * 82
  const ly = -374
  const flicker = 0.88 + 0.12 * Math.sin(t * 2.5 + x)
  ctx.globalAlpha = flicker
  glow(ctx, lx, ly + 10, 150, 'rgba(255,202,102,0.42)')
  ellipse(ctx, lx, ly + 4, 30, 16, '#ffd98a')
  ctx.fillStyle = '#12183a'
  rr(ctx, lx - 38, ly - 16, 76, 22, 11)
  ctx.fill()
  ctx.restore()
}

/* ------------------------------ forest ------------------------------ */

function drawForest(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 100, [
    [0, '#eaf8d7'],
    [0.36, '#b9e4c8'],
    [0.68, '#7cc7a0'],
    [1, '#5aa982'],
  ])
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 230, 120, 420, 'rgba(255,248,190,0.75)')
  circle(ctx, 230, 120, 78, '#fff7cf')

  // Sunbeams
  ctx.save()
  ctx.fillStyle = 'rgba(255,250,200,0.12)'
  for (const [a, b, c] of [[-90, 330, 430], [100, 650, 760], [310, 980, 690]] as Array<[number, number, number]>) {
    ctx.beginPath()
    ctx.moveTo(230, 100)
    ctx.lineTo(a + Math.sin(t * 0.25) * 22, G)
    ctx.lineTo(b + Math.sin(t * 0.25) * 22, G)
    ctx.closePath()
    ctx.fill()
    void c
  }
  ctx.restore()

  // Far hills
  ctx.fillStyle = '#8ccfae'
  ctx.beginPath()
  ctx.moveTo(0, 700)
  ctx.quadraticCurveTo(260, 570, 560, 690)
  ctx.quadraticCurveTo(860, 560, 1200, 700)
  ctx.quadraticCurveTo(1520, 590, 1920, 680)
  ctx.lineTo(W, G + 10)
  ctx.lineTo(0, G + 10)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#6fbb96'
  ctx.beginPath()
  ctx.moveTo(0, 760)
  ctx.quadraticCurveTo(330, 670, 680, 770)
  ctx.quadraticCurveTo(1010, 665, 1360, 775)
  ctx.quadraticCurveTo(1680, 690, W, 760)
  ctx.lineTo(W, G + 12)
  ctx.lineTo(0, G + 12)
  ctx.closePath()
  ctx.fill()

  // Background trees
  roundTree(ctx, 330, G - 10, 0.62, ['#4d9c7d', '#5eb08d', '#72c09a'])
  roundTree(ctx, 1510, G - 8, 0.72, ['#4d9c7d', '#5eb08d', '#72c09a'])
  roundTree(ctx, 1080, G - 12, 0.5, ['#4d9c7d', '#5eb08d', '#72c09a'])

  // Ground
  ctx.fillStyle = linear(ctx, 0, G - 10, 0, H, [[0, '#6fbd72'], [0.4, '#59a65f'], [1, '#3f8450']])
  ctx.beginPath()
  ctx.moveTo(0, G + 4)
  ctx.quadraticCurveTo(300, G - 18, 640, G + 2)
  ctx.quadraticCurveTo(1020, G + 20, 1360, G - 2)
  ctx.quadraticCurveTo(1660, G - 16, W, G + 6)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()

  // Soft path
  ctx.fillStyle = linear(ctx, 0, G, 0, H, [[0, 'rgba(240,213,160,0.55)'], [1, 'rgba(214,176,112,0.65)']])
  ctx.beginPath()
  ctx.moveTo(790, G + 6)
  ctx.quadraticCurveTo(900, G + 4, 1020, G + 8)
  ctx.lineTo(1430, H)
  ctx.lineTo(420, H)
  ctx.closePath()
  ctx.fill()

  // Foreground trees
  roundTree(ctx, 90, G, 1.12, ['#2f8565', '#3a9876', '#4eaa86'])
  roundTree(ctx, 1810, G, 1.24, ['#2f8565', '#3a9876', '#4eaa86'])

  // Grass tufts and flowers
  const rnd = mulberry32(51)
  ctx.lineCap = 'round'
  for (let index = 0; index < 85; index += 1) {
    const x = rnd() * W
    const y = G + 18 + rnd() * (H - G - 40)
    const h = 10 + rnd() * 18
    const sway = Math.sin(t * 1.4 + x * 0.02) * 4
    ctx.strokeStyle = index % 3 === 0 ? '#3b8250' : '#83cd7a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 2, y - h * 0.5, x + sway, y - h)
    ctx.moveTo(x + 8, y + 2)
    ctx.quadraticCurveTo(x + 12, y - h * 0.4, x + 16 + sway, y - h * 0.8)
    ctx.stroke()
  }
  for (let index = 0; index < 18; index += 1) {
    const x = 40 + rnd() * (W - 80)
    const y = G + 34 + rnd() * (H - G - 70)
    const color = index % 3 === 0 ? '#ffd166' : index % 3 === 1 ? '#ff9fb8' : '#fff5e1'
    circle(ctx, x, y, 6, color)
    circle(ctx, x, y, 2.5, '#8a5a2b')
  }

  // Fireflies
  for (let index = 0; index < 10; index += 1) {
    const x = 260 + ((index * 173 + Math.sin(t * 0.4 + index) * 60) % 1400)
    const y = 640 + ((index * 71 + Math.cos(t * 0.6 + index * 2) * 40) % 200)
    const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2 + index * 1.9))
    ctx.globalAlpha = alpha
    glow(ctx, x, y, 26, 'rgba(255,244,150,0.8)')
    circle(ctx, x, y, 4, '#fff8b8')
  }
  ctx.globalAlpha = 1
}

/* ------------------------------ dojo ------------------------------ */

function drawDojo(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G, [[0, '#fcf0d8'], [0.55, '#f4dfb9'], [1, '#e8c794']])
  ctx.fillRect(0, 0, W, H)

  // Soft paper texture bands
  ctx.fillStyle = 'rgba(122,79,44,0.035)'
  for (let x = 0; x < W; x += 96) ctx.fillRect(x, 0, 44, G)

  // Rising sun disc
  glow(ctx, 960, 450, 360, 'rgba(224,86,62,0.2)')
  circle(ctx, 960, 450, 200, '#da5740')
  ctx.strokeStyle = 'rgba(255,226,186,0.45)'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(960, 450, 172, 0, TAU)
  ctx.stroke()

  // Shoji screens left and right
  drawShoji(ctx, 0, 70, 470, G - 70, '#4e3022', '#fff6e2')
  drawShoji(ctx, 1450, 70, 470, G - 70, '#4e3022', '#fff6e2')

  // Hanging lanterns
  drawLantern(ctx, 585, 170, t)
  drawLantern(ctx, 1335, 170, -t)

  // Hanging scroll in the center top
  ctx.fillStyle = '#7a4a2e'
  rr(ctx, 872, 86, 176, 20, 10)
  ctx.fill()
  ctx.fillStyle = '#fff7e4'
  ctx.fillRect(888, 104, 144, 250)
  ctx.fillStyle = '#5a3726'
  ctx.fillRect(884, 350, 152, 12)
  ctx.strokeStyle = '#2d2430'
  ctx.lineWidth = 11
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(944, 156)
  ctx.lineTo(976, 202)
  ctx.moveTo(974, 150)
  ctx.lineTo(938, 214)
  ctx.moveTo(928, 250)
  ctx.quadraticCurveTo(960, 232, 992, 252)
  ctx.quadraticCurveTo(964, 276, 944, 300)
  ctx.moveTo(930, 292)
  ctx.quadraticCurveTo(964, 280, 996, 296)
  ctx.stroke()
  ctx.fillStyle = '#c84433'
  ctx.fillRect(966, 314, 30, 30)

  // Wooden floor
  ctx.fillStyle = linear(ctx, 0, G - 12, 0, H, [[0, '#a6653f'], [0.45, '#8d5333'], [1, '#6e3f27']])
  ctx.fillRect(0, G - 10, W, H - G + 10)
  ctx.fillStyle = 'rgba(40,20,12,0.55)'
  ctx.fillRect(0, G - 12, W, 12)
  ctx.fillStyle = 'rgba(255,220,170,0.22)'
  ctx.fillRect(0, G - 12, W, 4)

  // Tatami mat
  ctx.fillStyle = '#d3b77e'
  ctx.beginPath()
  ctx.moveTo(520, G - 4)
  ctx.lineTo(1400, G - 4)
  ctx.lineTo(1570, H)
  ctx.lineTo(350, H)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#3f2a1d'
  ctx.lineWidth = 9
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,88,44,0.22)'
  ctx.lineWidth = 3
  for (let y = G + 24; y < H; y += 28) {
    const spread = (y - G) * 0.24
    ctx.beginPath()
    ctx.moveTo(500 - spread, y)
    ctx.lineTo(1420 + spread, y)
    ctx.stroke()
  }

  // Plank seams outside the mat
  ctx.strokeStyle = 'rgba(50,25,15,0.25)'
  ctx.lineWidth = 4
  for (const y of [G + 70, G + 150]) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  ctx.fillStyle = radial(ctx, W / 2, H * 0.5, H * 0.35, H * 0.95, [[0, 'rgba(60,25,15,0)'], [1, 'rgba(60,25,15,0.30)']])
  ctx.fillRect(0, 0, W, H)
}

function drawShoji(ctx: Ctx, x: number, y: number, w: number, h: number, frame: string, panel: string): void {
  ctx.save()
  rect(ctx, x, y, w, h, frame)
  const inset = 22
  rect(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, panel)
  const cols = 3
  const rows = 7
  ctx.fillStyle = frame
  for (let c = 1; c < cols; c += 1) ctx.fillRect(x + inset + ((w - inset * 2) * c) / cols - 5, y + inset, 10, h - inset * 2)
  for (let r = 1; r < rows; r += 1) ctx.fillRect(x + inset, y + inset + ((h - inset * 2) * r) / rows - 5, w - inset * 2, 10)
  // wood grain highlights
  ctx.globalAlpha = 0.25
  ctx.fillStyle = '#c58b56'
  ctx.fillRect(x, y, w, 5)
  ctx.restore()
}

function drawLantern(ctx: Ctx, x: number, y: number, sway: number): void {
  ctx.save()
  ctx.translate(x + Math.sin(sway * 0.7) * 3, y)
  ctx.strokeStyle = '#4e3022'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(0, -y)
  ctx.lineTo(0, -48)
  ctx.stroke()
  glow(ctx, 0, 0, 160, 'rgba(255,190,90,0.38)')
  ctx.fillStyle = '#f5b447'
  ctx.beginPath()
  ctx.ellipse(0, 0, 56, 68, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(180,95,35,0.4)'
  ctx.lineWidth = 4
  for (let offset = -32; offset <= 32; offset += 16) {
    ctx.beginPath()
    ctx.ellipse(0, 0, Math.max(8, 56 - Math.abs(offset) * 0.35), 68, 0, 0, TAU)
    ctx.stroke()
    if (offset > 10) break
  }
  ctx.fillStyle = '#4e3022'
  rr(ctx, -30, -78, 60, 16, 6)
  ctx.fill()
  rr(ctx, -26, 62, 52, 14, 6)
  ctx.fill()
  ctx.restore()
}

/* ------------------------------ desert ------------------------------ */

function drawDesert(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 80, [
    [0, '#513a86'],
    [0.3, '#b5527b'],
    [0.58, '#f07866'],
    [0.8, '#ffb063'],
    [1, '#ffd18a'],
  ])
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 1330, 590, 420, 'rgba(255,225,160,0.55)')
  circle(ctx, 1330, 590, 148, '#fff0b8')
  cloud(ctx, 350 + Math.sin(t * 0.06) * 30, 250, 1.3, '#ffc1a0', 0.28)
  cloud(ctx, 960 + Math.sin(t * 0.05 + 1) * 28, 170, 0.9, '#e3a0a9', 0.24)

  // Distant dunes
  ctx.fillStyle = '#b9575a'
  ctx.beginPath()
  ctx.moveTo(0, 760)
  ctx.quadraticCurveTo(300, 640, 650, 740)
  ctx.quadraticCurveTo(980, 620, 1360, 730)
  ctx.quadraticCurveTo(1660, 650, W, 720)
  ctx.lineTo(W, G + 10)
  ctx.lineTo(0, G + 10)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#d66b4b'
  ctx.beginPath()
  ctx.moveTo(0, 800)
  ctx.quadraticCurveTo(430, 700, 820, 790)
  ctx.quadraticCurveTo(1210, 690, 1610, 780)
  ctx.quadraticCurveTo(1780, 745, W, 770)
  ctx.lineTo(W, G + 10)
  ctx.lineTo(0, G + 10)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ed9757'
  ctx.beginPath()
  ctx.moveTo(0, 840)
  ctx.quadraticCurveTo(340, 780, 720, 836)
  ctx.quadraticCurveTo(1160, 760, 1540, 836)
  ctx.quadraticCurveTo(1760, 800, W, 820)
  ctx.lineTo(W, G + 10)
  ctx.lineTo(0, G + 10)
  ctx.closePath()
  ctx.fill()

  tinyBirds(ctx, t, 300, '#5a2f4c', 0.55)

  // Sand floor
  ctx.fillStyle = linear(ctx, 0, G, 0, H, [[0, '#e6a35c'], [0.5, '#d58f50'], [1, '#bb7440']])
  ctx.beginPath()
  ctx.moveTo(0, G + 4)
  ctx.quadraticCurveTo(420, G - 16, 860, G + 2)
  ctx.quadraticCurveTo(1320, G + 18, W, G - 4)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,64,30,0.22)'
  ctx.lineWidth = 4
  for (const offset of [56, 118]) {
    ctx.beginPath()
    ctx.moveTo(0, G + offset)
    ctx.quadraticCurveTo(W * 0.3, G + offset - 18, W * 0.55, G + offset + 4)
    ctx.quadraticCurveTo(W * 0.8, G + offset + 22, W, G + offset - 6)
    ctx.stroke()
  }

  cactus(ctx, 150, G + 10, 0.95)
  cactus(ctx, 1750, G + 16, 1.08)
  // Rocks
  ellipse(ctx, 420, G + 22, 66, 26, '#a86544')
  ellipse(ctx, 440, G + 10, 42, 22, '#c47d52')
  ellipse(ctx, 1500, G + 22, 50, 20, '#a86544')
  ellipse(ctx, 1486, G + 12, 30, 16, '#c47d52')

  ctx.fillStyle = radial(ctx, W / 2, H * 0.52, H * 0.35, H * 0.95, [[0, 'rgba(80,30,40,0)'], [1, 'rgba(80,30,40,0.28)']])
  ctx.fillRect(0, 0, W, H)
}

/* ------------------------------ space ------------------------------ */

function drawSpace(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 40, [[0, '#040316'], [0.45, '#120d36'], [1, '#2a1a5d']])
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 430, 320, 520, 'rgba(110,70,220,0.25)')
  glow(ctx, 1320, 760, 560, 'rgba(45,110,220,0.2)')
  stars(ctx, t, 190, 71, G + 20)

  // Ringed planet
  ctx.save()
  ctx.translate(1510, 272)
  ctx.rotate(-0.32)
  ctx.strokeStyle = 'rgba(255,214,170,0.55)'
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.ellipse(0, 0, 258, 66, 0, Math.PI, TAU)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,238,210,0.4)'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.ellipse(0, 0, 288, 78, 0, Math.PI, TAU)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.arc(1510, 272, 132, 0, TAU)
  ctx.clip()
  ctx.fillStyle = linear(ctx, 1378, 140, 1642, 404, [[0, '#ffc28a'], [0.5, '#e47a86'], [1, '#8d4d9d']])
  ctx.fillRect(1370, 130, 290, 290)
  ctx.fillStyle = 'rgba(255,236,200,0.28)'
  rr(ctx, 1360, 228, 310, 20, 10)
  ctx.fill()
  ctx.fillStyle = 'rgba(90,40,120,0.28)'
  rr(ctx, 1360, 304, 310, 28, 14)
  ctx.fill()
  rr(ctx, 1360, 350, 310, 14, 7)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.translate(1510, 272)
  ctx.rotate(-0.32)
  ctx.strokeStyle = 'rgba(255,226,188,0.9)'
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.ellipse(0, 0, 258, 66, 0, 0, Math.PI)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,244,224,0.55)'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.ellipse(0, 0, 288, 78, 0, 0, Math.PI)
  ctx.stroke()
  ctx.restore()

  // Small moon
  circle(ctx, 330, 232, 52, '#c8cff4')
  circle(ctx, 312, 218, 12, 'rgba(120,130,190,0.45)')
  circle(ctx, 350, 248, 9, 'rgba(120,130,190,0.4)')
  circle(ctx, 338, 208, 6, 'rgba(120,130,190,0.35)')

  // Shooting star
  const cycle = (t * 0.22) % 1
  if (cycle < 0.18) {
    const u = cycle / 0.18
    const sx = 360 + u * 520
    const sy = 80 + u * 220
    ctx.strokeStyle = linear(ctx, sx - 150, sy - 64, sx, sy, [[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.9)']])
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(sx - 150, sy - 64)
    ctx.lineTo(sx, sy)
    ctx.stroke()
  }

  // Moonscape
  ctx.fillStyle = linear(ctx, 0, G - 30, 0, H, [[0, '#3c376c'], [0.35, '#2c2853'], [1, '#18152f']])
  ctx.beginPath()
  ctx.moveTo(0, G + 2)
  ctx.quadraticCurveTo(260, G - 44, 560, G - 6)
  ctx.quadraticCurveTo(820, G - 38, 1120, G + 2)
  ctx.quadraticCurveTo(1480, G - 32, W, G + 2)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(180,176,255,0.2)'
  ctx.fillRect(0, G - 2, W, 5)

  const craters: Array<[number, number, number, number]> = [
    [260, G + 88, 110, 26],
    [1600, G + 78, 130, 30],
    [980, G + 130, 74, 18],
    [560, G + 142, 44, 11],
  ]
  for (const [cx, cy, rx, ry] of craters) {
    ellipse(ctx, cx, cy, rx, ry, '#211e42')
    ctx.strokeStyle = 'rgba(132,124,200,0.5)'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95)
    ctx.stroke()
  }
  // Distant base lights
  circle(ctx, 1720, G - 56, 6, '#ff8b6b')
  ctx.fillStyle = '#cfd4ff'
  ctx.fillRect(1712, G - 58, 16, 14)
  ctx.fillStyle = 'rgba(255,140,110,0.25)'
  ctx.fillRect(1712, G - 44, 16, 80)
}

/* ------------------------------ beach ------------------------------ */

function drawBeach(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 40, [[0, '#55bff0'], [0.42, '#9fe4fa'], [0.68, '#fff0c5'], [1, '#ffe4b0']])
  ctx.fillRect(0, 0, W, H)
  glow(ctx, 1480, 290, 330, 'rgba(255,244,180,0.7)')
  circle(ctx, 1480, 290, 98, '#fff5c2')

  cloud(ctx, 300 + Math.sin(t * 0.1) * 24, 235, 1.25, '#ffffff', 0.92)
  cloud(ctx, 850 + Math.sin(t * 0.08 + 1) * 30, 170, 0.85, '#ffffff', 0.78)
  cloud(ctx, 1190 + Math.sin(t * 0.09 + 2) * 20, 380, 0.7, '#ffffff', 0.6)
  tinyBirds(ctx, t, 330, '#2c5c77', 0.6)

  // Sea
  const seaTop = 640
  ctx.fillStyle = linear(ctx, 0, seaTop, 0, G + 20, [[0, '#2b8fc7'], [0.45, '#43b6d8'], [1, '#8be3e2']])
  ctx.fillRect(0, seaTop, W, G - seaTop + 20)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(0, seaTop, W, 6)

  // Distant island
  ctx.fillStyle = '#4a9a9e'
  ctx.beginPath()
  ctx.moveTo(150, seaTop + 2)
  ctx.quadraticCurveTo(260, seaTop - 70, 390, seaTop - 26)
  ctx.quadraticCurveTo(480, seaTop - 56, 600, seaTop + 2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#3f868d'
  ctx.beginPath()
  ctx.moveTo(190, seaTop + 2)
  ctx.quadraticCurveTo(270, seaTop - 42, 360, seaTop - 12)
  ctx.quadraticCurveTo(430, seaTop - 32, 520, seaTop + 2)
  ctx.closePath()
  ctx.fill()

  // Wave glints
  const rnd = mulberry32(88)
  ctx.lineCap = 'round'
  for (let index = 0; index < 60; index += 1) {
    const y = seaTop + 24 + rnd() * (G - seaTop - 30)
    const depth = (y - seaTop) / (G - seaTop)
    const x = ((rnd() * (W + 160) + Math.sin(t * 0.6 + index) * 26 + t * (10 + depth * 20)) % (W + 160)) - 80
    const len = 16 + depth * 60 + rnd() * 30
    ctx.strokeStyle = `rgba(255,255,255,${0.22 + depth * 0.38})`
    ctx.lineWidth = 3 + depth * 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + len / 2, y - 5 - 4 * Math.sin(t * 2 + index), x + len, y)
    ctx.stroke()
  }

  // Shoreline and sand
  ctx.fillStyle = linear(ctx, 0, G - 4, 0, H, [[0, '#c9a26a'], [0.12, '#f0d192'], [0.5, '#f6dca2'], [1, '#eac07c']])
  ctx.beginPath()
  ctx.moveTo(0, G - 10)
  ctx.quadraticCurveTo(360, G - 6, 760, G + 4)
  ctx.quadraticCurveTo(1160, G + 12, 1550, G - 2)
  ctx.quadraticCurveTo(1760, G - 8, W, G - 4)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.moveTo(0, G - 8)
  ctx.quadraticCurveTo(360, G - 4, 760, G + 6)
  ctx.quadraticCurveTo(1160, G + 14, 1550, G)
  ctx.quadraticCurveTo(1760, G - 6, W, G - 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,84,46,0.14)'
  ctx.lineWidth = 4
  for (const offset of [64, 126]) {
    ctx.beginPath()
    ctx.moveTo(0, G + offset)
    ctx.quadraticCurveTo(W * 0.25, G + offset - 14, W * 0.5, G + offset + 6)
    ctx.quadraticCurveTo(W * 0.76, G + offset + 24, W, G + offset - 4)
    ctx.stroke()
  }

  // Starfish
  drawStarfish(ctx, 290, G + 96, 1)
  drawStarfish(ctx, 1640, G + 118, 0.75)
  // Shells
  ellipse(ctx, 1260, G + 138, 20, 13, '#fff0e3')
  ellipse(ctx, 1300, G + 150, 13, 9, '#ffd7c2')
  ellipse(ctx, 520, G + 70, 16, 10, '#fff0e3')

  // Palm tree on the right
  ctx.save()
  ctx.translate(1790, G + 10)
  const sway = Math.sin(t * 0.8) * 0.035
  ctx.strokeStyle = '#855230'
  ctx.lineWidth = 34
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-20, -240, -110, -452)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,205,140,0.3)'
  ctx.lineWidth = 6
  for (let i = 0; i < 8; i += 1) {
    const u = i / 8
    const x = -20 * (1 - u) * u * 2 - 110 * u * u
    const y = -240 * (1 - u) * u * 2 - 452 * u * u
    ctx.beginPath()
    ctx.moveTo(x - 13, y)
    ctx.lineTo(x + 13, y - 8)
    ctx.stroke()
  }
  ctx.translate(-110, -452)
  ctx.rotate(sway)
  ctx.strokeStyle = '#8c5a34'
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-14, -18)
  ctx.moveTo(6, 0)
  ctx.lineTo(18, -16)
  ctx.stroke()
  for (const [angle, len, bend] of [[-2.9, 230, -80], [-2.3, 250, -70], [-1.55, 240, -40], [-0.75, 240, 40], [-0.1, 220, 78], [2.55, 180, 70]] as Array<[number, number, number]>) {
    ctx.save()
    ctx.rotate(angle)
    const g = ctx.createLinearGradient(0, 0, len, 0)
    g.addColorStop(0, '#2f8d5e')
    g.addColorStop(1, '#58b779')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(len * 0.45, bend * 0.8 - 44, len, bend)
    ctx.quadraticCurveTo(len * 0.5, bend * 0.4 + 34, 0, 14)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,80,50,0.45)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, 4)
    ctx.quadraticCurveTo(len * 0.5, bend * 0.5 - 10, len * 0.95, bend)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  ctx.fillStyle = radial(ctx, W / 2, H * 0.5, H * 0.4, H * 0.95, [[0, 'rgba(20,70,90,0)'], [1, 'rgba(20,70,90,0.22)']])
  ctx.fillRect(0, 0, W, H)
}

function drawStarfish(ctx: Ctx, x: number, y: number, scale: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.3)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#ff8a5c'
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? 34 : 15
    const angle = (i / 10) * TAU - Math.PI / 2
    const px = Math.cos(angle) * radius
    const py = Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255,220,170,0.7)'
  for (const [dx, dy] of [[0, 0], [0, -18], [16, 6], [-16, 6], [9, -10], [-9, -10]] as Array<[number, number]>) circle(ctx, dx, dy, 3, 'rgba(255,225,180,0.8)')
  ctx.restore()
}

/* ------------------------------ snow peaks ------------------------------ */

function drawSnow(ctx: Ctx, t: number): void {
  ctx.fillStyle = linear(ctx, 0, 0, 0, G + 60, [[0, '#122243'], [0.4, '#34558b'], [0.72, '#86add6'], [1, '#d7e9fb']])
  ctx.fillRect(0, 0, W, H)
  stars(ctx, t, 46, 101, 300)
  glow(ctx, 1510, 200, 200, 'rgba(225,238,255,0.36)')
  circle(ctx, 1510, 200, 68, '#f2f6ff')
  circle(ctx, 1486, 182, 13, 'rgba(190,205,230,0.45)')
  circle(ctx, 1532, 222, 9, 'rgba(190,205,230,0.4)')

  // Mountain peaks (back to front)
  drawPeak(ctx, 260, G + 10, 760, 520, '#5f7dab', '#eef6ff')
  drawPeak(ctx, 880, G + 10, 940, 620, '#52719f', '#f4f9ff')
  drawPeak(ctx, 1510, G + 10, 780, 540, '#5b79a7', '#edf5ff')
  drawPeak(ctx, 1870, G + 10, 560, 480, '#4d6c99', '#edf5ff')

  // Foothills
  ctx.fillStyle = '#456594'
  ctx.beginPath()
  ctx.moveTo(0, 820)
  ctx.quadraticCurveTo(320, 720, 640, 810)
  ctx.quadraticCurveTo(980, 720, 1320, 820)
  ctx.quadraticCurveTo(1640, 740, W, 800)
  ctx.lineTo(W, G + 20)
  ctx.lineTo(0, G + 20)
  ctx.closePath()
  ctx.fill()

  // Pines
  pine(ctx, 410, G - 4, 0.64, '#2c4c5d', '#386073', '#dcebf9')
  pine(ctx, 1180, G - 8, 0.56, '#2c4c5d', '#386073', '#dcebf9')
  pine(ctx, 1500, G - 2, 0.78, '#274555', '#355c70', '#e5f2fd')
  pine(ctx, 140, G + 6, 1.04, '#223f50', '#30566a', '#e8f3fe')
  pine(ctx, 1820, G + 8, 1.12, '#223f50', '#30566a', '#e8f3fe')

  // Snow ground
  ctx.fillStyle = linear(ctx, 0, G - 14, 0, H, [[0, '#f2f8ff'], [0.45, '#dceafa'], [1, '#bfd5ec']])
  ctx.beginPath()
  ctx.moveTo(0, G + 6)
  ctx.quadraticCurveTo(300, G - 24, 620, G + 2)
  ctx.quadraticCurveTo(980, G + 20, 1340, G - 6)
  ctx.quadraticCurveTo(1680, G - 24, W, G + 6)
  ctx.lineTo(W, H)
  ctx.lineTo(0, H)
  ctx.closePath()
  ctx.fill()
  // Drift shadows
  ctx.fillStyle = 'rgba(130,165,205,0.28)'
  ellipse(ctx, 300, G + 96, 190, 24, 'rgba(130,165,205,0.28)')
  ellipse(ctx, 960, G + 150, 260, 28, 'rgba(130,165,205,0.22)')
  ellipse(ctx, 1630, G + 104, 200, 24, 'rgba(130,165,205,0.26)')
  // Snow mounds
  ellipse(ctx, 620, G + 22, 150, 26, '#f8fbff')
  ellipse(ctx, 1280, G + 30, 180, 28, '#f8fbff')

  // Falling snow
  const rnd = mulberry32(303)
  ctx.save()
  for (let index = 0; index < 95; index += 1) {
    const bx = rnd() * W
    const speed = 34 + rnd() * 70
    const start = rnd() * (H + 60)
    const r = 2 + rnd() * 4
    const phase = rnd() * TAU
    const y = ((start + t * speed) % (H + 60)) - 30
    const x = bx + Math.sin(t * 0.9 + phase) * 22 + Math.sin(t * 0.3 + phase * 2) * 14
    ctx.globalAlpha = 0.55 + 0.35 * rnd()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  ctx.restore()

  ctx.fillStyle = radial(ctx, W / 2, H * 0.5, H * 0.4, H * 0.95, [[0, 'rgba(20,45,85,0)'], [1, 'rgba(20,45,85,0.25)']])
  ctx.fillRect(0, 0, W, H)
}

function drawPeak(ctx: Ctx, cx: number, baseY: number, width: number, height: number, color: string, snow: string): void {
  const half = width / 2
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx - half, baseY)
  ctx.lineTo(cx - width * 0.18, baseY - height * 0.52)
  ctx.lineTo(cx - width * 0.06, baseY - height * 0.44)
  ctx.lineTo(cx, baseY - height)
  ctx.lineTo(cx + width * 0.14, baseY - height * 0.5)
  ctx.lineTo(cx + width * 0.22, baseY - height * 0.56)
  ctx.lineTo(cx + half, baseY)
  ctx.closePath()
  ctx.fill()
  // Shaded right face
  ctx.fillStyle = 'rgba(25,45,85,0.22)'
  ctx.beginPath()
  ctx.moveTo(cx, baseY - height)
  ctx.lineTo(cx + width * 0.14, baseY - height * 0.5)
  ctx.lineTo(cx + width * 0.22, baseY - height * 0.56)
  ctx.lineTo(cx + half, baseY)
  ctx.lineTo(cx + width * 0.04, baseY)
  ctx.closePath()
  ctx.fill()
  // Snow cap
  ctx.fillStyle = snow
  ctx.beginPath()
  ctx.moveTo(cx, baseY - height)
  ctx.lineTo(cx + width * 0.095, baseY - height * 0.68)
  ctx.lineTo(cx + width * 0.035, baseY - height * 0.62)
  ctx.lineTo(cx - width * 0.005, baseY - height * 0.74)
  ctx.lineTo(cx - width * 0.045, baseY - height * 0.63)
  ctx.lineTo(cx - width * 0.115, baseY - height * 0.69)
  ctx.closePath()
  ctx.fill()
}

/* ------------------------------ public API ------------------------------ */

export function drawBackground(ctx: Ctx, id: BackgroundId, time: number): void {
  ctx.save()
  switch (id) {
    case 'rooftop-dawn':
      drawRooftopDawn(ctx, time)
      break
    case 'city-night':
      drawCityNight(ctx, time)
      break
    case 'forest':
      drawForest(ctx, time)
      break
    case 'dojo':
      drawDojo(ctx, time)
      break
    case 'desert':
      drawDesert(ctx, time)
      break
    case 'space':
      drawSpace(ctx, time)
      break
    case 'beach':
      drawBeach(ctx, time)
      break
    case 'snow':
      drawSnow(ctx, time)
      break
  }
  ctx.restore()
}

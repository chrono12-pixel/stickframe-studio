import type { ActionId, ActorClip } from './types'

export type Expression = 'neutral' | 'happy' | 'angry' | 'surprised' | 'pain'

export interface Vec {
  x: number
  y: number
}

/**
 * A pose is defined in stickman-local units. The pelvis is the origin.
 * Arm points live in torso space and rotate with bodyRot. Leg points are
 * relative to the pelvis and stay upright. Y points down.
 */
export interface Pose {
  px: number
  py: number
  lift: number
  bodyRot: number
  headTilt: number
  expression: Expression
  elbowL: Vec
  handL: Vec
  elbowR: Vec
  handR: Vec
  kneeL: Vec
  footL: Vec
  kneeR: Vec
  footR: Vec
}

const TAU = Math.PI * 2

export const STANDING: Pose = {
  px: 0,
  py: 0,
  lift: 0,
  bodyRot: 0,
  headTilt: 0,
  expression: 'neutral',
  elbowL: { x: -21, y: -25 },
  handL: { x: -23, y: 3 },
  elbowR: { x: 21, y: -25 },
  handR: { x: 23, y: 3 },
  kneeL: { x: -10, y: 33 },
  footL: { x: -13, y: 64 },
  kneeR: { x: 10, y: 33 },
  footR: { x: 13, y: 64 },
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u
}

function smooth(u: number): number {
  const c = clamp01(u)
  return c * c * (3 - 2 * c)
}

function lerpVec(a: Vec, b: Vec, u: number): Vec {
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }
}

function lerpPose(a: Pose, b: Pose, u: number): Pose {
  return {
    px: lerp(a.px, b.px, u),
    py: lerp(a.py, b.py, u),
    lift: lerp(a.lift, b.lift, u),
    bodyRot: lerp(a.bodyRot, b.bodyRot, u),
    headTilt: lerp(a.headTilt, b.headTilt, u),
    expression: u < 0.5 ? a.expression : b.expression,
    elbowL: lerpVec(a.elbowL, b.elbowL, u),
    handL: lerpVec(a.handL, b.handL, u),
    elbowR: lerpVec(a.elbowR, b.elbowR, u),
    handR: lerpVec(a.handR, b.handR, u),
    kneeL: lerpVec(a.kneeL, b.kneeL, u),
    footL: lerpVec(a.footL, b.footL, u),
    kneeR: lerpVec(a.kneeR, b.kneeR, u),
    footR: lerpVec(a.footR, b.footR, u),
  }
}

function pose(overrides: Partial<Pose>): Pose {
  return { ...STANDING, ...overrides }
}

interface PoseKey {
  p: number
  value: Pose
}

function sampleKeys(keys: PoseKey[], p: number): Pose {
  if (p <= keys[0].p) return keys[0].value
  for (let index = 1; index < keys.length; index += 1) {
    const next = keys[index]
    const previous = keys[index - 1]
    if (p <= next.p) {
      const span = next.p - previous.p || 1
      return lerpPose(previous.value, next.value, smooth((p - previous.p) / span))
    }
  }
  return keys[keys.length - 1].value
}

/* ------------------------------ individual actions ------------------------------ */

function idlePose(t: number): Pose {
  const w = Math.sin((t / 2.6) * TAU)
  const w2 = Math.sin((t / 2.6) * TAU - 0.7)
  return pose({
    py: 0.7 * w,
    bodyRot: 0.018 * w,
    headTilt: 0.03 * w2,
    handL: { x: -23 - 1.6 * w, y: 3 + 1.2 * w2 },
    handR: { x: 23 + 1.6 * w, y: 3 + 1.2 * w2 },
    elbowL: { x: -21 - 0.8 * w, y: -25 },
    elbowR: { x: 21 + 0.8 * w, y: -25 },
  })
}

function walkPose(t: number): Pose {
  const ph = (t / 0.8) * TAU
  const sw = Math.sin(ph)
  const cw = Math.cos(ph)
  const py = 1.2 + 2 * Math.abs(sw)
  const ground = 64 - py
  const footR = { x: 4 + 28 * sw, y: ground - 15 * Math.max(0, cw) }
  const footL = { x: 4 - 28 * sw, y: ground - 15 * Math.max(0, -cw) }
  return pose({
    py,
    bodyRot: 0.07 + 0.015 * Math.cos(2 * ph),
    headTilt: -0.02 * sw,
    footR,
    footL,
    kneeR: { x: (6 + footR.x) / 2 + 9, y: (3 + footR.y) / 2 - 1 - 2 * Math.max(0, cw) },
    kneeL: { x: (-6 + footL.x) / 2 + 9, y: (3 + footL.y) / 2 - 1 - 2 * Math.max(0, -cw) },
    handR: { x: 14 - 24 * sw, y: 3 - 5 * Math.abs(sw) },
    handL: { x: -14 + 24 * sw, y: 3 - 5 * Math.abs(sw) },
    elbowR: { x: 18 - 10 * sw, y: -27 },
    elbowL: { x: -18 + 10 * sw, y: -27 },
  })
}

function runPose(t: number): Pose {
  const ph = (t / 0.48) * TAU
  const sw = Math.sin(ph)
  const cw = Math.cos(ph)
  const py = 2.2 + 1.6 * Math.abs(sw)
  const lift = 5 * Math.abs(Math.sin(2 * ph))
  const ground = 64 - py
  const footR = { x: 6 + 40 * sw, y: ground - 24 * Math.max(0, cw) }
  const footL = { x: 6 - 40 * sw, y: ground - 24 * Math.max(0, -cw) }
  return pose({
    py,
    lift,
    bodyRot: 0.3 + 0.03 * Math.cos(2 * ph),
    headTilt: -0.06 * sw,
    expression: 'angry',
    footR,
    footL,
    kneeR: { x: (7 + footR.x) / 2 + 13 + 4 * Math.max(0, -cw), y: (3 + footR.y) / 2 - 3 - 5 * Math.max(0, cw) },
    kneeL: { x: (-7 + footL.x) / 2 + 13 + 4 * Math.max(0, cw), y: (3 + footL.y) / 2 - 3 - 5 * Math.max(0, -cw) },
    handR: { x: 16 - 30 * sw, y: -8 - 6 * Math.abs(sw) },
    handL: { x: -16 + 30 * sw, y: -8 - 6 * Math.abs(sw) },
    elbowR: { x: 10 - 10 * sw, y: -27 },
    elbowL: { x: -10 + 10 * sw, y: -27 },
  })
}

const JUMP_KEYS: PoseKey[] = [
  { p: 0, value: STANDING },
  {
    p: 0.14,
    value: pose({
      py: 14,
      bodyRot: 0.18,
      headTilt: 0.05,
      expression: 'angry',
      elbowR: { x: 2, y: -30 },
      handR: { x: -8, y: -2 },
      elbowL: { x: -20, y: -28 },
      handL: { x: -24, y: 2 },
      kneeR: { x: 18, y: 31 },
      footR: { x: 16, y: 50 },
      kneeL: { x: -18, y: 31 },
      footL: { x: -16, y: 50 },
    }),
  },
  {
    p: 0.32,
    value: pose({
      lift: 46,
      bodyRot: 0.06,
      expression: 'surprised',
      elbowR: { x: 24, y: -38 },
      handR: { x: 27, y: -76 },
      elbowL: { x: -24, y: -37 },
      handL: { x: -27, y: -74 },
      kneeR: { x: 12, y: 33 },
      footR: { x: 11, y: 63 },
      kneeL: { x: -10, y: 32 },
      footL: { x: -11, y: 62 },
    }),
  },
  {
    p: 0.5,
    value: pose({
      lift: 108,
      bodyRot: 0.02,
      headTilt: -0.05,
      expression: 'surprised',
      elbowR: { x: 22, y: -34 },
      handR: { x: 34, y: -48 },
      elbowL: { x: -22, y: -34 },
      handL: { x: -33, y: -50 },
      kneeR: { x: 24, y: 25 },
      footR: { x: 18, y: 47 },
      kneeL: { x: 10, y: 28 },
      footL: { x: 0, y: 54 },
    }),
  },
  {
    p: 0.68,
    value: pose({
      lift: 68,
      bodyRot: 0.04,
      expression: 'surprised',
      elbowR: { x: 24, y: -38 },
      handR: { x: 36, y: -36 },
      elbowL: { x: -24, y: -38 },
      handL: { x: -35, y: -40 },
      kneeR: { x: 14, y: 33 },
      footR: { x: 16, y: 64 },
      kneeL: { x: -6, y: 31 },
      footL: { x: -8, y: 60 },
    }),
  },
  {
    p: 0.86,
    value: pose({
      py: 12,
      bodyRot: 0.2,
      headTilt: 0.06,
      expression: 'angry',
      elbowR: { x: 24, y: -32 },
      handR: { x: 36, y: -12 },
      elbowL: { x: -22, y: -32 },
      handL: { x: -30, y: -16 },
      kneeR: { x: 18, y: 31 },
      footR: { x: 16, y: 52 },
      kneeL: { x: -18, y: 31 },
      footL: { x: -16, y: 52 },
    }),
  },
  { p: 1, value: STANDING },
]

function jumpPose(t: number, duration: number): Pose {
  return sampleKeys(JUMP_KEYS, clamp01(t / Math.max(0.01, duration)))
}

function guardPose(extra: Partial<Pose> = {}): Pose {
  return pose({
    py: 5,
    bodyRot: 0.06,
    headTilt: 0.03,
    expression: 'angry',
    kneeL: { x: -12, y: 32 },
    footL: { x: -16, y: 59 },
    kneeR: { x: 12, y: 32 },
    footR: { x: 16, y: 59 },
    elbowR: { x: 18, y: -40 },
    handR: { x: 18, y: -36 },
    elbowL: { x: -8, y: -38 },
    handL: { x: -2, y: -32 },
    ...extra,
  })
}

const PUNCH_KEYS: PoseKey[] = [
  { p: 0, value: guardPose() },
  {
    p: 0.2,
    value: guardPose({
      px: -5,
      py: 6,
      bodyRot: -0.06,
      elbowR: { x: 0, y: -42 },
      handR: { x: 8, y: -36 },
      elbowL: { x: 0, y: -40 },
      handL: { x: 16, y: -36 },
      footL: { x: -16, y: 58 },
      footR: { x: 16, y: 58 },
    }),
  },
  {
    p: 0.42,
    value: guardPose({
      px: 11,
      py: 3,
      bodyRot: 0.26,
      headTilt: -0.05,
      handR: { x: 64, y: -48 },
      elbowR: { x: 36, y: -48 },
      handL: { x: -4, y: -24 },
      elbowL: { x: -16, y: -34 },
      footR: { x: 28, y: 61 },
      kneeR: { x: 24, y: 32 },
      footL: { x: -18, y: 61 },
      kneeL: { x: -14, y: 32 },
    }),
  },
  {
    p: 0.54,
    value: guardPose({
      px: 12,
      py: 3,
      bodyRot: 0.28,
      headTilt: -0.05,
      handR: { x: 66, y: -48 },
      elbowR: { x: 37, y: -48 },
      handL: { x: -4, y: -24 },
      elbowL: { x: -16, y: -34 },
      footR: { x: 28, y: 61 },
      kneeR: { x: 24, y: 32 },
      footL: { x: -18, y: 61 },
      kneeL: { x: -14, y: 32 },
    }),
  },
  {
    p: 0.76,
    value: guardPose({
      px: 4,
      py: 4,
      bodyRot: 0.12,
      handR: { x: 30, y: -40 },
      elbowR: { x: 22, y: -40 },
      handL: { x: -2, y: -30 },
    }),
  },
  { p: 0.9, value: guardPose() },
  { p: 1, value: guardPose() },
]

function punchPose(t: number): Pose {
  const p = (t % 0.68) / 0.68
  return sampleKeys(PUNCH_KEYS, p)
}

const KICK_KEYS: PoseKey[] = [
  { p: 0, value: guardPose() },
  {
    p: 0.18,
    value: guardPose({
      px: -3,
      py: 4,
      bodyRot: -0.08,
      elbowR: { x: 16, y: -40 },
      handR: { x: 16, y: -36 },
      elbowL: { x: -6, y: -38 },
      handL: { x: 0, y: -32 },
      kneeR: { x: 20, y: 14 },
      footR: { x: 14, y: 36 },
      kneeL: { x: -12, y: 33 },
      footL: { x: -16, y: 60 },
    }),
  },
  {
    p: 0.4,
    value: guardPose({
      px: 8,
      py: 2,
      bodyRot: -0.3,
      headTilt: 0.08,
      elbowR: { x: -10, y: -38 },
      handR: { x: -18, y: -28 },
      elbowL: { x: 8, y: -40 },
      handL: { x: 30, y: -34 },
      kneeR: { x: 34, y: 22 },
      footR: { x: 72, y: 28 },
      kneeL: { x: -12, y: 32 },
      footL: { x: -12, y: 62 },
    }),
  },
  {
    p: 0.53,
    value: guardPose({
      px: 9,
      py: 2,
      bodyRot: -0.32,
      headTilt: 0.08,
      elbowR: { x: -10, y: -38 },
      handR: { x: -18, y: -28 },
      elbowL: { x: 8, y: -40 },
      handL: { x: 30, y: -34 },
      kneeR: { x: 36, y: 22 },
      footR: { x: 75, y: 28 },
      kneeL: { x: -12, y: 32 },
      footL: { x: -12, y: 62 },
    }),
  },
  {
    p: 0.74,
    value: guardPose({
      px: 3,
      py: 4,
      bodyRot: -0.1,
      elbowR: { x: 14, y: -38 },
      handR: { x: 12, y: -30 },
      handL: { x: 8, y: -32 },
      kneeR: { x: 22, y: 25 },
      footR: { x: 22, y: 52 },
      kneeL: { x: -12, y: 32 },
      footL: { x: -14, y: 60 },
    }),
  },
  { p: 0.9, value: guardPose() },
  { p: 1, value: guardPose() },
]

function kickPose(t: number): Pose {
  const p = (t % 0.76) / 0.76
  return sampleKeys(KICK_KEYS, p)
}

function blockPose(t: number): Pose {
  const breathe = Math.sin((t / 1.15) * TAU)
  const tr = Math.sin(t * 29) * 0.7
  return pose({
    px: tr * 0.5,
    py: 7 + 0.7 * breathe,
    bodyRot: 0.08 + 0.01 * breathe,
    headTilt: 0.04,
    expression: 'angry',
    kneeL: { x: -14, y: 32 },
    footL: { x: -17, y: 57 - 0.7 * breathe },
    kneeR: { x: 14, y: 32 },
    footR: { x: 17, y: 57 - 0.7 * breathe },
    elbowR: { x: 20 + tr * 0.5, y: -33 },
    handR: { x: 28 + tr, y: -54 + tr * 0.4 },
    elbowL: { x: 2 + tr * 0.4, y: -35 },
    handL: { x: 20 + tr, y: -47 + tr * 0.4 },
  })
}

const HIT_KEYS: PoseKey[] = [
  { p: 0, value: STANDING },
  {
    p: 0.18,
    value: pose({
      px: -14,
      py: 4,
      bodyRot: -0.36,
      headTilt: -0.22,
      expression: 'pain',
      elbowR: { x: 22, y: -34 },
      handR: { x: 38, y: -56 },
      elbowL: { x: -24, y: -34 },
      handL: { x: -36, y: -44 },
      kneeR: { x: 16, y: 32 },
      footR: { x: 22, y: 60 },
      kneeL: { x: -12, y: 32 },
      footL: { x: -18, y: 60 },
    }),
  },
  {
    p: 0.52,
    value: pose({
      px: -9,
      py: 7,
      bodyRot: -0.14,
      headTilt: -0.08,
      expression: 'pain',
      elbowR: { x: 18, y: -30 },
      handR: { x: 28, y: -24 },
      elbowL: { x: -20, y: -30 },
      handL: { x: -28, y: -18 },
      kneeR: { x: 14, y: 32 },
      footR: { x: 20, y: 57 },
      kneeL: { x: -12, y: 32 },
      footL: { x: -16, y: 57 },
    }),
  },
  {
    p: 0.82,
    value: pose({
      px: -3,
      py: 2,
      bodyRot: 0.03,
      headTilt: 0.02,
      expression: 'neutral',
      elbowR: { x: 20, y: -27 },
      handR: { x: 22, y: -6 },
      elbowL: { x: -21, y: -27 },
      handL: { x: -23, y: -7 },
    }),
  },
  { p: 1, value: STANDING },
]

function hitPose(t: number, duration: number): Pose {
  const p = clamp01(t / Math.max(0.01, duration))
  return sampleKeys(HIT_KEYS, p)
}

const FALL_KEYS: PoseKey[] = [
  {
    p: 0,
    value: pose({
      py: 3,
      bodyRot: 0.05,
      expression: 'pain',
      elbowR: { x: 20, y: -32 },
      handR: { x: 30, y: -30 },
      elbowL: { x: -22, y: -32 },
      handL: { x: -32, y: -26 },
      footR: { x: 16, y: 61 },
      kneeR: { x: 14, y: 32 },
      footL: { x: -16, y: 61 },
      kneeL: { x: -14, y: 32 },
    }),
  },
  {
    p: 0.16,
    value: pose({
      px: -6,
      py: 12,
      bodyRot: -0.28,
      headTilt: -0.1,
      expression: 'pain',
      elbowR: { x: 20, y: -32 },
      handR: { x: 32, y: -28 },
      elbowL: { x: -22, y: -32 },
      handL: { x: -34, y: -24 },
      kneeR: { x: 18, y: 31 },
      footR: { x: 16, y: 52 },
      kneeL: { x: -18, y: 31 },
      footL: { x: -16, y: 52 },
    }),
  },
  {
    p: 0.42,
    value: pose({
      px: -4,
      py: 30,
      lift: 6,
      bodyRot: -0.95,
      headTilt: -0.12,
      expression: 'pain',
      elbowR: { x: 24, y: -38 },
      handR: { x: 40, y: -64 },
      elbowL: { x: -24, y: -38 },
      handL: { x: -40, y: -54 },
      kneeR: { x: 28, y: 16 },
      footR: { x: 48, y: 34 },
      kneeL: { x: 18, y: 24 },
      footL: { x: 42, y: 50 },
    }),
  },
  {
    p: 0.68,
    value: pose({
      py: 49,
      bodyRot: -1.43,
      headTilt: 0.06,
      expression: 'pain',
      elbowR: { x: 6, y: -36 },
      handR: { x: 4, y: -68 },
      elbowL: { x: -8, y: -34 },
      handL: { x: -12, y: -66 },
      kneeR: { x: 30, y: 10 },
      footR: { x: 58, y: 15 },
      kneeL: { x: 24, y: 13 },
      footL: { x: 48, y: 18 },
    }),
  },
  {
    p: 0.77,
    value: pose({
      py: 45,
      bodyRot: -1.47,
      headTilt: 0.02,
      expression: 'pain',
      elbowR: { x: 6, y: -36 },
      handR: { x: 4, y: -68 },
      elbowL: { x: -8, y: -34 },
      handL: { x: -12, y: -66 },
      kneeR: { x: 30, y: 10 },
      footR: { x: 58, y: 12 },
      kneeL: { x: 24, y: 13 },
      footL: { x: 48, y: 15 },
    }),
  },
  {
    p: 0.86,
    value: pose({
      py: 49,
      bodyRot: -1.43,
      headTilt: 0.06,
      expression: 'pain',
      elbowR: { x: 6, y: -36 },
      handR: { x: 4, y: -68 },
      elbowL: { x: -8, y: -34 },
      handL: { x: -12, y: -66 },
      kneeR: { x: 30, y: 10 },
      footR: { x: 58, y: 15 },
      kneeL: { x: 24, y: 13 },
      footL: { x: 48, y: 18 },
    }),
  },
  {
    p: 1,
    value: pose({
      py: 49,
      bodyRot: -1.43,
      headTilt: 0.06,
      expression: 'pain',
      elbowR: { x: 6, y: -36 },
      handR: { x: 4, y: -68 },
      elbowL: { x: -8, y: -34 },
      handL: { x: -12, y: -66 },
      kneeR: { x: 30, y: 10 },
      footR: { x: 58, y: 15 },
      kneeL: { x: 24, y: 13 },
      footL: { x: 48, y: 18 },
    }),
  },
]

function fallPose(t: number, duration: number): Pose {
  const p = clamp01(t / Math.max(0.01, duration))
  return sampleKeys(FALL_KEYS, p)
}

function wavePose(t: number): Pose {
  const slow = Math.sin((t / 1.2) * TAU)
  const w = Math.sin((t / 0.55) * TAU)
  const w2 = Math.cos((t / 0.55) * TAU)
  return pose({
    py: 0.8 * slow,
    bodyRot: 0.025 + 0.025 * slow,
    headTilt: 0.05 + 0.04 * slow,
    expression: 'happy',
    elbowR: { x: 28 + 4 * w, y: -74 },
    handR: { x: 36 + 11 * w, y: -102 + 3 * w2 },
    handL: { x: -22 - 1.5 * slow, y: 3 },
  })
}

function dancePose(t: number): Pose {
  const ph = (t / 0.9) * TAU
  const s = Math.sin(ph)
  const c = Math.cos(ph)
  const upR = Math.max(0, s)
  const upL = Math.max(0, -s)
  const py = 2 + 2.5 * Math.abs(s)
  const lift = 3 * Math.max(0, -c) * Math.abs(s)
  return pose({
    px: 9 * s,
    py,
    lift,
    bodyRot: 0.12 * s,
    headTilt: 0.06 * s,
    expression: 'happy',
    footR: { x: 14 + 6 * s, y: 64 - py - 10 * Math.max(0, s) },
    footL: { x: -14 + 6 * s, y: 64 - py - 10 * Math.max(0, -s) },
    kneeR: { x: 14 + 5 * s, y: 32 - 4 * Math.max(0, s) },
    kneeL: { x: -14 + 5 * s, y: 32 - 4 * Math.max(0, -s) },
    elbowR: { x: 22 + 8 * upR, y: -26 - 52 * upR },
    handR: { x: 24 + 8 * upR, y: 2 - 108 * upR },
    elbowL: { x: -22 - 8 * upL, y: -26 - 52 * upL },
    handL: { x: -24 - 8 * upL, y: 2 - 108 * upL },
  })
}

function cheerPose(t: number): Pose {
  const ph = (t / 0.9) * TAU
  const s = Math.sin(ph)
  const hop = Math.abs(s)
  const py = 3 + 3 * hop
  return pose({
    lift: 14 * hop,
    py,
    bodyRot: 0.04 * s,
    headTilt: 0.04 * s,
    expression: 'happy',
    footR: { x: 14, y: 64 - py - 4 * hop },
    footL: { x: -14, y: 64 - py - 4 * hop },
    kneeR: { x: 14 + 4 * hop, y: 32 - 2 * hop },
    kneeL: { x: -14 - 4 * hop, y: 32 - 2 * hop },
    elbowR: { x: 26 + 3 * s, y: -80 },
    handR: { x: 28 + 8 * s, y: -106 + 4 * s },
    elbowL: { x: -26 + 3 * s, y: -80 },
    handL: { x: -28 + 8 * s, y: -106 - 4 * s },
  })
}

/* ------------------------------ public API ------------------------------ */

export function getActionPose(action: ActionId, t: number, duration: number): Pose {
  const time = Math.max(0, t)
  switch (action) {
    case 'idle':
      return idlePose(time)
    case 'walk':
      return walkPose(time)
    case 'run':
      return runPose(time)
    case 'jump':
      return jumpPose(time, duration)
    case 'punch':
      return punchPose(time)
    case 'kick':
      return kickPose(time)
    case 'block':
      return blockPose(time)
    case 'hit':
      return hitPose(time, duration)
    case 'fall':
      return fallPose(time, duration)
    case 'wave':
      return wavePose(time)
    case 'dance':
      return dancePose(time)
    case 'cheer':
      return cheerPose(time)
  }
}

function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u)
}

export interface ActorSample {
  pose: Pose
  /** Normalized horizontal position (0–1). */
  x: number
}

/** Returns the animated state of an actor clip at scene time t, or null when the clip is not active. */
export function sampleActor(clip: ActorClip, t: number): ActorSample | null {
  if (t < clip.start || t >= clip.start + clip.duration) return null
  const local = t - clip.start
  const pose = getActionPose(clip.action, local, clip.duration)
  const u = clamp01(local / clip.duration)
  let x = clip.x
  if (clip.action === 'walk' || clip.action === 'run' || clip.action === 'jump') {
    x = lerp(clip.x, clip.x2, u)
  } else if (clip.action === 'hit') {
    x = lerp(clip.x, clip.x2, easeOut(u))
  } else if (clip.action === 'fall') {
    x = lerp(clip.x, clip.x2, smooth(clamp01(u / 0.7)))
  }
  return { pose, x }
}

export function rotateVec(point: Vec, angle: number): Vec {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos }
}

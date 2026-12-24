import type { Act, Element, Kind, Stats } from '../types'
import { sparkOf } from './elements'
import { around, chain, IDENTITY, move, pitchBy, pointAlong, rollBy, stretch, unitOf, yawBy } from './matrix'
import type { Matrix, Vector } from './matrix'
import type { Part } from './mesh'
import type { Glyph } from './render'

export type Attention = 'viewer' | 'typing' | 'chat' | 'pointer'
export type Life = {
  tick: number
  act: Act | null
  actTick: number
  gazeX: number
  gazeY: number
  targetX: number
  targetY: number
  nextGlance: number
  nextFidget: number
  nextBlink: number
  lastStir: number
  isAsleep: boolean
}
export type Situation = { isWorking: boolean; isTyping: boolean; isTalking: boolean; pointer: { x: number; y: number } | null; stats: Stats; stride?: number; isOnPlayground?: boolean; kind?: Kind }

export const FRAME_MS = 100
const MOST_LATE_TICKS = 4

export const ticksIn = (elapsedMs: number) => Math.max(1, Math.min(MOST_LATE_TICKS, Math.round(elapsedMs / FRAME_MS)))

export const REVEAL_TICK = 38

export const ACT_TICKS: Record<Act, number> = {
  wave: 22, joy: 18, startle: 14, listen: 24, cuddle: 22, giggle: 16, stretch: 20, dance: 36, hatch: 26, wobble: 12, crack: REVEAL_TICK + 26, farewell: 32,
  sneeze: 26, butterfly: 50, doze: 48,
}
const BLINK_TICKS = 2
const EYE_SIZE = 1.22
const SHUT = 0.2
const HALF_BODY_TURN = 0.26
const RESTING_TURN = -0.3
const CAR_TURN = -0.4
const CAR_GAZE = 0.12
const WHEEL_SPEED = 0.45
const HEADPHONES_DROP = 0.2
const BROW_RISE = 0.045
const SMOKE = '#a8a8b0'
const STRIDE_SPEED = 0.9
const WAVE_LENGTH = 0.6
const BEHIND_HEAD = 0.14
const HEART = '#ff6f91'
const SPARK = '#ffd75f'
const AURA_TICKS = 70
const SLEEPY = '#8fb8ff'
const BUTTERFLY = '#ffb3e6'
const SNEEZE_TICK = 14
const WAKE_TICK = 32

export const newborn = (): Life => ({
  tick: 0, act: null, actTick: 0, gazeX: 0, gazeY: 0, targetX: 0, targetY: 0, nextGlance: 20, nextFidget: 120, nextBlink: 25, lastStir: 0, isAsleep: false,
})

const between = (low: number, high: number) => Math.round(low + Math.random() * (high - low))

export const startAct = (life: Life, act: Act): Life => ({ ...life, act, actTick: 0, lastStir: life.tick, isAsleep: false })
export const stir = (life: Life): Life => (life.isAsleep ? startAct(life, 'stretch') : { ...life, lastStir: life.tick })

const CALM_WOBBLE_TICKS = 45
const EAGER_WOBBLE_TICKS = 15

export const eggLife = (life: Life, isReady: boolean): Life => {
  const tick = life.tick + 1
  const wobbleTick = tick % (isReady ? EAGER_WOBBLE_TICKS : CALM_WOBBLE_TICKS)
  const isWobbling = wobbleTick < ACT_TICKS.wobble

  return { ...newborn(), tick, act: isWobbling ? 'wobble' : null, actTick: isWobbling ? wobbleTick : 0, gazeX: 0.4 }
}

const GLANCES: readonly (readonly [number, number])[] = [[0, 0], [0, 0.05], [-0.75, -0.2], [-0.6, 0.35], [0.55, 0.1], [0.15, 0.4], [-0.3, 0]]

const chooseTarget = (life: Life, { isTyping, isWorking, isTalking, pointer, stats }: Situation) => {
  if (pointer) return { targetX: (pointer.x - 0.5) * 1.5, targetY: (0.4 - pointer.y) * 1.1, nextGlance: life.tick + 15 }
  if (isTalking) return { targetX: 0.05, targetY: 0.05, nextGlance: life.tick + 10 }
  if (life.tick < life.nextGlance) return {}

  const pause = between(14, 70 - stats.curiosity * 0.4)

  if (isTyping) return { targetX: -0.8 + Math.random() * 0.15, targetY: -0.3, nextGlance: life.tick + 12 }
  if (isWorking && Math.random() < 0.7) return { targetX: -0.65, targetY: 0.35, nextGlance: life.tick + pause }

  const [targetX, targetY] = GLANCES[Math.floor(Math.random() * GLANCES.length)]!

  return { targetX, targetY, nextGlance: life.tick + pause }
}

const fidgetsFor = ({ energy, curiosity }: Stats, isOnPlayground: boolean): readonly (readonly [Act, number])[] => [
  ['listen', 35],
  ['dance', energy * 0.3],
  ['stretch', 65 - energy * 0.3],
  ...(isOnPlayground ? [] : ([['sneeze', 20], ['butterfly', 10 + curiosity * 0.4], ['doze', (100 - energy) * 0.4]] as const)),
]

const pickFidget = (fidgets: readonly (readonly [Act, number])[]): Act => {
  let left = Math.random() * fidgets.reduce((sum, [, weight]) => sum + weight, 0)

  return (fidgets.find(([, weight]) => (left -= weight) < 0) ?? fidgets[0]!)[0]
}

const chooseFidget = (life: Life, { stats, isTalking, isOnPlayground = false }: Situation) => {
  if (life.act || life.isAsleep || isTalking || life.tick < life.nextFidget) return {}

  return { act: pickFidget(fidgetsFor(stats, isOnPlayground)), actTick: 0, nextFidget: life.tick + between(250, 900 - stats.energy * 5) }
}

const ticksUntilSleep = ({ energy }: Stats) => 1_500 + energy * 30

export const TICKS_PER_DRAWING_AWAY = 3
export const TICKS_PER_DRAWING_SLOW = 10

export const ticksPerDrawing = ({ act, isAsleep }: Life, { pointer, isTalking }: Situation) => {
  if (act !== null || pointer !== null || isTalking) return 1

  return isAsleep ? 4 : 2
}

export const liveOneTick = (life: Life, situation: Situation): Life => {
  const tick = life.tick + 1
  const isBusy = situation.isTyping || situation.isWorking || situation.pointer !== null || situation.isTalking
  const awake = isBusy ? stir(life) : life
  const isActOver = awake.act !== null && awake.actTick + 1 >= ACT_TICKS[awake.act]
  const eased = { ...awake, ...chooseTarget(awake, situation) }
  const next: Life = {
    ...eased,
    tick,
    act: isActOver ? null : awake.act,
    actTick: isActOver ? 0 : awake.actTick + 1,
    gazeX: awake.gazeX + (eased.targetX - awake.gazeX) * 0.28,
    gazeY: awake.gazeY + (eased.targetY - awake.gazeY) * 0.28,
    nextBlink: tick > awake.nextBlink + BLINK_TICKS ? tick + between(18, 60) : awake.nextBlink,
    isAsleep: awake.isAsleep || (!awake.act && tick - awake.lastStir > ticksUntilSleep(situation.stats)),
  }

  return { ...next, ...chooseFidget(next, situation) }
}

type Pose = {
  hop: number; squash: number; turn: number; lean: number
  headTurn: number; headNod: number; headTilt: number
  eyeOpen: number; earLift: number; wingLift: number; armLeft: number; armRight: number; tailWag: number; size: number; step: number; waveShare: number
}

const swing = (tick: number, speed: number) => Math.sin(tick * speed)
const bounce = (progress: number, times: number) => Math.abs(Math.sin(progress * Math.PI * times))

const restingPose = (life: Life, { isWorking, isTalking, stride = 0 }: Situation): Pose => {
  const breath = swing(life.tick, life.isAsleep ? 0.1 : 0.2)
  const isBlinking = life.tick >= life.nextBlink && life.tick <= life.nextBlink + BLINK_TICKS

  if (life.isAsleep) {
    return {
      hop: 0, squash: 0.07 + breath * 0.025, turn: RESTING_TURN, lean: 0.03, headTurn: -0.1, headNod: 0.34 + breath * 0.03, headTilt: 0.14,
      eyeOpen: SHUT, earLift: -0.2, wingLift: -0.15, armLeft: 0, armRight: 0, tailWag: 0.2, size: 1, step: 0, waveShare: 0,
    }
  }

  return {
    hop: Math.abs(swing(life.tick, STRIDE_SPEED)) * 0.06 * stride,
    squash: breath * 0.014,
    turn: RESTING_TURN + life.gazeX * HALF_BODY_TURN,
    lean: swing(life.tick, 0.07) * 0.02 + swing(life.tick, STRIDE_SPEED) * 0.07 * stride,
    headTurn: life.gazeX * 0.62,
    headNod: -life.gazeY * 0.55 + (isTalking ? swing(life.tick, 1.4) * 0.06 : 0),
    headTilt: swing(life.tick, 0.05) * 0.04,
    eyeOpen: isBlinking ? SHUT : 1,
    earLift: swing(life.tick, 0.11) * 0.05 + (life.tick % 90 < 3 ? 0.25 : 0),
    wingLift: swing(life.tick, isWorking ? 0.35 : 0.16) * 0.12,
    armLeft: 0,
    armRight: 0,
    tailWag: swing(life.tick, isWorking ? 0.3 : 0.14) * 0.22,
    size: 1,
    step: swing(life.tick, STRIDE_SPEED) * 0.55 * stride,
    waveShare: 0,
  }
}

const butterflyAt = (tick: number) => {
  const progress = tick / ACT_TICKS.butterfly

  return { x: 0.96 - progress * 0.92, y: 0.16 + swing(tick, 0.35) * 0.09 }
}

const sneezePose = (pose: Pose, tick: number): Pose => {
  const inhale = tick < SNEEZE_TICK ? (tick / SNEEZE_TICK) * (0.85 + swing(tick, 1.5) * 0.15) : 0
  const recoil = tick < SNEEZE_TICK ? 0 : Math.max(0, 1 - (tick - SNEEZE_TICK) / 10)
  const jump = Math.sin(Math.min(1, Math.max(0, tick - SNEEZE_TICK) / 4) * Math.PI)

  return {
    ...pose, hop: jump * 0.07, squash: recoil * 0.1 - inhale * 0.06, headNod: recoil * 0.45 - inhale * 0.42, headTurn: pose.headTurn * 0.3,
    eyeOpen: inhale > 0.45 || recoil > 0.4 ? SHUT : pose.eyeOpen, earLift: inhale * 0.3 - recoil * 0.3, wingLift: jump * 0.5, armLeft: recoil * 0.5, armRight: recoil * 0.5,
  }
}

const butterflyPose = (pose: Pose, tick: number, share: number): Pose => {
  const { x, y } = butterflyAt(tick)
  const blend = (from: number, to: number) => from + (to - from) * share

  return { ...pose, turn: blend(pose.turn, (x - 0.5) * 0.7), headTurn: blend(pose.headTurn, (x - 0.5) * 1.3), headNod: blend(pose.headNod, (y - 0.4) * 1.1), eyeOpen: blend(pose.eyeOpen, 1.15), earLift: 0.3 * share, tailWag: swing(tick, 0.8) * 0.35 }
}

const dozePose = (pose: Pose, tick: number): Pose => {
  const sinceWake = tick - WAKE_TICK
  if (sinceWake < 0) {
    const drowse = tick / WAKE_TICK

    return { ...pose, headNod: pose.headNod * (1 - drowse) + drowse * 0.42, headTilt: drowse * 0.16, eyeOpen: Math.max(SHUT, 1 - drowse * 1.2), squash: pose.squash + drowse * 0.06, earLift: -0.2 * drowse, wingLift: -0.15 * drowse }
  }

  const look = Math.min(1, (ACT_TICKS.doze - tick) / 5)

  return { ...pose, hop: Math.sin(Math.min(1, sinceWake / 5) * Math.PI) * 0.09, turn: pose.turn * (1 - look), headTurn: pose.headTurn * (1 - look), headNod: -0.08 * look, eyeOpen: 1 + 0.22 * look, earLift: 0.35 * look }
}

const actPose = (pose: Pose, act: Act, tick: number): Pose => {
  const progress = tick / ACT_TICKS[act]
  const fade = Math.sin(Math.min(1, progress) * Math.PI)

  switch (act) {
    case 'wave':
      return { ...pose, turn: pose.turn * (1 - fade), armRight: fade * (1.9 + swing(tick, 1.1) * 0.35), headTilt: fade * 0.16, headTurn: 0, earLift: fade * 0.2 }
    case 'farewell': {
      const lift = Math.min(1, progress * 5, (1 - progress) * 5)
      const sway = swing(tick, 0.75)

      return { ...pose, turn: pose.turn * (1 - lift), lean: -sway * 0.04 * lift, armRight: lift > 0 ? 2.15 + sway * 0.45 : 0, waveShare: lift, headTilt: lift * 0.14, headTurn: 0, wingLift: lift * (0.55 + sway * 0.45), tailWag: sway * 0.3 }
    }
    case 'joy':
      return { ...pose, hop: bounce(progress, 2) * 0.12, squash: -bounce(progress, 2) * 0.05, armLeft: fade * 1.6, armRight: fade * 1.6, wingLift: swing(tick, 1.6) * 0.5, tailWag: swing(tick, 1.3) * 0.5, earLift: 0.25 }
    case 'startle':
      return { ...pose, hop: tick < 5 ? Math.sin((tick / 5) * Math.PI) * 0.12 : 0, lean: swing(tick, 2.6) * 0.03 * (1 - progress), eyeOpen: 1.22, headNod: -0.12, wingLift: 0.6 * (1 - progress), earLift: 0.4, armLeft: 0.6 * fade, armRight: 0.6 * fade }
    case 'listen':
      return { ...pose, headTilt: fade * 0.36, earLift: fade * 0.35, turn: pose.turn * 0.5, headTurn: pose.headTurn * 0.4 }
    case 'cuddle':
      return { ...pose, eyeOpen: fade > 0.2 ? SHUT : pose.eyeOpen, headTilt: swing(tick, 0.5) * 0.18, squash: 0.05 * fade, tailWag: swing(tick, 1) * 0.5, lean: swing(tick, 0.5) * 0.05, headNod: 0.1 }
    case 'giggle':
      return { ...pose, eyeOpen: SHUT, hop: bounce(progress, 4) * 0.05, lean: swing(tick, 1.8) * 0.1, armLeft: 0.8, armRight: 0.8, tailWag: swing(tick, 1.8) * 0.6 }
    case 'stretch':
      return { ...pose, squash: -0.09 * fade, armLeft: 1.7 * fade, armRight: 1.7 * fade, headNod: -0.35 * fade, eyeOpen: fade > 0.5 ? SHUT : pose.eyeOpen, wingLift: 0.7 * fade }
    case 'dance':
      return { ...pose, lean: swing(tick, 0.7) * 0.13, hop: bounce(progress, 6) * 0.04, armLeft: 0.8 + swing(tick, 0.7) * 0.7, armRight: 0.8 - swing(tick, 0.7) * 0.7, headTilt: -swing(tick, 0.7) * 0.16, tailWag: swing(tick, 0.7) * 0.5, turn: pose.turn * 0.4 }
    case 'sneeze':
      return sneezePose(pose, tick)
    case 'butterfly':
      return butterflyPose(pose, tick, Math.min(1, progress * 6, (1 - progress) * 6))
    case 'doze':
      return dozePose(pose, tick)
    case 'wobble':
      return { ...pose, lean: swing(tick, 1.3) * 0.16 * fade }
    case 'hatch':
      return { ...pose, size: progress < 0.4 ? 0.35 + 0.8 * Math.sin((progress / 0.4) * 1.9) : 1, hop: progress < 0.5 ? 0.1 * fade : 0, armLeft: 1.7 * fade, armRight: 1.7 * fade, wingLift: swing(tick, 1.4) * 0.5, turn: 0, headTurn: 0 }
    case 'crack':
      return pose
  }
}

const poseOf = (life: Life, situation: Situation) => {
  const rest = restingPose(life, situation)

  const pose = life.act ? actPose(rest, life.act, life.actTick) : rest

  if (situation.kind === 'car') return carPose(pose, life, situation)

  return situation.kind === 'muse' ? musePose(pose, life, situation) : pose
}

const musePose = (pose: Pose, life: Life, { isWorking }: Situation): Pose => {
  if (life.act === 'joy') return { ...pose, armLeft: 0, armRight: Math.sin((life.actTick / ACT_TICKS.joy) * Math.PI) * 2.4 }

  return isWorking && !life.act ? { ...pose, headNod: pose.headNod + Math.abs(swing(life.tick, 0.5)) * 0.14 } : pose
}

const surpriseOf = ({ act, actTick }: Life) => (act === 'startle' ? Math.sin((actTick / ACT_TICKS.startle) * Math.PI) : 0)

const isDriving = ({ act }: Life, { isWorking, stride = 0 }: Situation) => isWorking || stride > 0 || act === 'joy' || act === 'dance'

const carPose = (pose: Pose, life: Life, situation: Situation): Pose => {
  const progress = life.act ? life.actTick / ACT_TICKS[life.act] : 0
  const parked = { ...pose, turn: pose.turn + CAR_TURN, hop: pose.hop + (isDriving(life, situation) ? Math.abs(swing(life.tick, 2.5)) * 0.012 : 0) }

  if (life.act === 'wave') return { ...parked, eyeOpen: life.actTick % 8 < 4 ? SHUT : 1.1 }
  if (life.act === 'joy') return { ...parked, turn: parked.turn + (1 - Math.cos(progress * Math.PI)) * Math.PI }
  if (life.act === 'listen') return { ...parked, lean: Math.sin(progress * Math.PI) * 0.14 }

  return parked
}

const raiseArm = (angle: number) => {
  const reach = 1 + Math.min(0.5, Math.abs(angle) * 0.3)

  return chain(rollBy(angle), stretch(reach, reach, reach))
}

const handOf = ({ positions, pivot }: Part): Vector => {
  let farthest = 0
  let hand: Vector = [0, 0, -1]
  for (let at = 0; at < positions.length; at += 3) {
    const reach: Vector = [positions[at]! - pivot[0], positions[at + 1]! - pivot[1], positions[at + 2]! - pivot[2]]
    const length = Math.hypot(...reach)
    if (length > farthest) {
      farthest = length
      hand = reach
    }
  }

  return hand
}

const waveBesideHead = (arm: Part, angle: number, share: number) => {
  const hand = handOf(arm)
  const rest = unitOf(hand)
  const raised: Vector = [-Math.sin(angle), BEHIND_HEAD, -Math.cos(angle)]
  const blend = (axis: 0 | 1 | 2) => rest[axis] + (raised[axis] - rest[axis]) * share

  return pointAlong(rest, unitOf([blend(0), blend(1), blend(2)]), 1 + share * (WAVE_LENGTH / Math.hypot(...hand) - 1))
}

export const placeParts = (life: Life, situation: Situation) => {
  const pose = poseOf(life, situation)
  const wide = pose.size * (1 + pose.squash / 2)
  const root = chain(move(0, 0, pose.hop), yawBy(pose.turn), rollBy(pose.lean), stretch(wide, wide, pose.size * (1 - pose.squash)))
  const windshieldOpen = pose.eyeOpen < 0.5 ? 0 : Math.min(1, pose.eyeOpen)
  const pivots = new Map<string, Matrix>()

  const turnFor = (joint: string): Matrix => {
    const side = joint.endsWith('_left') ? -1 : 1

    if (joint.startsWith('wheel')) return isDriving(life, situation) ? pitchBy(life.tick * WHEEL_SPEED) : IDENTITY
    if (joint === 'head') return chain(yawBy(pose.headTurn), pitchBy(pose.headNod), rollBy(pose.headTilt))
    if (joint === 'headphones') return move(0, 0, -HEADPHONES_DROP * surpriseOf(life))
    if (joint === 'brow_right') return move(0, 0, BROW_RISE * surpriseOf(life))
    if (joint === 'tail') return yawBy(pose.tailWag)
    if (joint.startsWith('ear')) return rollBy(side * pose.earLift)
    if (joint.startsWith('wing')) return rollBy(side * pose.wingLift)
    if (joint.startsWith('leg')) return pitchBy(side * pose.step)
    if (joint === 'arm_left') return raiseArm(-pose.armLeft)
    if (joint === 'arm_right') return raiseArm(pose.armRight)
    if (joint === 'eye') return stretch(1, 1, windshieldOpen)
    if (joint === 'pupil') return chain(move(pose.headTurn * CAR_GAZE, 0, 0), stretch(1, 1, windshieldOpen))
    if (joint.startsWith('eye')) return stretch(EYE_SIZE, 1.15, EYE_SIZE * pose.eyeOpen)

    return IDENTITY
  }

  return (parts: readonly Part[]) => {
    const pivotOf = (joint: string) => parts.find(part => part.joint === joint)?.pivot ?? [0, 0, 0]
    const local = (joint: string) => {
      const arm = joint === 'arm_right' && pose.waveShare > 0 ? parts.find(part => part.joint === joint) : undefined

      return around(pivotOf(joint), arm ? waveBesideHead(arm, pose.armRight, pose.waveShare) : turnFor(joint))
    }
    const head = situation.kind === 'car' ? root : chain(root, local('head'))

    return ({ joint }: Part): Matrix => {
      const known = pivots.get(joint)
      if (known) return known

      const isOnHead = /^(eye|ear|brow|headphones)/.test(joint)
      const matrix = joint === 'head' ? head : chain(isOnHead ? head : root, local(joint))
      pivots.set(joint, matrix)

      return matrix
    }
  }
}

export const rise = (text: string, color: string, tick: number, starts: readonly (readonly [number, number, number])[]): Glyph[] =>
  starts
    .filter(([, , delay]) => tick >= delay && tick < delay + 12)
    .map(([x, y, delay]) => ({ text, color, x: x + Math.sin((tick - delay) * 0.6) * 0.03, y: y - (tick - delay) * 0.02 }))

const sneezeSparks = (text: string, color: string, tick: number): Glyph[] => {
  const age = tick - SNEEZE_TICK
  if (age < 0 || age > 8) return []

  return [-0.02, 0.012, 0.035].map((fall, at) => ({ text, color, x: 0.28 - age * (0.026 - at * 0.004), y: 0.45 + age * fall }))
}

const dozeGlyphs = (tick: number): Glyph[] => {
  if (tick < WAKE_TICK) return rise('z', SLEEPY, tick, [[0.72, 0.28, 14], [0.8, 0.24, 20]])

  return tick < WAKE_TICK + 8 ? [{ text: '!', color: SPARK, x: 0.86, y: 0.14 }] : []
}

export const glyphsOf = (life: Life, element: Element | null, { kind, isWorking }: Pick<Situation, 'kind' | 'isWorking'> = { isWorking: false }): Glyph[] => {
  const { glyph, color } = sparkOf(element)

  if (life.isAsleep) return rise('z', SLEEPY, life.tick % 30, [[0.72, 0.28, 0], [0.82, 0.22, 10], [0.76, 0.3, 18]])
  if (life.act === 'cuddle' || life.act === 'giggle') return rise('♥', HEART, life.actTick, [[0.15, 0.35, 0], [0.86, 0.3, 4], [0.24, 0.24, 9]])
  if (life.act === 'joy' || life.act === 'hatch') return rise(glyph, color, life.actTick, [[0.1, 0.4, 0], [0.9, 0.35, 2], [0.2, 0.24, 6], [0.8, 0.24, 10]])
  if (life.act === 'dance') return rise('♪', SPARK, life.actTick % 18, [[0.12, 0.35, 0], [0.88, 0.3, 6]])
  if (life.act === 'startle' && kind === 'car') return rise('●', SMOKE, life.actTick, [[0.2, 0.5, 0], [0.28, 0.42, 2], [0.14, 0.4, 4]])
  if (life.act === 'startle') return [{ text: '!', color: SPARK, x: 0.86, y: 0.14 }]
  if (life.act === 'listen') return [{ text: '?', color: SLEEPY, x: 0.86, y: 0.14 }]
  if (life.act === 'sneeze') return sneezeSparks(glyph, color, life.actTick)
  if (life.act === 'butterfly') return [{ text: life.actTick % 4 < 2 ? '⋈' : '×', color: BUTTERFLY, ...butterflyAt(life.actTick) }]
  if (life.act === 'doze') return dozeGlyphs(life.actTick)
  if (kind === 'car' && isWorking && !life.act) return rise('•', SMOKE, life.tick % 16, [[0.9, 0.75, 0], [0.94, 0.7, 5]])
  if (element && !life.act) return rise(glyph, color, life.tick % AURA_TICKS, [[0.12, 0.5, 0], [0.9, 0.42, 5]])

  return []
}

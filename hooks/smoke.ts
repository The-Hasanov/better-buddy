import { ACT_TICKS, isDriving, placeParts } from './behavior'
import type { Life, Situation } from './behavior'
import { chain, move, stretch } from './matrix'
import type { Matrix, Vector } from './matrix'
import { buildCloud } from './mesh'
import type { Part } from './mesh'

type Puff = { center: Vector; size: number }
type Scene = { parts: readonly Part[]; place: (part: Part) => Matrix }

const MOST_PUFFS = 10
const EXHAUST_PUFFS = 6
const EXHAUST_TICKS = 24
const BURNOUT_DELAY = 0.05
const BURNOUT_LIFE = 0.72
const HOOD_PUFFS = 8
const HOOD_DELAY_TICKS = 0.9
const HOOD_TICKS = 7.5
const GROWN_AT = 0.45
const BURNOUT_ACTS: readonly Life['act'][] = ['joy', 'hatch']

const cloudOf = (colors: readonly string[]) => Array.from({ length: MOST_PUFFS }, (_, puff) => buildCloud(colors[puff % colors.length]!, puff * 1.7))

const CLOUDS = { exhaust: cloudOf(['#dfe4ec', '#d0d6e1']), burnout: cloudOf(['#ffffff', '#eceff6']), hood: cloudOf(['#6d6f7d', '#575967', '#7e808d']) }

const easeOut = (share: number) => 1 - (1 - share) ** 2
const swellAt = (progress: number) => {
  if (progress <= 0 || progress >= 1) return 0

  return progress < GROWN_AT ? 0.25 + 0.75 * easeOut(progress / GROWN_AT) : Math.cos((((progress - GROWN_AT) / (1 - GROWN_AT)) * Math.PI) / 2)
}

const exhaustAt = (tick: number): Puff[] =>
  Array.from({ length: EXHAUST_PUFFS }, (_, puff) => {
    const progress = ((tick + (puff * EXHAUST_TICKS) / EXHAUST_PUFFS) % EXHAUST_TICKS) / EXHAUST_TICKS
    const sway = Math.sin(puff * 2.4 + progress * 4) * 0.06 * progress

    return { center: [0.12 + sway - progress * 0.06, 0.6 + easeOut(progress) * 0.04, 0.15 + progress ** 1.3 * 0.76], size: 0.11 * swellAt(progress) }
  })

const burnoutAt = (share: number): Puff[] =>
  Array.from({ length: MOST_PUFFS }, (_, puff) => {
    const side = puff % 2 === 0 ? 1 : -1
    const row = Math.floor(puff / 2)
    const progress = (share - row * BURNOUT_DELAY) / BURNOUT_LIFE
    const spread = easeOut(Math.min(1, Math.max(0, progress)))

    return { center: [side * (0.38 + spread * (0.1 + (row % 3) * 0.05)), 0.26 + row * 0.06 + spread * 0.1, 0.07 + spread * (0.04 + row * 0.07)], size: (0.1 + (row % 2) * 0.03) * swellAt(progress) }
  })

const hoodSmokeAt = (tick: number): Puff[] =>
  Array.from({ length: HOOD_PUFFS }, (_, puff) => {
    const progress = (tick - puff * HOOD_DELAY_TICKS) / HOOD_TICKS
    const side = puff % 2 === 0 ? 1 : -1
    const sway = Math.sin(puff * 1.9 + progress * 3) * 0.03

    return { center: [side * (0.4 + Math.max(0, progress) * 0.08) + sway, -0.24, 0.44 + progress * 0.56], size: (0.085 + (puff % 3) * 0.012) * swellAt(progress) }
  })

const smokeOf = (life: Life, situation: Situation): { cloud: readonly Part[]; puffs: readonly Puff[] } | null => {
  if (situation.kind !== 'car') return null
  if (life.act === 'startle') return { cloud: CLOUDS.hood, puffs: hoodSmokeAt(life.actTick) }
  if (life.act && BURNOUT_ACTS.includes(life.act)) return { cloud: CLOUDS.burnout, puffs: burnoutAt(life.actTick / ACT_TICKS[life.act]) }

  return isDriving(life, situation) ? { cloud: CLOUDS.exhaust, puffs: exhaustAt(life.tick) } : null
}

export const placeWithSmoke = (parts: readonly Part[], life: Life, situation: Situation): Scene => {
  const placeBody = placeParts(life, situation)(parts)
  const smoke = smokeOf(life, situation)
  if (!smoke) return { parts, place: placeBody }

  const places = new Map(smoke.puffs.filter(({ size }) => size > 0.01).map(({ center, size }, at) => {
    const part = smoke.cloud[at]!

    return [part, chain(placeBody(part), move(...center), stretch(size, size, size))] as const
  }))

  return { parts: [...parts, ...places.keys()], place: part => places.get(part) ?? placeBody(part) }
}

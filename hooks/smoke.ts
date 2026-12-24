import { ACT_TICKS, isDriving, placeParts } from './behavior'
import type { Life, Situation } from './behavior'
import { chain, move, stretch } from './matrix'
import type { Matrix, Vector } from './matrix'
import { blob, unpackModel } from './mesh'
import type { Part } from './mesh'

type Puff = { center: Vector; size: number }
type Scene = { parts: readonly Part[]; place: (part: Part) => Matrix }

const MOST_PUFFS = 8
const EXHAUST_PUFFS = 4
const EXHAUST_TICKS = 20
const HOOD_PUFFS = 6
const HOOD_DELAY_TICKS = 1.4
const HOOD_TICKS = 7
const BURNOUT_ACTS: readonly Life['act'][] = ['joy', 'hatch']

const cloudOf = (color: string) =>
  unpackModel({ version: 1, id: 'smoke', unit: 1000, parts: Array.from({ length: MOST_PUFFS }, () => blob('smoke', color, [0, 0, 0], [1, 1, 0.9])) })

const CLOUDS = { exhaust: cloudOf('#c9ced8'), burnout: cloudOf('#f1f3f7'), hood: cloudOf('#5a5c68') }

const swellAt = (progress: number) => Math.sin(Math.min(1, Math.max(0, progress)) ** 0.7 * Math.PI)

const exhaustAt = (tick: number): Puff[] =>
  Array.from({ length: EXHAUST_PUFFS }, (_, puff) => {
    const progress = ((tick + (puff * EXHAUST_TICKS) / EXHAUST_PUFFS) % EXHAUST_TICKS) / EXHAUST_TICKS
    const drift = Math.sin(puff * 2.4) * 0.05 * progress

    return { center: [0.16 + drift, 0.6 + progress * 0.08, 0.16 + progress * 0.72], size: 0.13 * swellAt(progress) }
  })

const burnoutAt = (progress: number): Puff[] =>
  Array.from({ length: MOST_PUFFS }, (_, puff) => {
    const side = puff % 2 === 0 ? 1 : -1
    const row = Math.floor(puff / 2)
    const spread = progress * 0.24

    return { center: [side * (0.42 + spread * (row % 2 === 0 ? 1 : 0.5)), 0.3 + row * 0.1 + spread * 0.5, 0.1 + progress * (0.12 + row * 0.12)], size: (0.17 + row * 0.02) * swellAt(progress) }
  })

const hoodSmokeAt = (tick: number): Puff[] =>
  Array.from({ length: HOOD_PUFFS }, (_, puff) => {
    const progress = (tick - puff * HOOD_DELAY_TICKS) / HOOD_TICKS
    const side = puff % 2 === 0 ? 1 : -1

    return { center: [side * (0.42 + progress * 0.06), -0.2, 0.46 + progress * 0.5], size: 0.12 * swellAt(progress) }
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

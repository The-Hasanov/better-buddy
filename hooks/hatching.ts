import type { Element, Rarity } from '../types'
import { ACT_TICKS, glyphsOf, REVEAL_TICK, rise } from './behavior'
import type { Life, Situation } from './behavior'
import { sparkOf } from './elements'
import { around, chain, IDENTITY, move, rollBy, stretch, yawBy } from './matrix'
import type { Matrix, Vector } from './matrix'
import type { Part } from './mesh'
import { placeRays, raysOf, shineOf, sparksAround } from './rarity'
import type { Glyph } from './render'
import { placeWithSmoke } from './smoke'

const CRACK_STARTS: Readonly<Record<string, number>> = { crack1: 6, crack2: 16, crack3: 25 }
const OPEN_TICK = 31
const JOLT_TICKS = 6
const FLASH_TICKS = 2
const CUP_REST_TICKS = 7
const RAY_FADE_TICKS = 12
const EGG_TURN = -0.196
const EGG_CENTER: Vector = [0, 0, 0.42]
const LID_HINGE: Vector = [-0.3, 0, 0.46]
const HIDDEN = stretch(0, 0, 0)

const share = (tick: number, from: number, to: number) => Math.max(0, Math.min(1, (tick - from) / (to - from)))

const joltAt = (tick: number) =>
  Object.values(CRACK_STARTS)
    .map(start => tick - start)
    .filter(since => since >= 0 && since < JOLT_TICKS)
    .reduce((sum, since) => sum + Math.cos(since * 2.4) * 0.15 * (1 - since / JOLT_TICKS), 0)

const rumbleAt = (tick: number) => (tick < REVEAL_TICK ? Math.sin(tick * 2.7) * 0.07 * share(tick, CRACK_STARTS['crack3']!, REVEAL_TICK) : 0)

const placeLid = (tick: number) => {
  const opening = share(tick, OPEN_TICK - 2, REVEAL_TICK)
  const flight = Math.max(0, tick - REVEAL_TICK)

  return chain(move(flight * 0.07, 0, opening * 0.05 + flight * 0.2), around(LID_HINGE, rollBy(-opening * 0.16)), around(EGG_CENTER, rollBy(flight * 0.3)))
}

const placeCup = (tick: number) => move(0, 0, -Math.max(0, tick - REVEAL_TICK - CUP_REST_TICKS) * 0.16)

const placeGlow = (tick: number) => {
  const flash = tick - REVEAL_TICK
  if (tick < OPEN_TICK || flash > FLASH_TICKS) return HIDDEN

  const size = flash < 0 ? 1 : 1.25 + flash * 0.3

  return around(EGG_CENTER, stretch(size, size, size))
}

const placeEggPart = (joint: string, tick: number): Matrix => {
  const isOpen = tick >= OPEN_TICK

  if (joint === 'shell') return isOpen ? HIDDEN : IDENTITY
  if (joint === 'glow') return placeGlow(tick)
  if (joint in CRACK_STARTS) return isOpen || tick < CRACK_STARTS[joint]! ? HIDDEN : IDENTITY
  if (joint === 'lidspot') return isOpen ? placeLid(tick) : IDENTITY
  if (joint === 'cupspot') return placeCup(tick)
  if (!isOpen) return HIDDEN

  return joint === 'lid' ? placeLid(tick) : placeCup(tick)
}

const placeCrackingEgg = (tick: number) => {
  const root = chain(yawBy(EGG_TURN), rollBy(joltAt(tick) + rumbleAt(tick)))

  return ({ joint }: Part) => chain(root, placeEggPart(joint, tick))
}

const raySizeAt = (tick: number) => share(tick, 0, OPEN_TICK) * (1 - share(tick, ACT_TICKS.crack - RAY_FADE_TICKS, ACT_TICKS.crack - 1))

export const hatchScene = (life: Life, situation: Situation, element: Element | null, rarity: Rarity | null, egg: readonly Part[], buddy: readonly Part[]) => {
  const shine = shineOf(rarity)
  const rays = raysOf(shine)
  const rayParts = new Set(rays)
  const rayPlace = placeRays(life.actTick, raySizeAt(life.actTick))
  const scene = hatchWithoutShine(life, situation, element, egg, buddy)

  return {
    parts: [...rays, ...scene.parts],
    place: (part: Part) => (rayParts.has(part) ? rayPlace : scene.place(part)),
    glyphs: [...scene.glyphs, ...sparksAround(shine, life.actTick)],
  }
}

const hatchWithoutShine = (life: Life, situation: Situation, element: Element | null, egg: readonly Part[], buddy: readonly Part[]) => {
  const tick = life.actTick
  const placeEgg = placeCrackingEgg(tick)

  if (tick < REVEAL_TICK) {
    const { glyph, color } = sparkOf(element)
    const glyphs: Glyph[] = rise(glyph, color, tick - OPEN_TICK, [[0.15, 0.5, 0], [0.88, 0.45, 2], [0.24, 0.3, 4]])

    return { parts: egg, place: placeEgg, glyphs }
  }

  const hatchling: Life = { ...life, act: 'hatch', actTick: Math.min(tick - REVEAL_TICK, ACT_TICKS.hatch) }
  const { parts: body, place: placeBuddy } = placeWithSmoke(buddy, hatchling, situation)
  const eggParts = new Set(egg)

  return {
    parts: [...egg, ...body],
    place: (part: Part) => (eggParts.has(part) ? placeEgg(part) : placeBuddy(part)),
    glyphs: glyphsOf(hatchling, element),
  }
}

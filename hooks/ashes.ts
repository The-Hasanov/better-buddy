import { EMPTY, packColor } from './render'
import type { Fineness } from './render'

export type Picture = { columns: number; rows: number; fine: Fineness; samples: Int32Array }
export const ASH_TICKS = 62

export const flakeOf = ({ x, y }: Fineness): Fineness => ({ x: x / 2, y: Math.floor(y / 2) })
const FLAKES_PER_SOURCE = 3
const LAST_START = 0.55
const CHAR_TICKS = 6
const SHORTEST_FLIGHT = 9
const LONGEST_FLIGHT = 27
const CHAR = 0x2a2628
const ASHES = [0x1c1a1c, 0x1c1a1c, 0x37333a, 0x4f4a50]
const SHARES = { inward: 0.55, breeze: 0.25, chance: 0.2 }

const chanceOf = (seed: number) => {
  const wave = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453

  return wave - Math.floor(wave)
}

const depthsOf = ({ columns, fine, samples }: Picture) => {
  const width = columns * fine.x
  const depths = new Int16Array(samples.length)
  let edge: number[] = []
  for (let at = 0; at < samples.length; at += 1) if (samples[at] === EMPTY) edge.push(at)

  for (let depth = 1; edge.length > 0; depth += 1) {
    const next: number[] = []
    for (const at of edge) {
      for (const near of [at - 1, at + 1, at - width, at + width]) {
        if (near < 0 || near >= samples.length || samples[near] === EMPTY || depths[near] !== 0) continue

        depths[near] = depth
        next.push(near)
      }
    }
    edge = next
  }

  return depths
}

const startsByPicture = new WeakMap<Picture, Float32Array>()

const startsOf = (picture: Picture) => {
  const known = startsByPicture.get(picture)
  if (known) return known

  const width = picture.columns * picture.fine.x
  const depths = depthsOf(picture)
  const deepest = depths.reduce((most, depth) => Math.max(most, depth), 1)
  const starts = Float32Array.from(depths, (depth, at) => {
    const share = (depth / deepest) * SHARES.inward + (1 - (at % width) / width) * SHARES.breeze + chanceOf(at) * SHARES.chance

    return share * LAST_START * ASH_TICKS
  })
  startsByPicture.set(picture, starts)

  return starts
}

const charred = (paint: number, share: number) => {
  const channel = (shift: number) => ((paint >> shift) & 255) + (((CHAR >> shift) & 255) - ((paint >> shift) & 255)) * share

  return packColor(channel(16), channel(8), channel(0))
}

export const burnAway = (picture: Picture, tick: number): Int32Array => {
  const starts = startsOf(picture)

  return picture.samples.map((paint, at) => {
    const wait = starts[at]! - tick
    if (paint === EMPTY || wait <= 0) return EMPTY

    return wait < CHAR_TICKS ? charred(paint, 1 - wait / CHAR_TICKS) : paint
  })
}

export const scatterAshes = (picture: Picture, tick: number, put: (x: number, y: number, paint: number) => void) => {
  const starts = startsOf(picture)
  const grain = flakeOf(picture.fine)
  const sources = Math.floor((picture.rows * picture.fine.y) / grain.y) * picture.columns * (picture.fine.x / grain.x)
  const width = picture.columns * picture.fine.x

  for (let source = 0; source < sources; source += 1) {
    const sourceX = source % (width / grain.x)
    const sourceY = Math.floor(source / (width / grain.x))
    const at = sourceY * grain.y * width + sourceX * grain.x
    const age = tick - starts[at]!
    if (age <= 0 || age > LONGEST_FLIGHT || picture.samples[at] === EMPTY) continue

    for (let flake = 0; flake < FLAKES_PER_SOURCE; flake += 1) {
      const chance = chanceOf(source * FLAKES_PER_SOURCE + flake + 0.5)
      const otherChance = chanceOf(source + flake * 977.7)
      if (age > SHORTEST_FLIGHT + chance * (LONGEST_FLIGHT - SHORTEST_FLIGHT)) continue

      const x = sourceX + age * (0.3 + age * 0.03 + chance * 0.9) + Math.sin(age * 0.45 + otherChance * 6) * 1.3
      const y = sourceY - age * (otherChance * 0.4 + age * 0.018 - 0.06) + Math.sin(age * 0.3 + chance * 6) * 0.8
      put(Math.round(x * grain.x), Math.round(y * grain.y), ASHES[Math.floor(otherChance * ASHES.length)]!)
    }
  }
}

import type { PackedPart } from '../types'
import type { Vector } from './matrix'
import { packPart } from './mesh'

const bend = (value: number, roundness: number) => Math.sign(value) * Math.abs(value) ** roundness

type Form = { rise?: number; section?: number; taper?: number; isLyingAcross?: boolean }
type Detail = { rings: number; sides: number }

const LARGE = 0.15
const MIDDLE = 0.07

const detailFor = (radii: Vector): Detail => {
  const size = Math.max(...radii)
  if (size >= LARGE) return { rings: 10, sides: 16 }

  return size >= MIDDLE ? { rings: 8, sides: 12 } : { rings: 6, sides: 8 }
}

const joinRings = (ringCount: number, sides: number) =>
  Array.from({ length: (ringCount - 1) * sides }, (_, at) => {
    const [ring, side] = [Math.floor(at / sides), at % sides]
    const [a, b] = [ring * sides + side, ring * sides + ((side + 1) % sides)]

    return [a, a + sides, b, b, a + sides, b + sides]
  }).flat()

export const solid = (name: string, color: string, center: Vector, radii: Vector, { rise = 1, section = 1, taper = 0, isLyingAcross = false }: Form = {}): PackedPart => {
  const { rings, sides } = detailFor(radii)
  const points: Vector[] = []

  for (let ring = 0; ring <= rings; ring += 1) {
    const height = bend(Math.cos((ring / rings) * Math.PI), rise)
    const width = Math.sin((ring / rings) * Math.PI) ** rise * (1 - taper * height)

    for (let side = 0; side < sides; side += 1) {
      const turn = (side / sides) * 2 * Math.PI
      const [across, along] = [bend(Math.cos(turn), section) * width, bend(Math.sin(turn), section) * width]
      const [x, y, z] = isLyingAcross ? [height, across, along] : [across, along, height]
      points.push([center[0] + x * radii[0], center[1] + y * radii[1], center[2] + z * radii[2]])
    }
  }

  return packPart(name, color, points, joinRings(rings + 1, sides))
}

export const pivotAt = (part: PackedPart, pivot: Vector): PackedPart => ({ ...part, pivot: pivot.map(value => Math.round(value * 1000)) })

export const box = (roundness: number, taper = 0): Form => ({ rise: roundness, section: roundness, taper })

export type Station = readonly [y: number, halfWidth: number, bottom: number, top: number]

const HULL_SIDES = 20

export const hull = (name: string, color: string, stations: readonly Station[], roundness: number): PackedPart => {
  const ringAt = ([y, halfWidth, bottom, top]: Station) =>
    Array.from({ length: HULL_SIDES }, (_, side): Vector => {
      const turn = ((side + 0.5) / HULL_SIDES) * 2 * Math.PI

      return [bend(Math.cos(turn), roundness) * halfWidth, y, (top + bottom) / 2 + (bend(Math.sin(turn), roundness) * (top - bottom)) / 2]
    })
  const capAt = ([y, , bottom, top]: Station) => Array.from({ length: HULL_SIDES }, (): Vector => [0, y, (top + bottom) / 2])
  const rings = [capAt(stations[0]!), ...stations.map(ringAt), capAt(stations.at(-1)!)]

  return packPart(name, color, rings.flat(), joinRings(rings.length, HULL_SIDES))
}

type Patch = { center: Vector; right: Vector; up: Vector; bulge?: number; roundness?: number }

const patchDetailFor = (halfWidth: number): Detail => (halfWidth >= LARGE ? { rings: 3, sides: 16 } : { rings: 1, sides: 10 })

export const patch = (name: string, color: string, { center, right, up, bulge = 0, roundness = 1 }: Patch): PackedPart => {
  const out: Vector = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]]
  const outLength = Math.hypot(...out)
  const { rings, sides } = patchDetailFor(Math.hypot(...right))
  const points = Array.from({ length: (rings + 1) * sides }, (_, at): Vector => {
    const reach = Math.floor(at / sides) / rings
    const turn = ((at % sides) / sides) * 2 * Math.PI
    const [x, y] = [bend(Math.cos(turn), roundness) * reach, bend(Math.sin(turn), roundness) * reach]
    const lift = (bulge * (1 - reach ** 2)) / outLength
    const along = (axis: 0 | 1 | 2) => center[axis] + right[axis] * x + up[axis] * y + out[axis] * lift

    return [along(0), along(1), along(2)]
  })

  return packPart(name, color, points, joinRings(rings + 1, sides))
}

type Smile = { center: Vector; halfWidth: number; opening: number; curve: number; wrap: number }

const SMILE_STEPS = 10

export const smile = (name: string, color: string, { center: [x, y, z], halfWidth, opening, curve, wrap }: Smile): PackedPart => {
  const points = Array.from({ length: SMILE_STEPS + 1 }, (_, step): Vector[] => {
    const across = (step / SMILE_STEPS) * 2 - 1
    const [front, lip] = [y + wrap * across ** 2, z + curve * across ** 2]

    return [[x + across * halfWidth, front, lip], [x + across * halfWidth, front, lip - opening * (1 - across ** 2) ** 0.5]]
  }).flat()
  const triangles = Array.from({ length: SMILE_STEPS }, (_, step) => [step * 2, step * 2 + 1, step * 2 + 2, step * 2 + 2, step * 2 + 1, step * 2 + 3]).flat()

  return packPart(name, color, points, triangles)
}

import type { PackedPart } from '../types'
import type { Vector } from './matrix'
import { packPart } from './mesh'

const RINGS = 12
const SIDES = 20

const bend = (value: number, roundness: number) => Math.sign(value) * Math.abs(value) ** roundness

type Form = { rise?: number; section?: number; taper?: number; isLyingAcross?: boolean }

export const solid = (name: string, color: string, center: Vector, radii: Vector, { rise = 1, section = 1, taper = 0, isLyingAcross = false }: Form = {}): PackedPart => {
  const points: Vector[] = []
  const triangles: number[] = []

  for (let ring = 0; ring <= RINGS; ring += 1) {
    const height = bend(Math.cos((ring / RINGS) * Math.PI), rise)
    const width = Math.sin((ring / RINGS) * Math.PI) ** rise * (1 - taper * height)

    for (let side = 0; side < SIDES; side += 1) {
      const turn = (side / SIDES) * 2 * Math.PI
      const [across, along] = [bend(Math.cos(turn), section) * width, bend(Math.sin(turn), section) * width]
      const [x, y, z] = isLyingAcross ? [height, across, along] : [across, along, height]
      points.push([center[0] + x * radii[0], center[1] + y * radii[1], center[2] + z * radii[2]])
      if (ring === RINGS) continue

      const [a, b] = [ring * SIDES + side, ring * SIDES + ((side + 1) % SIDES)]
      triangles.push(a, a + SIDES, b, b, a + SIDES, b + SIDES)
    }
  }

  return packPart(name, color, points, triangles)
}

export const pivotAt = (part: PackedPart, pivot: Vector): PackedPart => ({ ...part, pivot: pivot.map(value => Math.round(value * 1000)) })

export const box = (roundness: number, taper = 0): Form => ({ rise: roundness, section: roundness, taper })

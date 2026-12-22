import type { PackedModel, PackedPart } from '../types'
import type { Vector } from './matrix'

export type Part = {
  joint: string
  color: Vector
  isGlowing: boolean
  pivot: Vector
  positions: Float32Array
  normals: Float32Array
  triangles: Uint16Array
}

const SIDED = ['eye', 'ear', 'wing', 'arm', 'leg']

export const jointOf = (name: string) => {
  const [group = name, side = ''] = name.split('_')

  return SIDED.includes(group) && (side === 'left' || side === 'right') ? `${group}_${side}` : group
}

const packNumbers = (values: readonly number[]) =>
  btoa(Array.from(new Uint8Array(Int16Array.from(values).buffer), byte => String.fromCharCode(byte)).join(''))
const unpackNumbers = (text: string) => new Int16Array(Uint8Array.from(atob(text), letter => letter.charCodeAt(0)).buffer)

const parseColor = (hex: string): Vector => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as unknown as Vector

const smoothNormals = (positions: Float32Array, triangles: Uint16Array) => {
  const normals = new Float32Array(positions.length)

  for (let at = 0; at < triangles.length; at += 3) {
    const [a, b, c] = [triangles[at]! * 3, triangles[at + 1]! * 3, triangles[at + 2]! * 3]
    const [ux, uy, uz] = [0, 1, 2].map(axis => positions[b + axis]! - positions[a + axis]!) as [number, number, number]
    const [vx, vy, vz] = [0, 1, 2].map(axis => positions[c + axis]! - positions[a + axis]!) as [number, number, number]
    const face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]

    for (const corner of [a, b, c]) for (const axis of [0, 1, 2]) normals[corner + axis]! += face[axis]!
  }

  return normals
}

export const unpackModel = ({ unit, parts }: PackedModel): Part[] =>
  parts.map(({ name, color, pivot, vertices, triangles }) => {
    const positions = Float32Array.from(unpackNumbers(vertices), value => value / unit)
    const indices = Uint16Array.from(unpackNumbers(triangles))

    return {
      joint: jointOf(name),
      isGlowing: name.startsWith('eye'),
      color: parseColor(color),
      pivot: pivot.map(value => value / unit) as unknown as Vector,
      positions,
      normals: smoothNormals(positions, indices),
      triangles: indices,
    }
  })

export const isPackedModel = (value: unknown): value is PackedModel => {
  const model = value as PackedModel | null

  return (
    model?.version === 1 &&
    typeof model.unit === 'number' &&
    Array.isArray(model.parts) &&
    model.parts.length > 0 &&
    model.parts.every(part => /^#[0-9a-f]{6}$/i.test(part.color) && typeof part.vertices === 'string' && typeof part.triangles === 'string')
  )
}

const RINGS = 14
const SIDES = 18

const blob = (name: string, color: string, center: Vector, radii: Vector, taper = 0): PackedPart => {
  const vertices: number[] = []
  const triangles: number[] = []

  for (let ring = 0; ring <= RINGS; ring += 1) {
    const height = Math.cos((ring / RINGS) * Math.PI)
    const width = Math.sin((ring / RINGS) * Math.PI) * (1 - taper * height)

    for (let side = 0; side < SIDES; side += 1) {
      const turn = (side / SIDES) * 2 * Math.PI
      const point = [Math.cos(turn) * width, Math.sin(turn) * width, height]
      vertices.push(...point.map((value, axis) => Math.round((center[axis]! + value * radii[axis]!) * 1000)))

      if (ring < RINGS) {
        const [a, b] = [ring * SIDES + side, ring * SIDES + ((side + 1) % SIDES)]
        triangles.push(a, a + SIDES, b, b, a + SIDES, b + SIDES)
      }
    }
  }

  return { name, color, pivot: [0, 0, 0], vertices: packNumbers(vertices), triangles: packNumbers(triangles) }
}

export const buildEgg = (shell: string, spots: string): PackedModel => ({
  version: 1,
  id: 'egg',
  unit: 1000,
  parts: [
    blob('body', shell, [0, 0, 0.42], [0.32, 0.32, 0.42], 0.18),
    blob('body_spot', spots, [-0.13, -0.24, 0.5], [0.09, 0.07, 0.1]),
    blob('body_spot', spots, [0.15, -0.26, 0.3], [0.08, 0.06, 0.08]),
    blob('body_spot', spots, [0.1, -0.2, 0.66], [0.06, 0.05, 0.06]),
    blob('body_spot', spots, [-0.18, -0.24, 0.22], [0.06, 0.05, 0.06]),
    blob('body_spot', spots, [-0.29, -0.05, 0.36], [0.05, 0.08, 0.09]),
    blob('body_spot', spots, [0.28, -0.06, 0.5], [0.05, 0.08, 0.08]),
  ],
})

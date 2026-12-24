import type { PackedPart } from '../types'
import { around, IDENTITY, rollBy } from './matrix'
import type { Matrix, Vector } from './matrix'
import { blob, packPart, unpackModel } from './mesh'
import type { Part } from './mesh'

export const SWING_TOP = 1.75
export const PLATFORM_HEIGHT = 1.05
export const BALL_RADIUS = 0.17

const add = (...vectors: readonly Vector[]): Vector => [0, 1, 2].map(axis => vectors.reduce((sum, vector) => sum + vector[axis]!, 0)) as unknown as Vector
const scale = (vector: Vector, by: number): Vector => [vector[0] * by, vector[1] * by, vector[2] * by]
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export const beam = (name: string, color: string, from: Vector, to: Vector, halfHeight: number, halfDepth = halfHeight): PackedPart => {
  const along = scale(add(to, scale(from, -1)), 0.5)
  const length = Math.hypot(...along)
  const forward = scale(along, 1 / length)
  const depth: Vector = Math.abs(forward[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
  const up = cross(forward, depth)
  const upright = scale(up, halfHeight / Math.hypot(...up))
  const sideways = scale(cross(upright, forward), halfDepth / halfHeight)
  const center = scale(add(from, to), 0.5)
  const points: Vector[] = []
  const triangles: number[] = []

  for (const [normal, first, second] of [[along, sideways, upright], [sideways, upright, along], [upright, along, sideways]] as const) {
    for (const side of [1, -1]) {
      const [right, left] = side === 1 ? [first, second] : [second, first]
      const middle = add(center, scale(normal, side))
      const at = points.length

      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) points.push(add(middle, scale(right, x), scale(left, y)))
      triangles.push(at, at + 1, at + 2, at, at + 2, at + 3)
    }
  }

  return packPart(name, color, points, triangles)
}

const build = (parts: PackedPart[]) => unpackModel({ version: 1, id: 'equipment', unit: 1000, parts })
const bothSides = (draw: (side: 1 | -1) => PackedPart) => [draw(-1), draw(1)]

const WOOD = '#a9713f'
const POLE = '#f4c542'
const SEAT = '#e8574f'
const FRAME = '#4f8fe0'

export const SLIDE = build([
  ...bothSides(side => beam('ladder', POLE, [-1.05, side * 0.2, 0], [-0.72, side * 0.2, 1.35], 0.035)),
  ...[0.2, 0.45, 0.7, 0.95].map(height => beam('ladder', POLE, [-1.05 + height * 0.25, -0.2, height], [-1.05 + height * 0.25, 0.2, height], 0.03)),
  ...bothSides(side => beam('post', POLE, [-0.4, side * 0.24, 0], [-0.4, side * 0.24, PLATFORM_HEIGHT], 0.04)),
  beam('platform', FRAME, [-0.78, 0, PLATFORM_HEIGHT - 0.04], [-0.34, 0, PLATFORM_HEIGHT - 0.04], 0.04, 0.27),
  beam('chute', SEAT, [-0.36, 0, PLATFORM_HEIGHT - 0.04], [0.8, 0, 0.17], 0.03, 0.26),
  beam('chute', SEAT, [0.78, 0, 0.16], [1.12, 0, 0.12], 0.03, 0.26),
  beam('rail', '#ff8a7a', [-0.36, 0.26, PLATFORM_HEIGHT + 0.06], [0.82, 0.26, 0.27], 0.06, 0.03),
])

export const SWING = build([
  ...bothSides(side => beam('frame', FRAME, [-0.8, side * 0.42, 0], [0, side * 0.42, SWING_TOP], 0.045)),
  ...bothSides(side => beam('frame', FRAME, [0.8, side * 0.42, 0], [0, side * 0.42, SWING_TOP], 0.045)),
  beam('frame', FRAME, [0, -0.5, SWING_TOP], [0, 0.5, SWING_TOP], 0.055),
  ...bothSides(side => beam('seat', '#efe6d0', [0, side * 0.28, 0.34], [0, side * 0.28, SWING_TOP], 0.018)),
  beam('seat', SEAT, [-0.24, 0, 0.32], [0.24, 0, 0.32], 0.035, 0.32),
])

export const TREE = build([
  beam('trunk', WOOD, [0, 0, 0], [0.05, 0, 1.2], 0.13),
  blob('crown', '#4d9a4a', [-0.42, 0, 1.45], [0.55, 0.5, 0.45]),
  blob('crown', '#468f45', [0.46, 0.05, 1.4], [0.52, 0.5, 0.42]),
  blob('crown', '#5fae55', [0.04, -0.05, 1.85], [0.6, 0.5, 0.5]),
])

export const NEST = build([
  blob('nest', WOOD, [0, 0, 0.1], [0.5, 0.4, 0.13]),
  blob('straw', '#d9ab62', [0, -0.03, 0.17], [0.42, 0.32, 0.1]),
])

export const BALL = build([
  blob('ball', '#fdf6ec', [0, 0, 0], [BALL_RADIUS, BALL_RADIUS, BALL_RADIUS]),
  ...([[0, -0.1, 0.09], [0.11, -0.07, -0.05], [-0.11, -0.07, -0.05], [0, 0.1, -0.09]] as const).map(center => blob('patch', SEAT, center, [0.085, 0.085, 0.085])),
])

export const APPLE = build([
  blob('apple', '#e0393e', [0, 0, 0], [0.12, 0.12, 0.11]),
  blob('leaf', '#8fd45a', [0.05, -0.03, 0.12], [0.06, 0.04, 0.035]),
])

export const turnSwing = (angle: number) => ({ joint }: Part): Matrix => (joint === 'seat' ? around([0, 0, SWING_TOP], rollBy(angle)) : IDENTITY)

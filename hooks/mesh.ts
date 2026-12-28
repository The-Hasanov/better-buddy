import type { Element, PackedModel, PackedPart } from '../types'
import { eggLookOf } from './elements'
import type { EggLook } from './elements'
import type { Vector } from './matrix'

export type Part = {
  joint: string
  color: Vector
  isGlowing: boolean
  isSoft?: boolean
  pivot: Vector
  positions: Float32Array
  normals: Float32Array
  triangles: Uint16Array
}

const SIDED = ['eye', 'ear', 'wing', 'arm', 'leg', 'brow']

export const jointOf = (name: string) => {
  const [group = name, side = ''] = name.split('_')
  if (group === 'wheel') return `${group}_${side}`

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
      isGlowing: name.startsWith('eye') || name.startsWith('pupil') || name === 'glow' || name.endsWith('_glow'),
      color: parseColor(color),
      pivot: pivot.map(value => value / unit) as unknown as Vector,
      positions,
      normals: smoothNormals(positions, indices),
      triangles: indices,
    }
  })

const LOBE_REACH = 0.52
const LOBE_RADIUS = 0.56
const CLOUD_CORE = 0.74
const GOLDEN_TURN = 2.39996

const lobesOf = (seed: number, count: number): Vector[] =>
  Array.from({ length: count }, (_, lobe) => {
    const height = 1 - ((lobe + 0.5) / count) * 2
    const turn = lobe * GOLDEN_TURN + seed
    const width = Math.sqrt(1 - height ** 2)

    return [Math.cos(turn) * width * LOBE_REACH, Math.sin(turn) * width * LOBE_REACH, height * LOBE_REACH]
  })

const reachOfLobe = (direction: readonly number[], lobe: Vector) => {
  const along = direction[0]! * lobe[0] + direction[1]! * lobe[1] + direction[2]! * lobe[2]
  const inside = along ** 2 - LOBE_REACH ** 2 + LOBE_RADIUS ** 2

  return inside > 0 ? along + Math.sqrt(inside) : 0
}

export const buildCloud = (color: string, seed: number, lobeCount = 9): Part => {
  const [ball] = unpackModel({ version: 1, id: 'cloud', unit: 1000, parts: [blob('smoke', color, [0, 0, 0], [1, 1, 1])] })
  const lobes = lobesOf(seed, lobeCount)
  const positions = ball!.positions.slice()
  for (let at = 0; at < positions.length; at += 3) {
    const direction = [positions[at]!, positions[at + 1]!, positions[at + 2]!]
    const reach = Math.max(CLOUD_CORE, ...lobes.map(lobe => reachOfLobe(direction, lobe)))
    for (const axis of [0, 1, 2]) positions[at + axis] = direction[axis]! * reach
  }

  return { ...ball!, positions, normals: smoothNormals(positions, ball!.triangles), isSoft: true }
}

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

export const blob = (name: string, color: string, center: Vector, radii: Vector, taper = 0): PackedPart => {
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

const EGG_CENTER: Vector = [0, 0, 0.42]
const EGG_RADII: Vector = [0.32, 0.32, 0.42]
const EGG_TAPER = 0.18
const GLOW_SHARE = 0.88
const RIBBON_LIFT = 1.02
const CRACK_LIFT = 1.035
const LONGEST_PIECE = 0.04
const CRACK_HALF_WIDTH = 0.016
const SIDE_WIDTH = 0.11

const blobShell = (name: string, shell: string) => blob(name, shell, EGG_CENTER, EGG_RADII, EGG_TAPER)

export const packPart = (name: string, color: string, points: readonly Vector[], triangles: readonly number[]): PackedPart => ({
  name, color, pivot: [0, 0, 0], vertices: packNumbers(points.flat().map(value => Math.round(value * 1000))), triangles: packNumbers(triangles),
})

const rimHeight = (side: number) => 0.46 + (side % 2 === 0 ? 0.045 : -0.045)

const eggPoint = (side: number, height: number, lift = 1): Vector => {
  const level = Math.max(-1, Math.min(1, (height - EGG_CENTER[2]) / EGG_RADII[2]))
  const width = Math.sqrt(1 - level * level) * (1 - EGG_TAPER * level) * EGG_RADII[0] * lift
  const turn = (side / SIDES) * 2 * Math.PI

  return [Math.cos(turn) * width, Math.sin(turn) * width, height]
}

const halfShell = (name: string, color: string, end: 0 | 1): PackedPart => {
  const pole = EGG_CENTER[2] + (end === 1 ? EGG_RADII[2] : -EGG_RADII[2])
  const heightAt = (ring: number, side: number) => pole + (rimHeight(side) - pole) * Math.sin((ring / RINGS) * (Math.PI / 2)) ** 2
  const points: Vector[] = []
  const triangles: number[] = []

  for (let ring = 0; ring <= RINGS; ring += 1) {
    for (let side = 0; side < SIDES; side += 1) {
      points.push(eggPoint(side, heightAt(ring, side)))
      if (ring === RINGS) continue

      const [a, b] = [ring * SIDES + side, ring * SIDES + ((side + 1) % SIDES)]
      const [first, second] = end === 1 ? [a, b] : [b, a]
      triangles.push(first, first + SIDES, second, second, first + SIDES, second + SIDES)
    }
  }

  return packPart(name, color, points, triangles)
}

type Spot = readonly [side: number, height: number]
type Line = readonly Spot[]

const splitIntoPieces = (line: Line): Line =>
  line.flatMap((spot, index): Spot[] => {
    const next = line[index + 1]
    if (!next) return [spot]

    const [along, up] = [next[0] - spot[0], next[1] - spot[1]]
    const pieces = Math.ceil(Math.hypot(along * SIDE_WIDTH, up) / LONGEST_PIECE)

    return Array.from({ length: pieces }, (_, piece) => [spot[0] + (along * piece) / pieces, spot[1] + (up * piece) / pieces] as const)
  })

const ribbon = (name: string, color: string, halfWidth: number, lines: readonly Line[], lift = RIBBON_LIFT): PackedPart => {
  const points: Vector[] = []
  const triangles: number[] = []

  for (const line of lines.map(splitIntoPieces)) {
    line.slice(1).forEach(([toSide, toHeight], index) => {
      const [fromSide, fromHeight] = line[index]!
      const [along, up] = [(toSide - fromSide) * SIDE_WIDTH, toHeight - fromHeight]
      const share = halfWidth / Math.hypot(along, up)
      const [sideShift, heightShift] = [(-up * share) / SIDE_WIDTH, along * share]
      const at = points.length

      points.push(
        eggPoint(fromSide + sideShift, fromHeight + heightShift, lift),
        eggPoint(fromSide - sideShift, fromHeight - heightShift, lift),
        eggPoint(toSide + sideShift, toHeight + heightShift, lift),
        eggPoint(toSide - sideShift, toHeight - heightShift, lift),
      )
      triangles.push(at, at + 1, at + 2, at + 2, at + 1, at + 3)
    })
  }

  return packPart(name, color, points, triangles)
}

const crackLine = (name: string, color: string, ...lines: readonly Line[]) => ribbon(name, color, CRACK_HALF_WIDTH, lines, CRACK_LIFT)
const alongRim = (from: number, to: number): Line => Array.from({ length: to - from + 1 }, (_, step) => [from + step, rimHeight(from + step)] as const)

const around = (step: number, heightAt: (side: number, index: number) => number): Line =>
  Array.from({ length: SIDES / step + 1 }, (_, index) => [index * step, heightAt(index * step, index)] as const)
const wave = (height: number, depth: number) => around(0.5, side => height + Math.sin((side / 3) * 2 * Math.PI) * depth)
const flames = (low: number, high: number) => around(1, (_, index) => (index % 2 === 0 ? low : high))
const ring = (height: number) => around(1, () => height)
const spiral = (from: number, to: number) => around(0.5, side => from + ((to - from) * side) / SIDES)
const bolt = (side: number, top: number, length: number): Line => [
  [side + 0.35, top], [side - 0.35, top - length * 0.5], [side + 0.4, top - length * 0.45], [side - 0.3, top - length],
]

const QUESTION_HOOK: Line = [[12.6, 0.57], [12.9, 0.66], [14, 0.7], [15.1, 0.66], [15.3, 0.57], [14.2, 0.48]]
const QUESTION_FOOT: readonly Line[] = [[[14.2, 0.48], [14, 0.35]], [[14, 0.24], [14, 0.2]]]

const spotsOf = (upper: string, lower: string, colors: readonly [string, string, string]) => [
  blob(upper, colors[0], [-0.13, -0.21, 0.6], [0.08, 0.07, 0.08]),
  blob(upper, colors[1], [0.1, -0.17, 0.7], [0.06, 0.05, 0.06]),
  blob(upper, colors[2], [0.23, -0.1, 0.61], [0.05, 0.07, 0.07]),
  blob(lower, colors[0], [0.15, -0.26, 0.28], [0.08, 0.06, 0.08]),
  blob(lower, colors[1], [-0.18, -0.24, 0.22], [0.06, 0.05, 0.06]),
  blob(lower, colors[2], [-0.29, -0.05, 0.32], [0.05, 0.08, 0.08]),
]

const patternOf = (element: Element | null, { spots, accent, glow }: EggLook, upper: string, lower: string): PackedPart[] => {
  switch (element) {
    case 'water':
      return [ribbon(upper, spots, 0.03, [wave(0.66, 0.025)]), ribbon(lower, spots, 0.035, [wave(0.3, 0.03)]), ribbon(lower, accent, 0.035, [wave(0.17, 0.025)])]
    case 'fire':
      return [
        ribbon(lower, spots, 0.035, [flames(0.2, 0.36)]),
        ribbon(lower, spots, 0.05, [ring(0.18)]),
        ribbon(lower, accent, 0.05, [ring(0.09)]),
        ribbon(upper, spots, 0.022, [flames(0.72, 0.66)]),
      ]
    case 'light':
      return [
        ribbon(upper, spots, 0.022, [ring(0.7)]),
        ribbon(lower, spots, 0.022, [ring(0.2)]),
        ...spotsOf(upper, lower, [spots, accent, spots]).filter((_, index) => index % 3 < 2),
      ]
    case 'chaos':
      return [ribbon(upper, accent, 0.022, [spiral(0.56, 0.78)]), ribbon(lower, accent, 0.022, [spiral(0.08, 0.36)]), ...spotsOf(upper, lower, [spots, glow, spots])]
    case 'electric':
      return [ribbon(upper, spots, 0.022, [bolt(11.5, 0.76, 0.2), bolt(15, 0.72, 0.17)]), ribbon(lower, spots, 0.026, [bolt(13.3, 0.37, 0.28)]), ribbon(lower, accent, 0.022, [bolt(10.6, 0.34, 0.22), bolt(16, 0.34, 0.22)])]
    case 'grass':
      return [ribbon(lower, spots, 0.03, [flames(0.16, 0.3)]), ribbon(lower, spots, 0.07, [ring(0.1)]), ...spotsOf(upper, lower, [spots, accent, accent]).filter((_, index) => index < 3)]
    case 'ice':
      return [ribbon(upper, spots, 0.03, [flames(0.57, 0.7)]), ribbon(upper, spots, 0.05, [ring(0.74)]), ribbon(lower, accent, 0.022, [flames(0.16, 0.26), flames(0.26, 0.16)])]
    case 'rock':
      return [...spotsOf(upper, lower, [spots, spots, spots]), ribbon(lower, accent, 0.018, [around(1, (side, index) => 0.33 + (index % 3) * 0.035 - (side % 2) * 0.03)]), ribbon(upper, accent, 0.018, [around(1, (_, index) => 0.7 - (index % 3) * 0.03)])]
    default:
      return [ribbon(upper, spots, 0.034, [QUESTION_HOOK]), ribbon(lower, spots, 0.034, QUESTION_FOOT)]
  }
}

export const buildEgg = (element: Element | null): PackedModel => {
  const look = eggLookOf(element)

  return { version: 1, id: 'egg', unit: 1000, parts: [blobShell('body', look.shell), ...patternOf(element, look, 'body_spot', 'body_spot')] }
}

export const buildCrackingEgg = (element: Element | null): PackedModel => {
  const look = eggLookOf(element)

  return {
    version: 1,
    id: 'cracking-egg',
    unit: 1000,
    parts: [
      blobShell('shell', look.shell),
      halfShell('lid', look.shell, 1),
      halfShell('cup', look.shell, 0),
      blob('glow', look.glow, EGG_CENTER, EGG_RADII.map(radius => radius * GLOW_SHARE) as unknown as Vector, EGG_TAPER),
      crackLine('crack1', look.crack, alongRim(13, 15), [[14, rimHeight(14)], [14.4, 0.6], [14, 0.66]]),
      crackLine('crack2', look.crack, alongRim(15, 18), [[15, rimHeight(15)], [14.7, 0.3], [15.2, 0.22]]),
      crackLine('crack3', look.crack, alongRim(9, 13), [[12, rimHeight(12)], [11.6, 0.62], [12.1, 0.72]], [[11, rimHeight(11)], [11.4, 0.28]]),
      ...patternOf(element, look, 'lidspot', 'cupspot'),
    ],
  }
}

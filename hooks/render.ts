import type { Matrix } from './matrix'
import type { Part } from './mesh'

export type Size = { columns: number; rows: number }
export type Run = { text: string; color?: string; backgroundColor?: string }
export type Glyph = { text: string; color: string; x: number; y: number }
type Paint = readonly [number, number, number]
type Sample = Paint | undefined
type Fineness = { x: number; y: number }

const LARGE_ROWS = 16
const SMOOTH: Fineness = { x: 2, y: 4 }
const QUICK: Fineness = { x: 1, y: 2 }
const VIEW_HEIGHT = 1.24
const VIEW_FLOOR = -0.07
const CAMERA_DISTANCE = 5
const CAMERA_PITCH = 0.17
const LIGHT: Paint = [-0.44, 0.68, -0.59]
const COLOR_STEP = 12
const QUADRANTS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█']

const placeVertices = ({ positions, normals }: Part, matrix: Matrix, width: number, height: number) => {
  const placed = new Float32Array((positions.length / 3) * 4)
  const [pitchCos, pitchSin] = [Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH)]
  const scale = height / VIEW_HEIGHT

  for (let from = 0, to = 0; from < positions.length; from += 3, to += 4) {
    const [px, py, pz] = [positions[from]!, positions[from + 1]!, positions[from + 2]!]
    const [nx, ny, nz] = [normals[from]!, normals[from + 1]!, normals[from + 2]!]
    const x = matrix[0] * px + matrix[1] * py + matrix[2] * pz + matrix[3]
    const y = matrix[4] * px + matrix[5] * py + matrix[6] * pz + matrix[7]
    const z = matrix[8] * px + matrix[9] * py + matrix[10] * pz + matrix[11]
    const normalX = matrix[0] * nx + matrix[1] * ny + matrix[2] * nz
    const normalY = matrix[4] * nx + matrix[5] * ny + matrix[6] * nz
    const normalZ = matrix[8] * nx + matrix[9] * ny + matrix[10] * nz
    const up = z * pitchCos + y * pitchSin
    const depth = y * pitchCos - z * pitchSin
    const zoom = CAMERA_DISTANCE / (CAMERA_DISTANCE + depth)
    const length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ) || 1
    const lit =
      (normalX * LIGHT[0] + (normalZ * pitchCos + normalY * pitchSin) * LIGHT[1] + (normalY * pitchCos - normalZ * pitchSin) * LIGHT[2]) / length

    placed[to] = width / 2 + x * zoom * scale
    placed[to + 1] = height - (up * zoom - VIEW_FLOOR) * scale
    placed[to + 2] = depth
    placed[to + 3] = lit
  }

  return placed
}

const toneOf = (color: Paint, lit: number, isGlowing: boolean): Paint => {
  if (isGlowing) return color

  const strength = 0.5 + 0.56 * Math.max(0, lit)
  const shine = Math.max(0, lit) ** 18 * 46

  return [color[0] * strength + shine, color[1] * strength + shine, color[2] * strength + shine]
}

const createCanvas = (width: number, height: number) => ({
  width,
  height,
  depths: new Float32Array(width * height).fill(Infinity),
  paints: new Array<Sample>(width * height),
})

type Canvas = ReturnType<typeof createCanvas>

const drawPart = (canvas: Canvas, part: Part, matrix: Matrix) => {
  const { width, height, depths, paints } = canvas
  const placed = placeVertices(part, matrix, width, height)
  const { triangles, color, isGlowing } = part

  for (let at = 0; at < triangles.length; at += 3) {
    const [a, b, c] = [triangles[at]! * 4, triangles[at + 1]! * 4, triangles[at + 2]! * 4]
    const [ax, ay, bx, by, cx, cy] = [placed[a]!, placed[a + 1]!, placed[b]!, placed[b + 1]!, placed[c]!, placed[c + 1]!]
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)

    if (Math.abs(area) < 1e-9) continue

    const left = Math.max(0, Math.floor(Math.min(ax, bx, cx)))
    const right = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)))
    const top = Math.max(0, Math.floor(Math.min(ay, by, cy)))
    const bottom = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)))

    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const shareB = ((x + 0.5 - ax) * (cy - ay) - (cx - ax) * (y + 0.5 - ay)) / area
        const shareC = ((bx - ax) * (y + 0.5 - ay) - (x + 0.5 - ax) * (by - ay)) / area
        const shareA = 1 - shareB - shareC

        if (shareA < 0 || shareB < 0 || shareC < 0) continue

        const depth = shareA * placed[a + 2]! + shareB * placed[b + 2]! + shareC * placed[c + 2]!
        const pixel = y * width + x

        if (depth < depths[pixel]!) {
          depths[pixel] = depth
          paints[pixel] = toneOf(color, shareA * placed[a + 3]! + shareB * placed[b + 3]! + shareC * placed[c + 3]!, isGlowing)
        }
      }
    }
  }
}

const EDGE_GAP = 150

const meanOf = (paints: readonly Paint[]) =>
  [0, 1, 2].map(axis => paints.reduce((sum, paint) => sum + paint[axis]!, 0) / paints.length) as unknown as Paint

const gapBetween = (a: Paint, b: Paint) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])

const farthestPair = (paints: readonly Paint[]): [Paint, Paint] => {
  let pair: [Paint, Paint] = [paints[0]!, paints[0]!]

  for (const first of paints) for (const second of paints) if (gapBetween(first, second) > gapBetween(...pair)) pair = [first, second]

  return pair
}

const dominantOf = (samples: readonly Sample[]): Sample => {
  const filled = samples.filter(sample => sample !== undefined)

  if (filled.length === 0 || filled.length * 2 < samples.length) return undefined

  const [first, second] = farthestPair(filled)
  if (gapBetween(first, second) < EDGE_GAP) return meanOf(filled)

  const nearFirst = filled.filter(paint => gapBetween(paint, first) <= gapBetween(paint, second))
  const nearSecond = filled.filter(paint => gapBetween(paint, first) > gapBetween(paint, second))

  return meanOf(nearFirst.length >= nearSecond.length ? nearFirst : nearSecond)
}

const shrink = ({ width, height, paints }: Canvas, fine: Fineness) => {
  const small: Sample[] = []

  for (let y = 0; y < height; y += fine.y) {
    for (let x = 0; x < width; x += fine.x) {
      const group: Sample[] = []
      for (let dy = 0; dy < fine.y; dy += 1) for (let dx = 0; dx < fine.x; dx += 1) group.push(paints[(y + dy) * width + x + dx])
      small.push(dominantOf(group))
    }
  }

  return small
}

const toHex = (paint: Paint) =>
  `#${paint.map(channel => Math.max(0, Math.min(255, Math.round(channel / COLOR_STEP) * COLOR_STEP)).toString(16).padStart(2, '0')).join('')}`

const maskOf = (quad: readonly Sample[], isInk: (sample: Sample) => boolean) =>
  quad.reduce((mask, sample, index) => (isInk(sample) ? mask | (1 << index) : mask), 0)

const toCell = (quad: readonly Sample[]): Run => {
  const filled = quad.filter(sample => sample !== undefined)

  if (filled.length === 0) return { text: ' ' }

  if (filled.length < quad.length) {
    return { text: QUADRANTS[maskOf(quad, sample => sample !== undefined)]!, color: toHex(meanOf(filled)) }
  }

  const [ink, paper] = farthestPair(filled)
  const isInk = (sample: Sample) => sample !== undefined && gapBetween(sample, ink) <= gapBetween(sample, paper)
  const inked = filled.filter(isInk)
  const rest = filled.filter(sample => !isInk(sample))

  if (rest.length === 0) return { text: '█', color: toHex(meanOf(inked)) }

  return { text: QUADRANTS[maskOf(quad, isInk)]!, color: toHex(meanOf(inked)), backgroundColor: toHex(meanOf(rest)) }
}

const joinRuns = (cells: readonly Run[]) =>
  cells.reduce<Run[]>((runs, cell) => {
    const last = runs.at(-1)

    if (last && last.color === cell.color && last.backgroundColor === cell.backgroundColor) {
      last.text += cell.text
    } else {
      runs.push({ ...cell })
    }

    return runs
  }, [])

export const renderParts = (parts: readonly Part[], place: (part: Part) => Matrix, glyphs: readonly Glyph[], { columns, rows }: Size): Run[][] => {
  const fine = rows >= LARGE_ROWS ? QUICK : SMOOTH
  const canvas = createCanvas(columns * 2 * fine.x, rows * 2 * fine.y)
  for (const part of parts) drawPart(canvas, part, place(part))

  const samples = shrink(canvas, fine)
  const sampleAt = (x: number, y: number) => samples[y * columns * 2 + x]

  return Array.from({ length: rows }, (_, row) =>
    joinRuns(
      Array.from({ length: columns }, (_, column) => {
        const glyph = glyphs.find(({ x, y }) => Math.round(x * (columns - 1)) === column && Math.round(y * (rows - 1)) === row)
        const [x, y] = [column * 2, row * 2]

        return glyph
          ? { text: glyph.text, color: glyph.color }
          : toCell([sampleAt(x, y), sampleAt(x + 1, y), sampleAt(x, y + 1), sampleAt(x + 1, y + 1)])
      }),
    ),
  )
}

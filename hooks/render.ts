import type { Matrix, Vector } from './matrix'
import type { Part } from './mesh'

export type Size = { columns: number; rows: number }
export type Run = { text: string; color?: string; backgroundColor?: string }
export type Glyph = { text: string; color: string; x: number; y: number; isBehind?: boolean }
export type View = Size & { rowsPerUnit: number; floorRows: number }
export type Cell = { text: string; ink: number; paper: number }
type BlockMatch = { text: string; mask: number; isInverted: boolean }
export type Fineness = { x: number; y: number }
export type Lens = { width: number; height: number; scale: number; floor: number; stretch?: number }

export const EMPTY = -1
export const SAMPLES: Fineness = { x: 4, y: 8 }
const SAMPLES_PER_CELL = SAMPLES.x * SAMPLES.y
export const VIEW_HEIGHT = 1.24
export const VIEW_FLOOR = 0.07
const CAMERA_DISTANCE = 5
const CAMERA_PITCH = 0.17
const LIGHT: Vector = [-0.44, 0.68, -0.59]
const COLOR_STEP = 12
const FULL_LIGHT = 1.06
const SHADOW_TINT: Vector = [0.54, 0.5, 0.7]
const SHINE = 30
const SOFT_SHADE = 0.45
const SMOOTH_LIGHT = 255
const QUADRANTS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█']
const LOWER_BLOCKS = [['▁', 1], ['▂', 2], ['▃', 3], ['▅', 5], ['▆', 6], ['▇', 7]] as const
const LEFT_BLOCKS = [['▎', 1], ['▊', 3]] as const
const FULL_QUADRANT = 15
const FULL = -1

const maskOf = (isInk: (x: number, y: number) => boolean) => {
  let mask = 0
  for (let at = 0; at < SAMPLES_PER_CELL; at += 1) if (isInk(at % SAMPLES.x, Math.floor(at / SAMPLES.x))) mask |= 1 << at

  return mask
}

const quadrantAt = (x: number, y: number) => (x < SAMPLES.x / 2 ? 0 : 1) + (y < SAMPLES.y / 2 ? 0 : 2)

const BLOCKS = new Map<string, number>([
  ...QUADRANTS.map((text, quadrants) => [text, maskOf((x, y) => ((quadrants >> quadrantAt(x, y)) & 1) === 1)] as const),
  ...LOWER_BLOCKS.map(([text, height]) => [text, maskOf((_, y) => y >= SAMPLES.y - height)] as const),
  ...LEFT_BLOCKS.map(([text, width]) => [text, maskOf(x => x < width)] as const),
  ['▔', maskOf((_, y) => y < 1)],
])
const BLOCK_TEXTS = [...BLOCKS.keys()]
const BLOCK_MASKS = Int32Array.from(BLOCKS.values())

const countBits = (mask: number) => {
  const pairs = mask - ((mask >>> 1) & 0x55555555)
  const nibbles = (pairs & 0x33333333) + ((pairs >>> 2) & 0x33333333)

  return Math.imul((nibbles + (nibbles >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24
}

export const isMostlyInk = (text: string) => countBits(BLOCKS.get(text) ?? 0) * 2 >= SAMPLES_PER_CELL

export const invertText = (text: string) => {
  const quadrants = QUADRANTS.indexOf(text)

  return quadrants < 0 ? undefined : QUADRANTS[FULL_QUADRANT - quadrants]
}

const matchBlock = (mask: number, canInvert: boolean): BlockMatch => {
  let nearest = 0
  let fewest = Infinity
  let isInverted = false
  for (let at = 0; at < BLOCK_MASKS.length; at += 1) {
    const wrong = countBits(mask ^ BLOCK_MASKS[at]!)
    if (wrong < fewest) {
      fewest = wrong
      nearest = at
      isInverted = false
    }
    if (canInvert && SAMPLES_PER_CELL - wrong < fewest) {
      fewest = SAMPLES_PER_CELL - wrong
      nearest = at
      isInverted = true
    }
  }

  return { text: BLOCK_TEXTS[nearest]!, mask: BLOCK_MASKS[nearest]!, isInverted }
}

const toByte = (value: number) => (value <= 0 ? 0 : value >= 255 ? 255 : Math.round(value))
export const packColor = (red: number, green: number, blue: number) => (toByte(red) << 16) | (toByte(green) << 8) | toByte(blue)

const placeVertices = ({ positions, normals }: Part, matrix: Matrix, { width, height, scale, floor, stretch = 1 }: Lens) => {
  const placed = new Float32Array((positions.length / 3) * 4)
  const pitchCos = Math.cos(CAMERA_PITCH)
  const pitchSin = Math.sin(CAMERA_PITCH)
  const m0 = matrix[0], m1 = matrix[1], m2 = matrix[2], m3 = matrix[3]
  const m4 = matrix[4], m5 = matrix[5], m6 = matrix[6], m7 = matrix[7]
  const m8 = matrix[8], m9 = matrix[9], m10 = matrix[10], m11 = matrix[11]
  const lightX = LIGHT[0]
  const lightY = LIGHT[1] * pitchSin + LIGHT[2] * pitchCos
  const lightZ = LIGHT[1] * pitchCos - LIGHT[2] * pitchSin

  for (let from = 0, to = 0; from < positions.length; from += 3, to += 4) {
    const px = positions[from]!, py = positions[from + 1]!, pz = positions[from + 2]!
    const nx = normals[from]!, ny = normals[from + 1]!, nz = normals[from + 2]!
    const x = m0 * px + m1 * py + m2 * pz + m3
    const y = m4 * px + m5 * py + m6 * pz + m7
    const z = m8 * px + m9 * py + m10 * pz + m11
    const normalX = m0 * nx + m1 * ny + m2 * nz
    const normalY = m4 * nx + m5 * ny + m6 * nz
    const normalZ = m8 * nx + m9 * ny + m10 * nz
    const depth = y * pitchCos - z * pitchSin
    const zoom = (CAMERA_DISTANCE / (CAMERA_DISTANCE + depth)) * scale
    const length = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ) || 1

    placed[to] = width / 2 + x * zoom * stretch
    placed[to + 1] = height - floor - (z * pitchCos + y * pitchSin) * zoom
    placed[to + 2] = depth
    placed[to + 3] = (normalX * lightX + normalY * lightY + normalZ * lightZ) / length
  }

  return placed
}

const createCanvas = (width: number, height: number) => ({
  width,
  height,
  depths: new Float32Array(width * height).fill(Infinity),
  lights: new Float32Array(width * height),
  owners: new Uint8Array(width * height),
})

type Canvas = ReturnType<typeof createCanvas>

const drawPart = ({ width, height, depths, lights, owners }: Canvas, { triangles }: Part, owner: number, placed: Float32Array) => {
  for (let at = 0; at < triangles.length; at += 3) {
    const a = triangles[at]! * 4
    const b = triangles[at + 1]! * 4
    const c = triangles[at + 2]! * 4
    const ay = placed[a + 1]!
    const abY = placed[b + 1]! - ay, acY = placed[c + 1]! - ay
    const top = Math.max(0, Math.ceil(ay - 0.5 + (abY < acY ? (abY < 0 ? abY : 0) : acY < 0 ? acY : 0)))
    const bottom = Math.min(height - 1, Math.floor(ay - 0.5 + (abY > acY ? (abY > 0 ? abY : 0) : acY > 0 ? acY : 0)))
    if (top > bottom) continue

    const ax = placed[a]!
    const abX = placed[b]! - ax, acX = placed[c]! - ax
    const left = Math.max(0, Math.ceil(ax - 0.5 + (abX < acX ? (abX < 0 ? abX : 0) : acX < 0 ? acX : 0)))
    const right = Math.min(width - 1, Math.floor(ax - 0.5 + (abX > acX ? (abX > 0 ? abX : 0) : acX > 0 ? acX : 0)))
    if (left > right) continue

    const area = abX * acY - acX * abY
    if (area < 1e-9 && area > -1e-9) continue

    const depthA = placed[a + 2]!, depthAB = placed[b + 2]! - depthA, depthAC = placed[c + 2]! - depthA
    const lightA = placed[a + 3]!, lightAB = placed[b + 3]! - lightA, lightAC = placed[c + 3]! - lightA

    for (let y = top; y <= bottom; y += 1) {
      const awayY = y + 0.5 - ay
      for (let x = left; x <= right; x += 1) {
        const awayX = x + 0.5 - ax
        const shareB = (awayX * acY - acX * awayY) / area
        if (shareB < 0) continue

        const shareC = (abX * awayY - awayX * abY) / area
        if (shareC < 0 || shareB + shareC > 1) continue

        const depth = depthA + shareB * depthAB + shareC * depthAC
        const pixel = y * width + x
        if (depth >= depths[pixel]!) continue

        depths[pixel] = depth
        lights[pixel] = lightA + shareB * lightAB + shareC * lightAC
        owners[pixel] = owner
      }
    }
  }
}

const toneOf = ({ color, isGlowing, isSoft }: Part, light: number, lightSteps: number) => {
  if (isGlowing) return packColor(color[0], color[1], color[2])

  const direct = light > 0 ? Math.min(1, (Math.floor(light * lightSteps) + 0.5) / lightSteps) : 0
  const lit = isSoft ? 1 - (1 - direct) * SOFT_SHADE : direct
  const shine = isSoft ? 0 : lit ** 18 * SHINE
  const paint = (channel: 0 | 1 | 2) => color[channel] * (SHADOW_TINT[channel] + (FULL_LIGHT - SHADOW_TINT[channel]) * lit) + shine

  return packColor(paint(0), paint(1), paint(2))
}

export const gapBetween = (a: number, b: number) =>
  Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255))

const group = new Int32Array(SAMPLES_PER_CELL)

const farthestFrom = (paint: number, count: number) => {
  let farthest = paint
  let widest = 0
  for (let at = 0; at < count; at += 1) {
    const gap = gapBetween(paint, group[at]!)
    if (gap > widest) {
      widest = gap
      farthest = group[at]!
    }
  }

  return farthest
}

const roundPaint = (paint: number) =>
  packColor(Math.round((paint >> 16) / COLOR_STEP) * COLOR_STEP, Math.round(((paint >> 8) & 255) / COLOR_STEP) * COLOR_STEP, Math.round((paint & 255) / COLOR_STEP) * COLOR_STEP)

const meanNear = (near: number, far: number, count: number) => {
  let red = 0, green = 0, blue = 0, members = 0
  for (let at = 0; at < count; at += 1) {
    const paint = group[at]!
    if (near !== far && gapBetween(paint, near) > gapBetween(paint, far)) continue

    red += paint >> 16
    green += (paint >> 8) & 255
    blue += paint & 255
    members += 1
  }

  return roundPaint(packColor(red / members, green / members, blue / members))
}

const paintCanvas = ({ depths, lights, owners }: Canvas, parts: readonly Part[], lightSteps: number) => {
  const samples = new Int32Array(depths.length).fill(EMPTY)
  for (let at = 0; at < samples.length; at += 1) if (depths[at] !== Infinity) samples[at] = toneOf(parts[owners[at]!]!, lights[at]!, lightSteps)

  return samples
}

const BLANK: Cell = { text: ' ', ink: EMPTY, paper: EMPTY }
const solidCell = (ink: number): Cell => ({ text: '█', ink, paper: EMPTY })

const toOpaqueCell = (count: number, softGap: number): Cell => {
  const ink = farthestFrom(group[0]!, count)
  const paper = farthestFrom(ink, count)
  if (gapBetween(ink, paper) <= softGap) return solidCell(meanNear(ink, ink, count))

  let inked = 0
  for (let at = 0; at < count; at += 1) if (gapBetween(group[at]!, ink) <= gapBetween(group[at]!, paper)) inked |= 1 << at

  const { text, mask, isInverted } = matchBlock(inked, true)
  const [front, back] = isInverted ? [paper, ink] : [ink, paper]
  if (mask === FULL) return solidCell(meanNear(front, back, count))
  if (mask === 0) return solidCell(meanNear(back, front, count))

  return { text, ink: meanNear(front, back, count), paper: meanNear(back, front, count) }
}

export const toCell = (samples: Int32Array, width: number, corner: number, softGap = 0): Cell => {
  let covered = 0
  let count = 0
  let isEven = true
  const first = samples[corner]!
  for (let y = 0; y < SAMPLES.y; y += 1) {
    for (let x = 0; x < SAMPLES.x; x += 1) {
      const paint = samples[corner + y * width + x]!
      isEven &&= paint === first
      if (paint === EMPTY) continue

      covered |= 1 << (y * SAMPLES.x + x)
      group[count] = paint
      count += 1
    }
  }
  if (count === 0) return BLANK
  if (isEven) return solidCell(roundPaint(first))
  if (count === SAMPLES_PER_CELL) return toOpaqueCell(count, softGap)

  const { text, mask } = matchBlock(covered, false)

  return mask === 0 ? BLANK : { text, ink: meanNear(first, first, count), paper: EMPTY }
}

const toHex = (paint: number) => (paint === EMPTY ? undefined : `#${paint.toString(16).padStart(6, '0')}`)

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

export const drawParts = (parts: readonly Part[], place: (part: Part) => Matrix, lens: Lens, lightSteps = SMOOTH_LIGHT): Int32Array => {
  const canvas = createCanvas(lens.width, lens.height)
  parts.forEach((part, owner) => drawPart(canvas, part, owner, placeVertices(part, place(part), lens)))

  return paintCanvas(canvas, parts, lightSteps)
}

export const sampleParts = (parts: readonly Part[], place: (part: Part) => Matrix, { columns, rows, rowsPerUnit, floorRows }: View, fine = SAMPLES): Int32Array =>
  drawParts(parts, place, { width: columns * fine.x, height: rows * fine.y, scale: rowsPerUnit * fine.y, floor: floorRows * fine.y, stretch: (fine.x * 2) / fine.y })

export const renderParts = (parts: readonly Part[], place: (part: Part) => Matrix, glyphs: readonly Glyph[], { columns, rows }: Size): Run[][] => {
  const rowsPerUnit = rows / VIEW_HEIGHT
  const samples = sampleParts(parts, place, { columns, rows, rowsPerUnit, floorRows: VIEW_FLOOR * rowsPerUnit })
  const width = columns * SAMPLES.x

  return Array.from({ length: rows }, (_, row) =>
    joinRuns(
      Array.from({ length: columns }, (_, column) => {
        const glyph = glyphs.find(({ x, y }) => Math.round(x * (columns - 1)) === column && Math.round(y * (rows - 1)) === row)
        const { text, ink, paper } = toCell(samples, width, row * SAMPLES.y * width + column * SAMPLES.x)
        if (glyph && (!glyph.isBehind || ink === EMPTY)) return { text: glyph.text, color: glyph.color }

        return { text, color: toHex(ink), backgroundColor: toHex(paper) }
      }),
    ),
  )
}

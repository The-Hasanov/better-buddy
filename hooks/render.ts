import type { Matrix, Vector } from './matrix'
import type { Part } from './mesh'

export type Size = { columns: number; rows: number }
export type Run = { text: string; color?: string; backgroundColor?: string }
export type Glyph = { text: string; color: string; x: number; y: number; isBehind?: boolean }
export type View = Size & { rowsPerUnit: number; floorRows: number }
export type Cell = { text: string; ink: number; paper: number }
type Fineness = { x: number; y: number }
type Lens = { width: number; height: number; scale: number; floor: number }

export const EMPTY = -1
const LARGE_ROWS = 16
const SMOOTH: Fineness = { x: 2, y: 4 }
const QUICK: Fineness = { x: 1, y: 2 }
const VIEW_HEIGHT = 1.24
const VIEW_FLOOR = 0.07
const CAMERA_DISTANCE = 5
const CAMERA_PITCH = 0.17
const LIGHT: Vector = [-0.44, 0.68, -0.59]
const COLOR_STEP = 12
const EDGE_GAP = 150
const QUADRANTS = [' ', '▘', '▝', '▀', '▖', '▌', '▞', '▛', '▗', '▚', '▐', '▜', '▄', '▙', '▟', '█']
const FULL = 15

export const invertText = (text: string) => {
  const mask = QUADRANTS.indexOf(text)

  return mask < 0 ? undefined : QUADRANTS[FULL - mask]
}

const toByte = (value: number) => (value <= 0 ? 0 : value >= 255 ? 255 : Math.round(value))
export const packColor = (red: number, green: number, blue: number) => (toByte(red) << 16) | (toByte(green) << 8) | toByte(blue)

const placeVertices = ({ positions, normals }: Part, matrix: Matrix, { width, height, scale, floor }: Lens) => {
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

    placed[to] = width / 2 + x * zoom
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

const toneOf = ({ color, isGlowing }: Part, light: number) => {
  if (isGlowing) return packColor(color[0], color[1], color[2])

  const lit = light > 0 ? light : 0
  const strength = 0.5 + 0.56 * lit
  const shine = lit ** 18 * 46

  return packColor(color[0] * strength + shine, color[1] * strength + shine, color[2] * strength + shine)
}

export const gapBetween = (a: number, b: number) =>
  Math.abs((a >> 16) - (b >> 16)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255))

const group = new Int32Array(SMOOTH.x * SMOOTH.y)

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

  return { paint: packColor(red / members, green / members, blue / members), members }
}

const dominantOf = (count: number) => {
  const first = farthestFrom(group[0]!, count)
  const second = farthestFrom(first, count)
  if (gapBetween(first, second) < EDGE_GAP) return meanNear(first, first, count).paint

  const nearFirst = meanNear(first, second, count)

  return nearFirst.members * 2 >= count ? nearFirst.paint : meanNear(second, first, count).paint
}

const shrink = ({ width, height, depths, lights, owners }: Canvas, parts: readonly Part[], fine: Fineness) => {
  const samples = new Int32Array((width / fine.x) * (height / fine.y)).fill(EMPTY)
  const groupSize = fine.x * fine.y
  let sample = 0

  for (let y = 0; y < height; y += fine.y) {
    for (let x = 0; x < width; x += fine.x) {
      let count = 0
      for (let dy = 0; dy < fine.y; dy += 1) {
        for (let dx = 0; dx < fine.x; dx += 1) {
          const pixel = (y + dy) * width + x + dx
          if (depths[pixel] === Infinity) continue

          group[count] = toneOf(parts[owners[pixel]!]!, lights[pixel]!)
          count += 1
        }
      }
      if (count > 0 && count * 2 >= groupSize) samples[sample] = dominantOf(count)
      sample += 1
    }
  }

  return samples
}

const roundPaint = (paint: number) =>
  packColor(Math.round((paint >> 16) / COLOR_STEP) * COLOR_STEP, Math.round(((paint >> 8) & 255) / COLOR_STEP) * COLOR_STEP, Math.round((paint & 255) / COLOR_STEP) * COLOR_STEP)

const cornerBit = (corner: number, isInk: boolean) => (isInk ? 1 << corner : 0)

export const toCell = (a: number, b: number, c: number, d: number, softGap = 0): Cell => {
  if (a === b && b === c && c === d) return a === EMPTY ? { text: ' ', ink: EMPTY, paper: EMPTY } : { text: '█', ink: roundPaint(a), paper: EMPTY }

  let count = 0
  if (a !== EMPTY) group[count++] = a
  if (b !== EMPTY) group[count++] = b
  if (c !== EMPTY) group[count++] = c
  if (d !== EMPTY) group[count++] = d

  if (count < 4) {
    const mask = cornerBit(0, a !== EMPTY) | cornerBit(1, b !== EMPTY) | cornerBit(2, c !== EMPTY) | cornerBit(3, d !== EMPTY)

    return { text: QUADRANTS[mask]!, ink: roundPaint(meanNear(a, a, count).paint), paper: EMPTY }
  }

  const ink = farthestFrom(a, count)
  const paper = farthestFrom(ink, count)
  if (gapBetween(ink, paper) < softGap) return { text: '█', ink: roundPaint(meanNear(ink, ink, count).paint), paper: EMPTY }

  const isInk = (paint: number) => gapBetween(paint, ink) <= gapBetween(paint, paper)
  const mask = cornerBit(0, isInk(a)) | cornerBit(1, isInk(b)) | cornerBit(2, isInk(c)) | cornerBit(3, isInk(d))
  if (mask === FULL) return { text: '█', ink: roundPaint(meanNear(ink, ink, count).paint), paper: EMPTY }

  const inked = roundPaint(meanNear(ink, paper, count).paint)
  let red = 0, green = 0, blue = 0, members = 0
  for (let at = 0; at < count; at += 1) {
    const paint = group[at]!
    if (isInk(paint)) continue

    red += paint >> 16
    green += (paint >> 8) & 255
    blue += paint & 255
    members += 1
  }

  return { text: QUADRANTS[mask]!, ink: inked, paper: roundPaint(packColor(red / members, green / members, blue / members)) }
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

export const sampleParts = (parts: readonly Part[], place: (part: Part) => Matrix, { columns, rows, rowsPerUnit, floorRows }: View): Int32Array => {
  const fine = rows >= LARGE_ROWS ? QUICK : SMOOTH
  const canvas = createCanvas(columns * 2 * fine.x, rows * 2 * fine.y)
  const pixelsPerRow = 2 * fine.y
  const lens = { width: canvas.width, height: canvas.height, scale: rowsPerUnit * pixelsPerRow, floor: floorRows * pixelsPerRow }
  parts.forEach((part, owner) => drawPart(canvas, part, owner, placeVertices(part, place(part), lens)))

  return shrink(canvas, parts, fine)
}

export const renderParts = (parts: readonly Part[], place: (part: Part) => Matrix, glyphs: readonly Glyph[], { columns, rows }: Size): Run[][] => {
  const rowsPerUnit = rows / VIEW_HEIGHT
  const samples = sampleParts(parts, place, { columns, rows, rowsPerUnit, floorRows: VIEW_FLOOR * rowsPerUnit })
  const sampleAt = (x: number, y: number) => samples[y * columns * 2 + x]!

  return Array.from({ length: rows }, (_, row) =>
    joinRuns(
      Array.from({ length: columns }, (_, column) => {
        const glyph = glyphs.find(({ x, y }) => Math.round(x * (columns - 1)) === column && Math.round(y * (rows - 1)) === row)
        const x = column * 2
        const y = row * 2
        const { text, ink, paper } = toCell(sampleAt(x, y), sampleAt(x + 1, y), sampleAt(x, y + 1), sampleAt(x + 1, y + 1))
        if (glyph && (!glyph.isBehind || ink === EMPTY)) return { text: glyph.text, color: glyph.color }

        return { text, color: toHex(ink), backgroundColor: toHex(paper) }
      }),
    ),
  )
}

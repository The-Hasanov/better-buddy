import type { Matrix } from './matrix'
import type { Part } from './mesh'
import { drawParts, EMPTY, VIEW_FLOOR, VIEW_HEIGHT } from './render'
import type { Size } from './render'

export type Tile = { left: number; top: number; width: number; height: number; color: string }
type Quality = { x: number; y: number; lightSteps: number }

export const MOST_TILES = 600
const QUALITIES: readonly Quality[] = [
  { x: 4, y: 8, lightSteps: 5 },
  { x: 4, y: 8, lightSteps: 3 },
  { x: 2, y: 4, lightSteps: 5 },
  { x: 2, y: 4, lightSteps: 3 },
  { x: 1, y: 2, lightSteps: 3 },
]

const mergeTiles = (samples: Int32Array, columns: number, { x: across, y: down }: Quality): Tile[] => {
  const width = columns * across
  const height = samples.length / width
  const isTaken = new Uint8Array(samples.length)
  const tiles: Tile[] = []
  const isFree = (at: number, paint: number) => isTaken[at] === 0 && samples[at] === paint

  for (let at = 0; at < samples.length; at += 1) {
    const paint = samples[at]!
    if (paint === EMPTY || isTaken[at]) continue

    const [left, top] = [at % width, Math.floor(at / width)]
    let wide = 1
    while (left + wide < width && isFree(at + wide, paint)) wide += 1
    const isRowFree = (row: number) => Array.from({ length: wide }, (_, shift) => at + row * width + shift).every(next => isFree(next, paint))
    let high = 1
    while (top + high < height && isRowFree(high)) high += 1
    for (let row = 0; row < high; row += 1) isTaken.fill(1, at + row * width, at + row * width + wide)

    tiles.push({ left: left / across, top: top / down, width: wide / across, height: high / down, color: `#${paint.toString(16).padStart(6, '0')}` })
  }

  return tiles
}

export const tileParts = (parts: readonly Part[], place: (part: Part) => Matrix, { columns, rows }: Size): Tile[] => {
  let tiles: Tile[] = []
  for (const quality of QUALITIES) {
    const scale = (Math.min(quality.y, quality.x * 2) * rows) / VIEW_HEIGHT
    const samples = drawParts(parts, place, { width: columns * quality.x, height: rows * quality.y, scale, floor: VIEW_FLOOR * scale }, quality.lightSteps)
    tiles = mergeTiles(samples, columns, quality)
    if (tiles.length <= MOST_TILES) return tiles
  }

  return tiles.slice(0, MOST_TILES)
}

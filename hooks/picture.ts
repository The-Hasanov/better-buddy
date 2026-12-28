import { toBase64 } from './export'
import type { Matrix } from './matrix'
import type { Part } from './mesh'
import { drawParts, EMPTY, VIEW_FLOOR, VIEW_HEIGHT } from './render'
import type { Glyph, Size } from './render'
import { isSignInked, SIGN_SIZE } from './signs'

export type CellPixels = { width: number; height: number }
export type Picture = { rgba: string; width: number; height: number }
export type Scene = { parts: readonly Part[]; place: (part: Part) => Matrix; glyphs: readonly Glyph[] }

export const USUAL_CELL: CellPixels = { width: 8, height: 16 }
const MOST_PIXELS = 90_000
const FINE = 2
const CHANNELS = 4
const OPAQUE = 255

export const BLANK_PICTURE: Picture = { rgba: 'AAAAAA==', width: 1, height: 1 }

const cellWithin = ({ columns, rows }: Size, { width, height }: CellPixels): CellPixels => {
  const share = Math.min(1, Math.sqrt(MOST_PIXELS / (columns * width * rows * height)))

  return { width: width * share, height: height * share }
}

const smooth = (samples: Int32Array, width: number, height: number) => {
  const pixels = new Uint8Array(width * height * CHANNELS)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let red = 0, green = 0, blue = 0, covered = 0
      for (let fineY = 0; fineY < FINE; fineY += 1) {
        for (let fineX = 0; fineX < FINE; fineX += 1) {
          const paint = samples[(y * FINE + fineY) * width * FINE + x * FINE + fineX]!
          if (paint === EMPTY) continue

          red += paint >> 16
          green += (paint >> 8) & 255
          blue += paint & 255
          covered += 1
        }
      }
      if (covered === 0) continue

      const at = (y * width + x) * CHANNELS
      pixels[at] = red / covered
      pixels[at + 1] = green / covered
      pixels[at + 2] = blue / covered
      pixels[at + 3] = (OPAQUE * covered) / (FINE * FINE)
    }
  }

  return pixels
}

const drawSign = (pixels: Uint8Array, width: number, height: number, { text, color, x, y, isBehind }: Glyph, { columns, rows }: Size, cell: CellPixels) => {
  const dot = cell.width / SIGN_SIZE.columns
  const left = Math.round(x * (columns - 1) * cell.width)
  const top = Math.round((y * (rows - 1) + 0.5) * cell.height - (SIGN_SIZE.rows * dot) / 2)
  const paint = parseInt(color.slice(1), 16)

  for (let signY = 0; signY < Math.floor(SIGN_SIZE.rows * dot); signY += 1) {
    for (let signX = 0; signX < Math.floor(SIGN_SIZE.columns * dot); signX += 1) {
      const [column, row] = [left + signX, top + signY]
      const isOutside = column < 0 || column >= width || row < 0 || row >= height
      if (isOutside || !isSignInked(text, Math.floor(signX / dot), Math.floor(signY / dot))) continue

      const at = (row * width + column) * CHANNELS
      if (isBehind && pixels[at + 3]! > 0) continue

      pixels.set([paint >> 16, (paint >> 8) & 255, paint & 255, OPAQUE], at)
    }
  }
}

export const paintPicture = ({ parts, place, glyphs }: Scene, size: Size, terminalCell: CellPixels = USUAL_CELL): Picture => {
  const cell = cellWithin(size, terminalCell)
  const width = Math.round(size.columns * cell.width)
  const height = Math.round(size.rows * cell.height)
  const scale = (Math.min(cell.height, cell.width * 2) * size.rows) / VIEW_HEIGHT
  const samples = drawParts(parts, place, { width: width * FINE, height: height * FINE, scale: scale * FINE, floor: VIEW_FLOOR * scale * FINE })
  const pixels = smooth(samples, width, height)
  for (const glyph of glyphs) drawSign(pixels, width, height, glyph, size, cell)

  return { rgba: toBase64(pixels), width, height }
}

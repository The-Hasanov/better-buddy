import { EMPTY, gapBetween, invertText, isMostlyInk, packColor } from './render'
import type { Cell } from './render'

const MOST_PAIRS = 680
const MOST_SOLIDS = 260
const STEP = 17
const SAME_SOLID = 30
const SAME_PAIR = 60
const SIMILAR_PAIR = 170
const SHIFT = 0x1000000

type Pair = { ink: number; paper: number; isInverted: boolean }

const solids: number[] = []
const pairChannels = new Int16Array(MOST_PAIRS * 6)
let pairCount = 0
const knownSolids = new Map<number, number>()
const knownPairs = new Map<number, Pair | null>()

const roundChannel = (paint: number, shift: number) => Math.round(((paint >> shift) & 255) / STEP) * STEP
const roundPaint = (paint: number) => packColor(roundChannel(paint, 16), roundChannel(paint, 8), roundChannel(paint, 0))

const matchSolid = (paint: number) => {
  let nearest = paint
  let smallest = Infinity
  for (const solid of solids) {
    const gap = gapBetween(solid, paint)
    if (gap < smallest) {
      smallest = gap
      nearest = solid
    }
  }
  if (smallest <= SAME_SOLID || solids.length >= MOST_SOLIDS) return nearest

  solids.push(paint)

  return paint
}

const nearestPair = (ink: number, paper: number) => {
  const red = ink >> 16, green = (ink >> 8) & 255, blue = ink & 255
  const paperRed = paper >> 16, paperGreen = (paper >> 8) & 255, paperBlue = paper & 255
  let nearest = -1
  let smallest = Infinity

  for (let at = 0, end = pairCount * 6; at < end; at += 6) {
    let gap = Math.abs(pairChannels[at]! - red) + Math.abs(pairChannels[at + 1]! - green) + Math.abs(pairChannels[at + 2]! - blue)
    if (gap >= smallest) continue

    gap += Math.abs(pairChannels[at + 3]! - paperRed) + Math.abs(pairChannels[at + 4]! - paperGreen) + Math.abs(pairChannels[at + 5]! - paperBlue)
    if (gap >= smallest) continue

    smallest = gap
    nearest = at
    if (gap <= SAME_PAIR) break
  }

  return { at: nearest, gap: smallest }
}

const pairAt = (at: number, isInverted: boolean): Pair => ({
  ink: packColor(pairChannels[at]!, pairChannels[at + 1]!, pairChannels[at + 2]!),
  paper: packColor(pairChannels[at + 3]!, pairChannels[at + 4]!, pairChannels[at + 5]!),
  isInverted,
})

const matchPair = (ink: number, paper: number, canInvert: boolean): Pair | null => {
  const straight = nearestPair(ink, paper)
  const inverted = canInvert && straight.gap > SAME_PAIR ? nearestPair(paper, ink) : { at: -1, gap: Infinity }
  const isInverted = inverted.gap < straight.gap
  const nearest = isInverted ? inverted : straight
  if (nearest.gap <= SAME_PAIR) return pairAt(nearest.at, isInverted)
  if (pairCount >= MOST_PAIRS) return nearest.gap <= SIMILAR_PAIR ? pairAt(nearest.at, isInverted) : null

  pairChannels.set([ink >> 16, (ink >> 8) & 255, ink & 255, paper >> 16, (paper >> 8) & 255, paper & 255], pairCount * 6)
  pairCount += 1

  return { ink, paper, isInverted: false }
}

const paintSolid = (paint: number): Cell => {
  const rounded = roundPaint(paint)
  const solid = knownSolids.get(rounded) ?? matchSolid(rounded)
  knownSolids.set(rounded, solid)

  return { text: ' ', ink: solid, paper: solid }
}

export const limitColors = ({ text, ink, paper }: Cell): Cell => {
  if (text === '█' || paper === EMPTY) return paintSolid(ink)
  if (text === ' ') return paintSolid(paper)

  const [roundedInk, roundedPaper] = [roundPaint(ink), roundPaint(paper)]
  const invertedText = invertText(text)
  const key = (roundedInk * SHIFT + roundedPaper) * 2 + (invertedText ? 1 : 0)
  const known = knownPairs.get(key)
  const pair = known === undefined ? matchPair(roundedInk, roundedPaper, invertedText !== undefined) : known
  knownPairs.set(key, pair)
  if (!pair) return paintSolid(isMostlyInk(text) ? ink : paper)

  return { text: pair.isInverted ? invertedText! : text, ink: pair.ink, paper: pair.paper }
}

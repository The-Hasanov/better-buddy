import type { Cue, Element, PackedModel, Rarity, Stats } from '../types'
import { eggLife, newborn } from './behavior'
import { toBase64 } from './export'
import { buildEgg, unpackModel } from './mesh'
import type { Part } from './mesh'
import { canWrite } from './letters'
import { areasOf, findAt, halfWidthOf, pictureOfPark, renderPark, spotAt, treePointAt } from './park'
import type { Cast, Tag } from './park'
import { cuePlayer, isAwakeOnLawn, openPlayground, playOneTick, sendToVoid, shakeAppleNear, throwBall, welcomeGuests } from './play'
import type { PlayNews, World } from './play'
import { USUAL_CELL } from './picture'
import type { CellPixels } from './picture'
import { encodePng } from './png'
import type { Fineness, Size } from './render'

export type Playground = {
  area: Size
  guests: (Tag & { id: string; stats: Stats; model: PackedModel })[]
  egg: { id: string; label: string; color: string; element: Element | null; rarity: Rarity; isReady: boolean }
  giftId: string | null
  selectedId: string
  isTalking: boolean
  cue: Cue | null
}
export type Click = { kind: 'select' | 'pet' | 'tickle' | 'choose'; id: string }

const TICKLE_CLICKS = 4
const TICKLE_TICKS = 25
const PIXELS_PER_COLUMN = 6
const WIDEST_PICTURE = 255

const bodies = new Map<string, readonly Part[]>()
const shownModels = new Map<string, PackedModel>()
const tags = new Map<string, Tag>()
const eggs = new Map<Element | null, readonly Part[]>()
let world: World | null = null
let egg = newborn()
let cueId: number | null = null
let clicks: readonly number[] = []

export const eggPartsOf = (element: Element | null) => {
  const parts = eggs.get(element) ?? unpackModel(buildEgg(element))
  eggs.set(element, parts)

  return parts
}

const gather = ({ guests, area, cue, selectedId }: Playground): World => {
  for (const { id, model, label, color, kind, element, rarity, size } of guests) {
    tags.set(id, { label, color, kind, element, rarity, size })
    if (shownModels.get(id) !== model) bodies.set(id, unpackModel(model))
    shownModels.set(id, model)
  }
  const halfWidth = halfWidthOf(area, guests.length)
  const gathered = welcomeGuests(world ?? openPlayground(halfWidth), guests, halfWidth, Math.random)
  const isNewCue = cue !== null && cue.id !== cueId
  cueId = cue?.id ?? null

  return isNewCue ? cuePlayer(gathered, selectedId, cue.act) : gathered
}

const castOf = (now: World, { egg: { id, label, color, element, rarity }, giftId, selectedId, isTalking }: Playground): Cast => ({
  world: now,
  bodies,
  tags,
  egg: { tag: { label, color, kind: 'creature', element, rarity, size: 'large' }, life: egg, parts: eggPartsOf(element) },
  eggId: id,
  giftId,
  selectedId,
  talkingId: isTalking ? selectedId : null,
})

export const paintPlayground = (playground: Playground) => {
  world = gather(playground)

  return toBase64(new Uint8Array(renderPark(castOf(world, playground), playground.area).buffer as ArrayBuffer))
}

const finenessFor = ({ width, height }: CellPixels): Fineness => ({ x: PIXELS_PER_COLUMN, y: Math.floor((PIXELS_PER_COLUMN * height) / width) })

export const canPicture = ({ guests, area }: Playground) => area.columns <= WIDEST_PICTURE && guests.every(({ label }) => canWrite(label))

export const picturePlayground = (playground: Playground, cell: CellPixels = USUAL_CELL) => {
  world = gather(playground)
  const { samples, width } = pictureOfPark(castOf(world, playground), playground.area, finenessFor(cell))

  return { png: toBase64(encodePng(samples, width)) }
}

export const playOnce = (playground: Playground, isMotionReduced: boolean): readonly PlayNews[] => {
  world = gather(playground)
  const isSomebodyActing = world.players.some(({ life, task }) => life.act !== null || task.kind === 'vanish')
  const isAppleLoose = world.apples.some(({ place }) => place === 'grass' || place === 'mouth')
  if (isMotionReduced && !isSomebodyActing && !isAppleLoose && world.ball.throwTick === null) return []

  world = playOneTick(world, playground.isTalking ? playground.selectedId : null, Math.random)
  egg = eggLife(egg, playground.egg.isReady)

  return world.news
}

export const throwToSelected = (playground: Playground) => {
  const now = gather(playground)
  const target = now.players.find(({ id }) => id === playground.selectedId)
  world = target ? throwBall(now, target, ({ id }) => id === target.id) : now
}

export const startGoodbye = (playground: Playground, buddyId: string, words: string) => {
  world = sendToVoid(gather(playground), buddyId, words)
}

export const clickPlayground = (playground: Playground, column: number, row: number): Click | null => {
  const now = gather(playground)
  world = now
  const treePoint = treePointAt(playground.area, now, column, row)
  const shaken = shakeAppleNear(now, treePoint.x, treePoint.z)
  if (shaken) {
    world = shaken
    return null
  }

  const id = findAt(areasOf(castOf(now, playground), playground.area), column, row)
  if (!id) {
    const spot = spotAt(playground.area, playground.guests.length, column, row)
    if (spot) world = throwBall(now, spot, isAwakeOnLawn)

    return null
  }
  if (id !== playground.selectedId) return { kind: 'select', id }
  if (id === playground.giftId) return { kind: 'choose', id }
  if (id === playground.egg.id) return playground.egg.isReady ? { kind: 'choose', id } : null

  clicks = [...clicks.filter(tick => now.tick - tick < TICKLE_TICKS), now.tick]
  const kind = clicks.length >= TICKLE_CLICKS ? 'tickle' : 'pet'
  world = cuePlayer(now, id, kind === 'tickle' ? 'giggle' : 'cuddle')

  return { kind, id }
}

import type { Element, Kind, Rarity, Size as BuddySize } from '../types'
import { ASH_TICKS, burnAway, flakeOf, scatterAshes } from './ashes'
import { glyphsOf, placeParts } from './behavior'
import type { Life, Situation } from './behavior'
import { APPLE, BALL, BALL_RADIUS, NEST, SLIDE, SWING, TREE, turnSwing } from './equipment'
import { buildGift } from './gift'
import { chain, IDENTITY, rollBy, stretch, yawBy } from './matrix'
import type { Matrix } from './matrix'
import { unpackModel } from './mesh'
import type { Part } from './mesh'
import { limitColors } from './palette'
import { GOODBYE_TICKS, placeOf, swingAngle } from './play'
import type { Player, Spot, World } from './play'
import { isLetterInked, LETTER_SIZE } from './letters'
import { shineOf, sparksAround } from './rarity'
import { EMPTY, packColor, SAMPLES, sampleParts, toCell } from './render'
import type { Cell, Fineness, Glyph, Size } from './render'
import { placeWithSmoke } from './smoke'

export type Tag = { label: string; color: string; kind: Kind; element: Element | null; rarity: Rarity; size: BuddySize }
export type Egg = { tag: Tag; life: Life; parts: readonly Part[] }
export type Cast = { world: World; bodies: ReadonlyMap<string, readonly Part[]>; tags: ReadonlyMap<string, Tag>; egg: Egg; eggId: string; giftId: string | null; selectedId: string; talkingId: string | null }
export type Area = { id: string; left: number; right: number; top: number; bottom: number; nearness: number }
type Ground = Size & { horizon: number; rowsPerUnit: number; fine: Fineness }
type Overlay = Map<number, Cell>
type Box = { columns: number; above: number; below: number }
type Sprite = { columns: number; rows: number; below: number; fine: Fineness; samples: Int32Array }
type Halo = { paint: number; size: number }
type Actor = Spot & { z: number; sprite: Sprite; halo?: Halo }
type Cover = Float32Array

export const GROWTH: Record<BuddySize, number> = { tiny: 0.55, small: 0.7, medium: 0.85, large: 1 }

const SHADOW_RADIUS = { tree: 0.7, slide: 0.9, swing: 0.8, nest: 0.5 } as const
const PLACE_NAMES = Object.keys(SHADOW_RADIUS) as (keyof typeof SHADOW_RADIUS)[]
const FAR_SCALE = 0.78
const FOOT_ROWS = 2
const EGG_SCALE = 0.72
const GIFT_SCALE = 0.8
const GIFT_SHADOW = 0.36
const GIFT_TURN = -0.4
const GIFT_SHAKE_TICKS = 40
const WORDS_PER_CELL = 3
const SOFT_GAP = 60
const LETTER_SHARE = 0.62
const TAG_PAPER = 0x20301f
const TAG_INK = 0x14201a
const POINTER = 0xffffff
const HALO_RINGS = [[1, 0.22], [0.78, 0.3]] as const
const MOST_FRESH_PLAYERS = 2
const LIVELY_FRAMES = 2
const CALM_FRAMES = 6
const SWING_STEPS = 20
const ROLL_STEPS = 2
const CALM_STATS = { energy: 50, curiosity: 50, kindness: 50, cheek: 50, courage: 50 }

const SKY_TOP = 0x6fb7ea
const SKY_LOW = 0xcfeaf5
const NEAR_HILL = 0x84bd7c
const GRASS_FAR = 0x7fc06a
const GRASS_NEAR = 0x5aa04e
const SUN = 0xffe27a
const CLOUD = 0xffffff
const SHADE = 0x143219

const toPaint = (hex: string) => parseInt(hex.slice(1), 16)
const mixChannel = (a: number, b: number, shift: number, share: number) => ((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * share
const mix = (a: number, b: number, share: number) => packColor(mixChannel(a, b, 16, share), mixChannel(a, b, 8, share), mixChannel(a, b, 0, share))

const groundOf = ({ columns, rows }: Size, guestCount: number, fine = SAMPLES): Ground => {
  const crowd = Math.min(1, Math.sqrt(9 / Math.max(1, guestCount)))

  return { columns, rows, fine, horizon: Math.round(rows * 0.34), rowsPerUnit: Math.max(3.2, Math.min(9.5, rows / 4.8, columns / 17) * crowd) }
}

export const halfWidthOf = (size: Size, guestCount: number) => size.columns / 4 / groundOf(size, guestCount).rowsPerUnit

const project = ({ columns, rows, horizon, rowsPerUnit }: Ground, { x, y }: Spot, z = 0) => {
  const scale = FAR_SCALE + (1 - FAR_SCALE) * y

  return { column: columns / 2 + x * 2 * rowsPerUnit * scale, row: horizon + y * (rows - horizon - FOOT_ROWS) - z * rowsPerUnit * scale, scale }
}

const unitAt = (ground: Ground, spot: Spot) => ground.rowsPerUnit * project(ground, spot).scale

const isInside = (x: number, y: number, radiusX: number, radiusY: number) => (x / radiusX) ** 2 + (y / radiusY) ** 2 <= 1

const paintEllipse = (samples: Int32Array, { columns, rows, fine }: Ground, column: number, row: number, radiusX: number, radiusY: number, paint: (under: number, x: number, y: number) => number) => {
  for (let y = Math.max(0, Math.floor((row - radiusY) * fine.y)); y < Math.min(rows * fine.y, (row + radiusY) * fine.y); y += 1) {
    for (let x = Math.max(0, Math.floor((column - radiusX) * fine.x)); x < Math.min(columns * fine.x, (column + radiusX) * fine.x); x += 1) {
      const awayX = (x + 0.5) / fine.x - column
      const awayY = (y + 0.5) / fine.y - row
      const at = y * columns * fine.x + x
      if (isInside(awayX, awayY, radiusX, radiusY)) samples[at] = paint(samples[at]!, awayX / radiusX, awayY / radiusY)
    }
  }
}

const paintMeadow = (ground: Ground): Int32Array => {
  const { columns, rows, horizon, rowsPerUnit, fine } = ground
  const width = columns * fine.x
  const samples = new Int32Array(width * rows * fine.y)
  const hill = (column: number, height: number, length: number, shift: number) => horizon - height * rowsPerUnit * (0.6 + 0.4 * Math.sin(column / (length * rowsPerUnit) + shift))

  for (let y = 0; y < rows * fine.y; y += 1) {
    const row = y / fine.y
    const sky = mix(SKY_TOP, SKY_LOW, Math.min(1, row / horizon))
    const grass = mix(GRASS_FAR, GRASS_NEAR, Math.max(0, (Math.floor(row) - horizon) / (rows - horizon)))
    for (let x = 0; x < width; x += 1) samples[y * width + x] = row < horizon ? sky : grass
  }

  const unit = rowsPerUnit
  paintEllipse(samples, ground, columns * 0.86, unit * 0.75, unit * 0.9, unit * 0.45, () => SUN)
  for (const [at, high, size] of [[0.42, 0.45, 1]] as const) {
    for (const [shift, lift, wide] of [[-0.8, 0.08, 0.8], [0, 0, 1], [0.85, 0.1, 0.7]] as const) {
      paintEllipse(samples, ground, columns * at + shift * unit * size, unit * (high + lift), unit * wide * size, unit * 0.24 * size, () => CLOUD)
    }
  }

  for (let y = 0; y < horizon * fine.y; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (y / fine.y >= hill(x / fine.x, 0.4, 1.7, 3)) samples[y * width + x] = NEAR_HILL
    }
  }

  return samples
}

const setCell = (words: Uint32Array, at: number, cell: Cell) => {
  const { text, ink, paper } = limitColors(cell)
  words[at * WORDS_PER_CELL] = text.codePointAt(0)!
  words[at * WORDS_PER_CELL + 1] = ink
  words[at * WORDS_PER_CELL + 2] = paper
}

const drawSprite = (fine: Fineness, unit: number, parts: readonly Part[], place: (part: Part) => Matrix, box: Box): Sprite => {
  const columns = Math.ceil(box.columns * unit * 2)
  const rows = Math.ceil((box.above + box.below) * unit)
  const below = box.below * unit

  return { columns, rows, below, fine, samples: sampleParts(parts, place, { columns, rows, rowsPerUnit: unit, floorRows: below }, fine) }
}

const cornerOf = (ground: Ground, { x, y, z }: Spot & { z: number }, { columns, rows, below, fine }: Sprite) => {
  const { column, row } = project(ground, { x, y }, z)

  return { left: Math.round((column - columns / 2) * fine.x), top: Math.round((row - rows + below) * fine.y) }
}

const pasteSprite = (samples: Int32Array, ground: Ground, { x, y, z, sprite }: Actor, cover?: Cover) => {
  const { left, top } = cornerOf(ground, { x, y, z }, sprite)
  const width = ground.columns * ground.fine.x
  const spriteWidth = sprite.columns * ground.fine.x
  const firstX = Math.max(0, -left)
  const lastX = Math.min(spriteWidth, width - left)
  const lastY = Math.min(sprite.rows * ground.fine.y, ground.rows * ground.fine.y - top)

  for (let spriteY = Math.max(0, -top); spriteY < lastY; spriteY += 1) {
    const from = spriteY * spriteWidth
    const to = (top + spriteY) * width + left
    for (let spriteX = firstX; spriteX < lastX; spriteX += 1) {
      const paint = sprite.samples[from + spriteX]!
      if (paint === EMPTY) continue

      samples[to + spriteX] = paint
      if (cover) cover[Math.floor((top + spriteY) / ground.fine.y) * ground.columns + Math.floor((left + spriteX) / ground.fine.x)] = y
    }
  }
}

const stillLife = () => IDENTITY
const only = (parts: readonly Part[], isWanted: (joint: string) => boolean) => parts.filter(({ joint }) => isWanted(joint))
const SWING_FRAME = only(SWING, joint => joint !== 'seat')
const SWING_SEAT = only(SWING, joint => joint === 'seat')
const SWING_BOX: Box = { columns: 2.6, above: 2.05, below: 0.25 }
const BACKDROP = [
  { name: 'tree', parts: TREE, box: { columns: 2.4, above: 2.6, below: 0.25 } },
  { name: 'slide', parts: SLIDE, box: { columns: 2.7, above: 1.7, below: 0.25 } },
  { name: 'swing', parts: SWING_FRAME, box: SWING_BOX },
] as const

const GIFT = unpackModel(buildGift())
const GIFT_TAG: Tag = { label: 'A gift!', color: '#ffd75f', kind: 'car', element: null, rarity: 'legendary', size: 'large' }
const giftTiltAt = (tick: number) => (tick % GIFT_SHAKE_TICKS < 6 ? (tick % 4 < 2 ? 0.08 : -0.08) : 0)

const cornerAt = (width: number, column: number, row: number) => row * SAMPLES.y * width + column * SAMPLES.x

type Landscape = { key: string; samples: Int32Array; words: Uint32Array | null; sprites: Map<string, Sprite> }
let landscape: Landscape | null = null

const landscapeOf = (ground: Ground, halfWidth: number): Landscape => {
  const key = JSON.stringify([ground, halfWidth])
  if (landscape?.key === key) return landscape

  const samples = paintMeadow(ground)
  for (const name of PLACE_NAMES) dropShadow(samples, ground, placeOf(halfWidth, name), 0, SHADOW_RADIUS[name])
  for (const { name, parts, box } of BACKDROP) {
    const spot = placeOf(halfWidth, name)
    pasteSprite(samples, ground, { ...spot, z: 0, sprite: drawSprite(ground.fine, unitAt(ground, spot), parts, stillLife, box) })
  }

  landscape = { key, samples, words: null, sprites: new Map() }

  return landscape
}

const wordsOf = (scenery: Landscape, ground: Ground) => {
  if (scenery.words) return scenery.words

  const { samples } = scenery
  const width = ground.columns * ground.fine.x
  const words = new Uint32Array(ground.columns * ground.rows * WORDS_PER_CELL)
  for (let row = 0; row < ground.rows; row += 1) {
    for (let column = 0; column < ground.columns; column += 1) {
      setCell(words, row * ground.columns + column, toCell(samples, width, cornerAt(width, column, row), SOFT_GAP))
    }
  }
  scenery.words = words

  return words
}

const ashTickOf = ({ task }: Player) => (task.kind === 'vanish' ? task.tick - GOODBYE_TICKS : -Infinity)
const isLeaving = ({ task }: Player) => task.kind === 'vanish'

const placePlayer = (player: Player, parts: readonly Part[], { kind, size }: Tag, talkingId: string | null) => {
  const growth = GROWTH[size]
  const situation: Situation = { isWorking: false, isTyping: false, isTalking: player.id === talkingId, pointer: null, stats: player.stats, stride: player.stride, kind }
  const stance = chain(stretch(growth, growth, growth), rollBy(player.roll), yawBy(player.facing))
  const scene = placeWithSmoke(parts, player.life, situation)

  return { parts: scene.parts, place: (part: Part) => chain(stance, scene.place(part)) }
}

const dropShadow = (samples: Int32Array, ground: Ground, spot: Spot, z: number, radius: number) => {
  const { column, row, scale } = project(ground, spot)
  const size = (radius * ground.rowsPerUnit * scale) / (1 + z * 0.8)
  paintEllipse(samples, ground, column, row, size * 2, size * 0.36, under => mix(under, SHADE, 0.32))
}

const PLAYER_BOX: Box = { columns: 1.7, above: 1.5, below: 0.25 }

type Portrait = { sprite: Sprite; paintedAt: number }
const portraits = new Map<string, Portrait>()
let paintings = 0

const isLively = ({ stride, life, task }: Player) => stride > 0 || life.act !== null || task.kind === 'ride'

const refreshPortraits = ({ world, bodies, tags, talkingId }: Cast, ground: Ground) => {
  paintings += 1
  const ageOf = ({ id }: Player) => paintings - (portraits.get(id)?.paintedAt ?? -Infinity)
  const isDue = (player: Player) => ashTickOf(player) < 0 && ageOf(player) >= (isLively(player) ? LIVELY_FRAMES : CALM_FRAMES)
  const stalest = world.players.filter(player => bodies.has(player.id) && isDue(player)).toSorted((a, b) => ageOf(b) - ageOf(a))

  stalest.forEach((player, at) => {
    if (at >= MOST_FRESH_PLAYERS && portraits.has(player.id)) return

    const { parts, place } = placePlayer(player, bodies.get(player.id)!, tags.get(player.id)!, talkingId)
    portraits.set(player.id, { sprite: drawSprite(ground.fine, unitAt(ground, player), parts, place, PLAYER_BOX), paintedAt: paintings })
  })
}

const actorsOf = ({ world, egg, giftId, tags }: Cast, ground: Ground, sprites: Map<string, Sprite>): Actor[] => {
  const { halfWidth, ball, players, apples } = world
  const recall = (key: string, spot: Spot, parts: readonly Part[], place: (part: Part) => Matrix, box: Box, z = 0): Actor => {
    const sprite = sprites.get(key) ?? drawSprite(ground.fine, unitAt(ground, spot), parts, place, box)
    sprites.set(key, sprite)

    return { ...spot, z, sprite }
  }
  const rider = players.find(({ task }) => task.kind === 'ride' && task.station === 'swing')?.task
  const angle = rider?.kind === 'ride' ? Math.round(swingAngle(rider.tick) * SWING_STEPS) / SWING_STEPS : 0
  const spin = Math.round(ball.roll * ROLL_STEPS) % 12
  const nest = placeOf(halfWidth, 'nest')
  const eggSize = stretch(EGG_SCALE, EGG_SCALE, EGG_SCALE)
  const giftTilt = giftTiltAt(world.tick)
  const giftPose = chain(stretch(GIFT_SCALE, GIFT_SCALE, GIFT_SCALE), rollBy(giftTilt), yawBy(GIFT_TURN))
  const placeEgg = placeParts(egg.life, { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats: CALM_STATS })(egg.parts)
  const ballSprite = recall(`ball ${spin}`, { x: 0, y: 1 }, BALL, () => rollBy(spin / ROLL_STEPS), { columns: 0.5, above: 0.25, below: 0.25 }).sprite
  const appleSprite = recall('apple', { x: 0, y: 0.3 }, APPLE, stillLife, { columns: 0.4, above: 0.25, below: 0.2 }).sprite

  return [
    recall(`seat ${angle}`, placeOf(halfWidth, 'swing'), SWING_SEAT, turnSwing(angle), SWING_BOX),
    recall('nest', nest, NEST, stillLife, { columns: 1.3, above: 0.6, below: 0.25 }),
    { ...recall(`egg ${egg.tag.element} ${egg.life.act ? egg.life.actTick : 'calm'}`, { x: nest.x, y: nest.y + 0.001 }, egg.parts, part => chain(eggSize, placeEgg(part)), PLAYER_BOX, 0.14), halo: haloOf(egg.tag, EGG_SCALE, world.tick) },
    ...(giftId ? [recall(`gift ${giftTilt}`, placeOf(halfWidth, 'gift'), GIFT, () => giftPose, PLAYER_BOX)] : []),
    { x: ball.x, y: ball.y, z: ball.z + BALL_RADIUS, sprite: ballSprite },
    ...apples.filter(({ place }) => place !== 'gone').map(({ x, y, z }): Actor => ({ x, y, z, sprite: appleSprite })),
    ...players.flatMap((player): Actor[] => {
      const sprite = portraits.get(player.id)?.sprite
      if (!sprite) return []

      const ashTick = ashTickOf(player)
      const { x, y, z } = player

      const tag = tags.get(player.id)
      const halo = tag && ashTick <= 0 ? haloOf(tag, GROWTH[tag.size], world.tick) : undefined

      return [{ x, y, z, halo, sprite: ashTick > 0 ? { ...sprite, samples: burnAway(sprite, ashTick) } : sprite }]
    }),
  ]
}

const haloOf = ({ rarity }: Tag, growth: number, tick: number): Halo | undefined => {
  const shine = shineOf(rarity)

  return shine ? { paint: toPaint(shine.color), size: growth * (tick % 20 < 10 ? 0.7 : 0.74) } : undefined
}

const glow = (samples: Int32Array, ground: Ground, { x, y, z, halo }: Actor) => {
  if (!halo) return

  const { column, row, scale } = project(ground, { x, y }, z + halo.size * 0.62)
  const unit = halo.size * ground.rowsPerUnit * scale
  for (const [ring, strength] of HALO_RINGS) paintEllipse(samples, ground, column, row, unit * 2 * ring, unit * ring, under => mix(under, halo.paint, strength))
}

const blowAshes = (samples: Int32Array, ground: Ground, player: Player) => {
  const sprite = portraits.get(player.id)?.sprite
  const ashTick = ashTickOf(player)
  if (!sprite || ashTick <= 0) return

  const { left, top } = cornerOf(ground, player, sprite)
  const width = ground.columns * ground.fine.x
  const flake = flakeOf(ground.fine)
  scatterAshes(sprite, ashTick, (x, y, paint) => {
    const firstX = Math.max(0, left + x)
    const lastX = Math.min(width, left + x + flake.x)
    const lastY = Math.min(ground.rows * ground.fine.y, top + y + flake.y)
    for (let row = Math.max(0, top + y); row < lastY; row += 1) {
      for (let column = firstX; column < lastX; column += 1) samples[row * width + column] = paint
    }
  })
}

const areaOf = (id: string, ground: Ground, spot: Spot, z: number, growth: number): Area => {
  const { column, row, scale } = project(ground, spot, z)
  const unit = ground.rowsPerUnit * scale * growth

  return { id, left: column - unit, right: column + unit, top: row - unit * 1.1, bottom: row + 1.5, nearness: spot.y }
}

const write = (overlay: Overlay, { columns, rows }: Size, text: string, column: number, row: number, ink: number, paper = EMPTY, isClear = (_at: number) => true) => {
  const left = Math.max(0, Math.min(columns - text.length, Math.round(column - text.length / 2)))
  if (row < 0 || row >= rows) return

  const cells = [...text].map((letter, index) => ({ at: row * columns + left + index, letter }))
  if (cells.every(({ at }) => isClear(at))) for (const { at, letter } of cells) overlay.set(at, { text: letter, ink, paper })
}

const overlayFor = ({ world, tags, egg, eggId, giftId, selectedId }: Cast, areas: readonly Area[], ground: Ground, cover: Cover): Overlay => {
  const overlay: Overlay = new Map()
  const floatGlyphs = (glyphs: readonly Glyph[], { left, right, top, bottom }: Area) => {
    for (const { text, color, x, y } of glyphs) write(overlay, ground, text, left + x * (right - left), Math.round(top + (y - 0.15) * (bottom - top)), toPaint(color))
  }
  const nameAreas = areas.toSorted((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId) || a.nearness - b.nearness)

  for (const player of world.players.filter(candidate => !isLeaving(candidate))) {
    const area = areas.find(({ id }) => id === player.id)
    const isExpressive = player.life.act !== null || player.life.isAsleep
    if (area) floatGlyphs(sparksAround(shineOf(tags.get(player.id)?.rarity ?? null), player.life.tick), area)
    if (area && isExpressive) floatGlyphs(glyphsOf(player.life, tags.get(player.id)?.element ?? null), area)
  }
  const nestArea = areas.find(({ id }) => id === eggId)
  if (nestArea) floatGlyphs(sparksAround(shineOf(egg.tag.rarity), world.tick), nestArea)
  const lawnTags = new Map([[eggId, egg.tag], [giftId, GIFT_TAG]])
  const giftArea = areas.find(({ id }) => id === giftId)
  if (giftArea) floatGlyphs(sparksAround(shineOf(GIFT_TAG.rarity), world.tick), giftArea)
  for (const area of nameAreas) {
    const player = world.players.find(({ id }) => id === area.id)
    const tag = lawnTags.get(area.id) ?? tags.get(area.id)
    if (!tag || (player && isLeaving(player))) continue

    const isSelected = area.id === selectedId
    const center = (area.left + area.right) / 2
    write(overlay, ground, ` ${tag.label} `, center, Math.min(ground.rows - 1, Math.round(area.bottom - 0.5)), isSelected ? TAG_INK : toPaint(tag.color), isSelected ? toPaint(tag.color) : TAG_PAPER, at => isSelected || cover[at]! <= area.nearness + 0.002)
    if (isSelected) write(overlay, ground, '▼', center, Math.max(0, Math.round(area.top - 1)), POINTER)
  }
  for (const player of world.players) {
    if (player.task.kind !== 'vanish' || ashTickOf(player) > 0) continue

    const { left, right, top } = areaOf(player.id, ground, player, player.z, GROWTH[tags.get(player.id)?.size ?? 'large'])
    write(overlay, ground, ` ${player.task.words} `, (left + right) / 2, Math.max(0, Math.round(top - 1)), TAG_INK, POINTER)
  }

  return overlay
}

export const areasOf = ({ world, tags, eggId, giftId }: Cast, size: Size): Area[] => {
  const ground = groundOf(size, world.players.length)

  return [
    ...world.players.filter(({ task }) => task.kind !== 'vanish').map(player => areaOf(player.id, ground, player, player.z, GROWTH[tags.get(player.id)?.size ?? 'large'])),
    areaOf(eggId, ground, placeOf(world.halfWidth, 'nest'), 0, EGG_SCALE),
    ...(giftId ? [areaOf(giftId, ground, placeOf(world.halfWidth, 'gift'), 0, GIFT_SCALE)] : []),
  ]
}

export const spotAt = (size: Size, guestCount: number, column: number, row: number): Spot | null => {
  const ground = groundOf(size, guestCount)
  const lawnRows = ground.rows - ground.horizon - FOOT_ROWS
  if (lawnRows <= 0 || row < ground.horizon) return null

  const y = (row - ground.horizon) / lawnRows

  return { x: (column - ground.columns / 2) / 2 / unitAt(ground, { x: 0, y }), y }
}

export const treePointAt = (size: Size, { halfWidth, players }: World, column: number, row: number) => {
  const ground = groundOf(size, players.length)
  const tree = placeOf(halfWidth, 'tree')
  const trunk = project(ground, tree)
  const unit = unitAt(ground, tree)

  return { x: tree.x + (column - trunk.column) / 2 / unit, z: (trunk.row - row) / unit }
}

export const findAt = (areas: readonly Area[], column: number, row: number) =>
  areas.filter(({ left, right, top, bottom }) => column >= left && column <= right && row >= top && row <= bottom).toSorted((a, b) => b.nearness - a.nearness)[0]?.id

const isSameCell = (samples: Int32Array, others: Int32Array, width: number, corner: number) => {
  for (let y = 0; y < SAMPLES.y; y += 1) {
    const from = corner + y * width
    for (let at = from; at < from + SAMPLES.x; at += 1) if (samples[at] !== others[at]) return false
  }

  return true
}

const paintPark = (cast: Cast, size: Size, fine: Fineness) => {
  const { world } = cast
  const ground = groundOf(size, world.players.length, fine)
  const scenery = landscapeOf(ground, world.halfWidth)
  const samples = scenery.samples.slice()

  dropShadow(samples, ground, world.ball, world.ball.z, 0.17)
  if (cast.giftId) dropShadow(samples, ground, placeOf(world.halfWidth, 'gift'), 0, GIFT_SHADOW)
  for (const player of world.players) {
    const solidShare = 1 - Math.max(0, ashTickOf(player)) / ASH_TICKS
    dropShadow(samples, ground, player, player.z, 0.42 * solidShare * GROWTH[cast.tags.get(player.id)?.size ?? 'large'])
  }
  const cover: Cover = new Float32Array(ground.columns * ground.rows)
  refreshPortraits(cast, ground)
  for (const actor of actorsOf(cast, ground, scenery.sprites).toSorted((a, b) => a.y - b.y)) {
    glow(samples, ground, actor)
    pasteSprite(samples, ground, actor, cover)
  }
  for (const player of world.players) blowAshes(samples, ground, player)

  return { ground, scenery, samples, overlay: overlayFor(cast, areasOf(cast, size), ground, cover) }
}

export const renderPark = (cast: Cast, size: Size): Uint32Array => {
  const { ground, scenery, samples, overlay } = paintPark(cast, size, SAMPLES)
  const { columns, rows } = ground
  const words = wordsOf(scenery, ground).slice()
  const width = columns * SAMPLES.x

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const corner = cornerAt(width, column, row)
      if (!isSameCell(samples, scenery.samples, width, corner)) setCell(words, row * columns + column, toCell(samples, width, corner, SOFT_GAP))
    }
  }
  for (const [at, { text, ink, paper }] of overlay) {
    setCell(words, at, { text, ink, paper: paper === EMPTY ? words[at * WORDS_PER_CELL + 2]! : paper })
  }

  return words
}

const writeLetter = (samples: Int32Array, { columns, fine }: Ground, at: number, { text, ink, paper }: Cell) => {
  const width = columns * fine.x
  const corner = Math.floor(at / columns) * fine.y * width + (at % columns) * fine.x
  const high = Math.round(fine.y * LETTER_SHARE)
  const top = Math.floor((fine.y - high) / 2)

  for (let y = 0; y < fine.y; y += 1) {
    const letterY = Math.floor(((y - top) * LETTER_SIZE.rows) / high)
    for (let x = 0; x < fine.x; x += 1) {
      const letterX = Math.floor((x * LETTER_SIZE.columns) / (fine.x - 1))
      const isInside = letterX < LETTER_SIZE.columns && letterY >= 0 && letterY < LETTER_SIZE.rows
      const paint = isInside && isLetterInked(text, letterX, letterY) ? ink : paper
      if (paint !== EMPTY) samples[corner + y * width + x] = paint
    }
  }
}

export const pictureOfPark = (cast: Cast, size: Size, fine: Fineness) => {
  const { ground, samples, overlay } = paintPark(cast, size, fine)
  for (const [at, cell] of overlay) writeLetter(samples, ground, at, cell)

  return { samples, width: ground.columns * fine.x }
}

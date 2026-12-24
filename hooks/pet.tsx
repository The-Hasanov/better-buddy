import type { ClientModule } from 'claude-code'

import type { CarLook, Cue, Element, Kind, PackedModel, Rarity, Stats } from '../types'
import { ACT_TICKS, eggLife, FRAME_MS, glyphsOf, liveOneTick, newborn, REVEAL_TICK, startAct, TICKS_PER_DRAWING_AWAY, TICKS_PER_DRAWING_SLOW, ticksIn, ticksPerDrawing } from './behavior'
import type { Life, Situation } from './behavior'
import { buildCar } from './car'
import { buildGift, buildOpeningGift } from './gift'
import { hatchScene } from './hatching'
import { buildCrackingEgg, buildEgg, unpackModel } from './mesh'
import type { Part } from './mesh'
import { renderParts } from './render'
import type { Size } from './render'
import { placeWithSmoke } from './smoke'

export type Tap = 'pet' | 'none'

export type PetProps = {
  buddyId: string
  isEgg: boolean
  model?: PackedModel
  element: Element | null
  kind: Kind
  car: CarLook | null
  rarity: Rarity | null
  cue: Cue | null
  isWorking: boolean
  isTyping: boolean
  isTalking: boolean
  isEggReady: boolean
  isCracking: boolean
  isPaused: boolean
  isSlow: boolean
  friendSide: 'left' | 'right' | null
  tap: Tap
  stats: Stats
  size: Size
}

type Body = { lastFrameAt: number; undrawnTicks: number; hasCracked: boolean; props: PetProps; life: Life; situation: Situation; cueId: number | null; clicks: readonly number[] }
type Frame = { body: Body }

const TICKLE_CLICKS = 4
const MODEL_REQUEST_TICKS = 10
const TICKLE_TICKS = 25

const unpacked = new Map<string, Part[]>()

const unpackOnce = (key: string, build: () => PackedModel) => {
  const parts = unpacked.get(key) ?? unpackModel(build())
  unpacked.set(key, parts)

  return parts
}

type Wrapping = Pick<PetProps, 'kind' | 'element'>

const closedOf = ({ kind, element }: Wrapping) => (kind === 'car' ? unpackOnce('gift', buildGift) : unpackOnce(`${element} egg`, () => buildEgg(element)))
const openingOf = ({ kind, element }: Wrapping) => (kind === 'car' ? unpackOnce('opening gift', buildOpeningGift) : unpackOnce(`${element} cracking egg`, () => buildCrackingEgg(element)))

const bodyPartsOf = ({ buddyId, model, isEgg, element, kind, car }: PetProps) => {
  if (isEgg) return closedOf({ kind, element })
  if (car) return unpackOnce(`${car.paint} ${car.species}`, () => buildCar({ id: buddyId, ...car }))

  return model ? unpackOnce(buddyId, () => model) : unpacked.get(buddyId)
}

const sceneOf = ({ life, situation }: Body, { isEgg, element, kind, rarity }: PetProps, parts: readonly Part[]) => {
  if (!isEgg && life.act === 'crack') return hatchScene(life, situation, element, rarity, openingOf({ kind, element }), parts)

  return { ...placeWithSmoke(parts, life, situation), glyphs: glyphsOf(life, element) }
}

const situationOf = ({ isWorking, isTyping, isTalking, stats, isEgg, kind }: PetProps, pointer: Situation['pointer']): Situation => ({
  isWorking, isTyping, isTalking, stats, pointer, kind: isEgg ? 'creature' : kind,
})

const FRIEND_AT = { left: { x: -0.05, y: 0.35 }, right: { x: 1.05, y: 0.35 } } as const

const watchFriend = (situation: Situation, { friendSide }: PetProps): Situation =>
  friendSide && !situation.pointer ? { ...situation, pointer: FRIEND_AT[friendSide] } : situation

const Pet: ClientModule<PetProps, Frame> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { cue, isCracking, size } = props
  const body: Body = surface.state?.body ?? { lastFrameAt: Date.now(), undrawnTicks: 0, hasCracked: false, props, life: newborn(), situation: situationOf(props, null), cueId: null, clicks: [] }

  body.situation = situationOf(props, body.situation.pointer)
  body.props = props

  const parts = bodyPartsOf(props)
  if (!isCracking) body.hasCracked = false
  if (parts && isCracking && !body.hasCracked) {
    body.hasCracked = true
    body.life = startAct(body.life, 'crack')
  }

  if (cue && cue.id !== body.cueId && body.life.act !== 'crack') {
    body.cueId = cue.id
    body.life = startAct(body.life, cue.act)
  }

  if (surface.state === undefined) {
    surface.every(FRAME_MS, () => {
      const ticks = ticksIn(Date.now() - body.lastFrameAt)
      body.lastFrameAt = Date.now()
      if (body.props.isPaused) return

      if (!bodyPartsOf(body.props)) {
        body.life = { ...body.life, tick: body.life.tick + 1 }
        if (body.life.tick % MODEL_REQUEST_TICKS === 1) surface.post({ propsWithoutModel: body.props })
        return
      }

      const isResting = surface.isMotionReduced && body.life.act === null
      if (isResting) return

      for (let tick = 0; tick < ticks; tick += 1) {
        body.life = body.props.isEgg ? eggLife(body.life, body.props.isEggReady) : liveOneTick(body.life, watchFriend(body.situation, body.props))
        if (body.life.act === 'crack' && body.life.actTick === REVEAL_TICK) surface.post({ isRevealed: true })
        if (body.life.act === 'crack' && body.life.actTick === ACT_TICKS.crack - 1) surface.post({ isSceneOver: true })
      }
      body.undrawnTicks += ticks
      const fewestTicks = body.props.isSlow ? TICKS_PER_DRAWING_SLOW : surface.isWindowFocused ? 1 : TICKS_PER_DRAWING_AWAY
      if (body.undrawnTicks < Math.max(fewestTicks, ticksPerDrawing(body.life, body.situation))) return

      body.undrawnTicks = 0
      surface.setState({ body })
    })
    surface.onPointer(event => {
      if (event.type === 'leave') {
        body.situation = { ...body.situation, pointer: null }
        return
      }
      body.situation = { ...body.situation, pointer: { x: event.x / Math.max(1, surface.columns), y: event.y / Math.max(1, surface.rows) } }

      const { tap, buddyId } = body.props
      if (event.type !== 'down' || body.life.act === 'crack') return

      if (tap === 'pet') {
        body.clicks = [...body.clicks.filter(tick => body.life.tick - tick < TICKLE_TICKS), body.life.tick]
        const isTickle = body.clicks.length >= TICKLE_CLICKS
        body.life = startAct(body.life, isTickle ? 'giggle' : 'cuddle')
        surface.post({ touch: isTickle ? 'tickle' : 'pet', buddyId })
        surface.setState({ body })
      }
    })
    surface.setState({ body })
  }

  if (!parts) return <Box width={size.columns} height={size.rows} />

  const scene = sceneOf(body, props, parts)
  const lines = renderParts(scene.parts, scene.place, scene.glyphs, size)

  return (
    <Box flexDirection="column">
      {lines.map(runs => (
        <Text wrap="truncate">
          {runs.map(({ text, color, backgroundColor }) =>
            color ? (
              <Text color={color} backgroundColor={backgroundColor}>
                {text}
              </Text>
            ) : (
              text
            ),
          )}
        </Text>
      ))}
    </Box>
  )
}

export default Pet

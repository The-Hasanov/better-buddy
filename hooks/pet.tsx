import type { ClientModule } from 'claude-code'

import type { Cue, Element, Kind, PackedModel, Stats } from '../types'
import { ACT_TICKS, FRAME_MS, glyphsOf, liveOneTick, newborn, placeParts, REVEAL_TICK, startAct } from './behavior'
import type { Life, Situation } from './behavior'
import { hatchScene } from './hatching'
import { buildCrackingEgg, buildEgg, unpackModel } from './mesh'
import type { Part } from './mesh'
import { renderParts } from './render'
import type { Size } from './render'

export type Tap = 'pet' | 'pick' | 'none'

export type PetProps = {
  buddyId: string
  isEgg: boolean
  model?: PackedModel
  element: Element | null
  kind: Kind
  cue: Cue | null
  isWorking: boolean
  isTyping: boolean
  isTalking: boolean
  isEggReady: boolean
  isCracking: boolean
  hasKeys: boolean
  isPaused: boolean
  ticksPerFrame: number
  friendSide: 'left' | 'right' | null
  tap: Tap
  stats: Stats
  size: Size
}

type Body = { lastFrameAt: number; skippedTicks: number; hasCracked: boolean; props: PetProps; life: Life; situation: Situation; cueId: number | null; clicks: readonly number[] }
type Frame = { body: Body }

const TICKLE_CLICKS = 4
const MODEL_REQUEST_TICKS = 10
const MOST_LATE_TICKS = 4
const TICKLE_TICKS = 25
const CALM_WOBBLE_TICKS = 45
const EAGER_WOBBLE_TICKS = 15

const unpacked = new Map<string, Part[]>()

const unpackOnce = (key: string, build: () => PackedModel) => {
  const parts = unpacked.get(key) ?? unpackModel(build())
  unpacked.set(key, parts)

  return parts
}

const eggOf = (element: Element | null) => unpackOnce(`${element} egg`, () => buildEgg(element))
const crackingEggOf = (element: Element | null) => unpackOnce(`${element} cracking egg`, () => buildCrackingEgg(element))

const bodyPartsOf = ({ buddyId, model, isEgg, element }: PetProps) => {
  if (isEgg) return eggOf(element)

  return model ? unpackOnce(buddyId, () => model) : unpacked.get(buddyId)
}

const sceneOf = ({ life, situation }: Body, { isEgg, element }: PetProps, parts: readonly Part[]) => {
  if (!isEgg && life.act === 'crack') return hatchScene(life, situation, element, crackingEggOf(element), parts)

  return { parts, place: placeParts(life, situation)(parts), glyphs: glyphsOf(life, element, situation) }
}

const situationOf = ({ isWorking, isTyping, isTalking, stats, isEgg, kind }: PetProps, pointer: Situation['pointer']): Situation => ({
  isWorking, isTyping, isTalking, stats, pointer, kind: isEgg ? 'creature' : kind,
})

const FRIEND_AT = { left: { x: -0.05, y: 0.35 }, right: { x: 1.05, y: 0.35 } } as const

const watchFriend = (situation: Situation, { friendSide }: PetProps): Situation =>
  friendSide && !situation.pointer ? { ...situation, pointer: FRIEND_AT[friendSide] } : situation

const eggLife = (life: Life, isReady: boolean): Life => {
  const tick = life.tick + 1
  const wobbleTick = tick % (isReady ? EAGER_WOBBLE_TICKS : CALM_WOBBLE_TICKS)
  const isWobbling = wobbleTick < 12

  return { ...newborn(), tick, act: isWobbling ? 'wobble' : null, actTick: isWobbling ? wobbleTick : 0, gazeX: 0.4 }
}

const STEPS: Readonly<Record<string, number>> = { left: -1, right: 1 }

const Pet: ClientModule<PetProps, Frame> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { cue, isCracking, size } = props
  const body: Body = surface.state?.body ?? { lastFrameAt: Date.now(), skippedTicks: 0, hasCracked: false, props, life: newborn(), situation: situationOf(props, null), cueId: null, clicks: [] }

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
      body.skippedTicks += 1
      if (body.skippedTicks < body.props.ticksPerFrame) return

      body.skippedTicks = 0
      const lateTicks = Math.round((Date.now() - body.lastFrameAt) / FRAME_MS)
      const ticks = Math.max(1, Math.min(MOST_LATE_TICKS * body.props.ticksPerFrame, lateTicks))
      body.lastFrameAt = Date.now()
      if (body.props.isPaused) return

      if (!bodyPartsOf(body.props)) {
        body.life = { ...body.life, tick: body.life.tick + 1 }
        if (body.props.ticksPerFrame > 1 || body.life.tick % MODEL_REQUEST_TICKS === 1) surface.post({ propsWithoutModel: body.props })
        return
      }

      const isResting = !surface.isWindowFocused || (surface.isMotionReduced && body.life.act === null)
      if (isResting) return

      for (let tick = 0; tick < ticks; tick += 1) {
        body.life = body.props.isEgg ? eggLife(body.life, body.props.isEggReady) : liveOneTick(body.life, watchFriend(body.situation, body.props))
        if (body.life.act === 'crack' && body.life.actTick === REVEAL_TICK) surface.post({ isRevealed: true })
        if (body.life.act === 'crack' && body.life.actTick === ACT_TICKS.crack - 1) surface.post({ isSceneOver: true })
      }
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

      if (tap === 'pick') surface.post({ pickedId: buddyId })
      if (tap === 'pet') {
        body.clicks = [...body.clicks.filter(tick => body.life.tick - tick < TICKLE_TICKS), body.life.tick]
        const isTickle = body.clicks.length >= TICKLE_CLICKS
        body.life = startAct(body.life, isTickle ? 'giggle' : 'cuddle')
        surface.post({ touch: isTickle ? 'tickle' : 'pet', buddyId })
        surface.setState({ body })
      }
    })
    if (props.hasKeys) {
      surface.onKey(({ key }) => {
        const step = STEPS[key]
        if (step) surface.post({ step })
        if (key === 'return') surface.post({ isChosen: true })
      })
    }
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

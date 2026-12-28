import type { ClientModule, ClientSurface, JsonValue } from 'claude-code'

import type { CarLook, Cue, Element, Kind, PackedModel, Rarity, Stats } from '../types'
import { ACT_TICKS, eggLife, FRAME_MS, liveOneTick, newborn, REVEAL_TICK, startAct, TICKS_PER_DRAWING_AWAY, TICKS_PER_DRAWING_SLOW, ticksIn, ticksPerDrawing } from './behavior'
import type { Life, Situation } from './behavior'
import { renderParts } from './render'
import type { Glyph, Size } from './render'
import { bodyPartsOf, sceneOf } from './scene'
import { tileParts } from './tiles'

export type Tap = 'pet' | 'none'

export type Canvas = 'cells' | 'tiles' | 'picture'
export type PictureFrame = { petKey: string; life: Life; situation: Situation; props: PetProps }

export type PetProps = {
  petKey: string
  canvas: Canvas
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

type Body = { lastFrameAt: number; undrawnTicks: number; hasCracked: boolean; props: PetProps; life: Life; situation: Situation; cueId: number | null; isNewsOnItsWay: boolean; clicks: readonly number[] }
type Frame = { body: Body }

const TICKLE_CLICKS = 4
const MODEL_REQUEST_TICKS = 10
const TICKLE_TICKS = 25
const TICKS_PER_TILE_DRAWING = 2

const situationOf = ({ isWorking, isTyping, isTalking, stats, isEgg, kind }: PetProps, pointer: Situation['pointer']): Situation => ({
  isWorking, isTyping, isTalking, stats, pointer, kind: isEgg ? 'creature' : kind,
})

const FRIEND_AT = { left: { x: -0.05, y: 0.35 }, right: { x: 1.05, y: 0.35 } } as const

const watchFriend = (situation: Situation, { friendSide }: PetProps): Situation =>
  friendSide && !situation.pointer ? { ...situation, pointer: FRIEND_AT[friendSide] } : situation

const tell = (surface: ClientSurface<Frame>, body: Body, news: JsonValue) => {
  body.isNewsOnItsWay = true
  surface.post(news)
}

const showPicture = (surface: ClientSurface<Frame>, body: Body) => {
  const wouldReplaceNews = body.isNewsOnItsWay
  body.isNewsOnItsWay = false
  if (body.props.canvas !== 'picture' || wouldReplaceNews) return

  const { model: _model, ...props } = body.props
  surface.post({ picture: { petKey: props.petKey, life: body.life, situation: body.situation, props } })
}

const drawTiles = ({ Box, Text }: ClientSurface<Frame>['elements'], scene: ReturnType<typeof sceneOf>, size: Size) => {
  const drawSign = ({ text, color, x, y }: Glyph) => (
    <Box position="absolute" left={x * (size.columns - 1)} top={y * (size.rows - 1)}>
      <Text color={color}>{text}</Text>
    </Box>
  )

  return (
    <Box width={size.columns} height={size.rows}>
      {scene.glyphs.filter(({ isBehind }) => isBehind).map(drawSign)}
      {tileParts(scene.parts, scene.place, size).map(({ left, top, width, height, color }) => (
        <Box position="absolute" left={left} top={top} width={width} height={height} backgroundColor={color} />
      ))}
      {scene.glyphs.filter(({ isBehind }) => !isBehind).map(drawSign)}
    </Box>
  )
}

const Pet: ClientModule<PetProps, Frame> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { cue, isCracking, size } = props
  const body: Body = surface.state?.body ?? { lastFrameAt: Date.now(), undrawnTicks: 0, hasCracked: false, props, life: newborn(), situation: situationOf(props, null), cueId: null, isNewsOnItsWay: false, clicks: [] }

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
        if (body.life.tick % MODEL_REQUEST_TICKS === 1) tell(surface, body, { propsWithoutModel: body.props })
        return
      }

      const isResting = surface.isMotionReduced && body.life.act === null
      if (isResting) return

      for (let tick = 0; tick < ticks; tick += 1) {
        body.life = body.props.isEgg ? eggLife(body.life, body.props.isEggReady) : liveOneTick(body.life, watchFriend(body.situation, body.props))
        if (body.life.act === 'crack' && body.life.actTick === REVEAL_TICK) tell(surface, body, { isRevealed: true })
        if (body.life.act === 'crack' && body.life.actTick === ACT_TICKS.crack - 1) tell(surface, body, { isSceneOver: true })
      }
      body.undrawnTicks += ticks
      const usualTicks = body.props.canvas === 'tiles' ? TICKS_PER_TILE_DRAWING : 1
      const fewestTicks = body.props.isSlow ? TICKS_PER_DRAWING_SLOW : surface.isWindowFocused ? usualTicks : TICKS_PER_DRAWING_AWAY
      if (body.undrawnTicks < Math.max(fewestTicks, ticksPerDrawing(body.life, body.situation))) return

      body.undrawnTicks = 0
      surface.setState({ body })
      showPicture(surface, body)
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
        tell(surface, body, { touch: isTickle ? 'tickle' : 'pet', buddyId })
        surface.setState({ body })
      }
    })
    surface.setState({ body })
  }

  if (!parts || props.canvas === 'picture') return <Box width={size.columns} height={size.rows} />

  const scene = sceneOf(body.life, body.situation, props, parts)
  if (props.canvas === 'tiles') return drawTiles(surface.elements, scene, size)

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

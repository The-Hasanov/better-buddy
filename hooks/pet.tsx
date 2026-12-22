import type { ClientModule } from 'claude-code'

import type { Cue, PackedModel, Stats } from '../types'
import { FRAME_MS, glyphsOf, liveOneTick, newborn, placeParts, startAct } from './behavior'
import type { Life, Situation } from './behavior'
import { buildEgg, unpackModel } from './mesh'
import type { Part } from './mesh'
import { renderParts } from './render'
import type { Size } from './render'

export type PetProps = {
  model: PackedModel | null
  spots: string
  cue: Cue | null
  isWorking: boolean
  isTyping: boolean
  isTalking: boolean
  stats: Stats
  size: Size
}

type Body = { life: Life; situation: Situation; cueId: number | null; clicks: readonly number[]; isEgg: boolean }
type Frame = { body: Body }

const SHELL = '#f3e6c8'
const TICKLE_CLICKS = 4
const TICKLE_TICKS = 25
const EGG_WOBBLE_TICKS = 45

const unpacked = new Map<string, Part[]>()

const partsOf = (model: PackedModel | null, spots: string) => {
  const key = model ? model.id : `egg${spots}`
  const parts = unpacked.get(key) ?? unpackModel(model ?? buildEgg(SHELL, spots))
  unpacked.set(key, parts)

  return parts
}

const situationOf = ({ isWorking, isTyping, isTalking, stats }: PetProps, pointer: Situation['pointer']): Situation => ({
  isWorking, isTyping, isTalking, stats, pointer,
})

const eggLife = (life: Life): Life => {
  const tick = life.tick + 1
  const isWobbling = tick % EGG_WOBBLE_TICKS < 12

  return { ...newborn(), tick, act: isWobbling ? 'wobble' : null, actTick: isWobbling ? tick % EGG_WOBBLE_TICKS : 0, gazeX: 0.4 }
}

const Pet: ClientModule<PetProps, Frame> = (props, surface) => {
  const { Box, Text } = surface.elements
  const { model, spots, cue, size } = props
  const body: Body = surface.state?.body ?? { life: newborn(), situation: situationOf(props, null), cueId: null, clicks: [], isEgg: model === null }

  body.situation = situationOf(props, body.situation.pointer)

  if (cue && cue.id !== body.cueId) {
    body.cueId = cue.id
    body.life = startAct(body.life, cue.act)
  }

  if (surface.state === undefined) {
    surface.every(FRAME_MS, () => {
      const isResting = !surface.isWindowFocused || (surface.isMotionReduced && body.life.act === null)
      if (isResting) return

      body.life = body.isEgg ? eggLife(body.life) : liveOneTick(body.life, body.situation)
      surface.setState({ body })
    })
    surface.onPointer(event => {
      if (event.type === 'leave') {
        body.situation = { ...body.situation, pointer: null }
        return
      }
      body.situation = { ...body.situation, pointer: { x: event.x / Math.max(1, surface.columns), y: event.y / Math.max(1, surface.rows) } }

      if (event.type === 'down') {
        body.clicks = [...body.clicks.filter(tick => body.life.tick - tick < TICKLE_TICKS), body.life.tick]
        const isTickle = body.clicks.length >= TICKLE_CLICKS
        body.life = startAct(body.life, isTickle ? 'giggle' : 'cuddle')
        surface.post({ touch: isTickle ? 'tickle' : 'pet' })
        surface.setState({ body })
      }
    })
    surface.setState({ body })
  }

  body.isEgg = model === null
  const parts = partsOf(model, spots)
  const lines = renderParts(parts, placeParts(body.life, body.situation)(parts), glyphsOf(body.life), size)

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

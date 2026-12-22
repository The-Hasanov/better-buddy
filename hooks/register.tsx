import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Act, Cue, Identity, PackedModel, Rarity } from '../types'
import { isPackedModel } from './mesh'
import type { Size } from './render'
import { rollIdentity } from './roll'
import { cleanLine, describeSelf, drawCard, pickLine } from './voice'
import type { Bond, Occasion } from './voice'

const COMMAND = 'better-buddy'
const LARGEST_ROWS = 12
const SMALLEST_ROWS = 8
const ROWS_BESIDE_PROMPT = 4
const COLUMNS_PER_ROW = 2.17
const BUBBLE_COLUMNS = 18
const BUBBLE_OVERLAP = 4
const BUBBLE_BOTTOM = 7
const SPEECH_MS = 8_000
const TYPING_MS = 2_000
const EGG_CHECK_MS = 2_000
const AFTER_COMMAND_MS = 300
const DAY_MS = 86_400_000
const LONG_TURN_MS = 15_000
const EXCERPT = 400

const RARITY_COLORS: Record<Rarity, string> = { common: '#5fc9b8', uncommon: '#7ed957', rare: '#5b9dff', legendary: '#ffb347' }
const NO_BOND: Bond = { pets: 0, turns: 0, lastSeenAt: 0 }

const identityAtom = atom({ plugin: 'better-buddy', key: 'identity' } as const, null as Identity | null)
const modelAtom = atom({ plugin: 'better-buddy', key: 'model' } as const, null as PackedModel | null)
const speechAtom = atom({ plugin: 'better-buddy', key: 'speech' } as const, null as string | null)
const cueAtom = atom({ plugin: 'better-buddy', key: 'cue' } as const, null as Cue | null)
const typingAtom = atom({ plugin: 'better-buddy', key: 'isTyping' } as const, false)

let hasVoice = true
let silence: Timer | undefined
let eggCheck: Timer | undefined
let quietUntil = 0
let lastEditAt = 0
let lastPrompt = ''

const folderOf = async ($: EngineInterface) => {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '.'

  return `${home}/.claude/better-buddy`
}

const readJson = async ($: EngineInterface, name: string): Promise<unknown> => {
  const path = `${await folderOf($)}/${name}`
  const isThere = await $.fs.stat(path).then(() => true, () => false)

  return isThere ? JSON.parse(await $.fs.read(path)) : null
}

const readBond = async ($: EngineInterface): Promise<Bond> => ({ ...NO_BOND, ...((await $.store.get('bond')) as Partial<Bond> | undefined) })

const growBond = async ($: EngineInterface, growth: Partial<Bond>) => {
  const bond = await readBond($)
  await $.store.set('bond', { pets: bond.pets + (growth.pets ?? 0), turns: bond.turns + (growth.turns ?? 0), lastSeenAt: await $.clock.now() })
}

const act = async ($: EngineInterface, name: Act) => {
  await update($, cueAtom, cue => ({ id: (cue?.id ?? 0) + 1, act: name }))
}

const say = async ($: EngineInterface, line: string | null) => {
  if (line === null) return

  silence?.cancel()
  await update($, speechAtom, () => line)
  silence = $.clock.after(SPEECH_MS, () => {
    void update($, speechAtom, () => null)
  })
}

const think = async ($: EngineInterface, identity: Identity, overheard: string) => {
  const reply = await $.model.complete({
    model: 'haiku',
    system: describeSelf(identity, await readBond($)),
    prompt: await $.session.redact(overheard),
    maxTokens: 60,
    timeoutMs: 9_000,
  })

  return reply.isAnswered ? cleanLine(reply.text) : null
}

const react = async ($: EngineInterface, occasion: Occasion, overheard?: string) => {
  const identity = await read($, identityAtom)
  const isHatched = (await read($, modelAtom)) !== null
  if (!identity || !isHatched) return

  const thought = hasVoice && overheard ? await think($, identity, overheard) : null
  await say($, thought ?? (overheard && occasion === 'done' ? null : pickLine(occasion, identity)))
}

const restBeforeNextRemark = async ($: EngineInterface) => {
  const identity = await read($, identityAtom)
  const talkative = ((identity?.stats.cheek ?? 50) + (identity?.stats.energy ?? 50)) / 2
  quietUntil = (await $.clock.now()) + 150_000 - talkative * 1_000
}

const isQuietTime = async ($: EngineInterface) => (await $.clock.now()) < quietUntil

const loadModel = async ($: EngineInterface) => {
  const model = await readJson($, 'model.json')
  if (!isPackedModel(model)) return false

  await update($, modelAtom, () => model)

  return true
}

const watchEgg = ($: EngineInterface) => {
  eggCheck?.cancel()
  eggCheck = $.clock.every(EGG_CHECK_MS, () => {
    void hatchWhenReady($)
  })
}

const hatchWhenReady = async ($: EngineInterface) => {
  if (!(await loadModel($))) return

  eggCheck?.cancel()
  await act($, 'hatch')
  await react($, 'hatch')
}

const wakeUp = async ($: EngineInterface) => {
  const identity = (await readJson($, 'identity.json')) as Identity | null
  await update($, identityAtom, () => identity)
  if (!identity) return

  if (!(await loadModel($))) {
    watchEgg($)
    return
  }

  const { lastSeenAt } = await readBond($)
  const wasAway = lastSeenAt > 0 && (await $.clock.now()) - lastSeenAt > DAY_MS
  await act($, wasAway ? 'joy' : 'wave')
  await react($, wasAway ? 'return' : 'hello')
  await growBond($, {})
}

const keepOldFriend = async ($: EngineInterface, identity: Identity) => {
  const folder = await folderOf($)
  const friend = `${folder}/friends/${identity.name.toLowerCase()}-${identity.id}`
  const model = await readJson($, 'model.json')

  await $.fs.write(`${friend}/identity.json`, JSON.stringify(identity, null, 2))
  if (model === null) return

  await $.fs.write(`${friend}/model.json`, JSON.stringify(model))
  await $.fs.remove(`${folder}/model.json`)
}

const layEgg = async ($: EngineInterface) => {
  const previous = await read($, identityAtom)
  if (previous) await keepOldFriend($, previous)

  const identity = rollIdentity(Math.random, await $.clock.now())
  await $.fs.write(`${await folderOf($)}/identity.json`, JSON.stringify(identity, null, 2))
  await $.store.set('bond', { ...NO_BOND, lastSeenAt: await $.clock.now() })
  await update($, modelAtom, () => null)
  await update($, speechAtom, () => null)
  await update($, identityAtom, () => identity)
}

const askClaudeToHatch = ($: EngineInterface) => {
  watchEgg($)
  $.clock.after(AFTER_COMMAND_MS, () => {
    void $.prompt.submit({ text: 'Hatch my buddy. Use the better-buddy:hatch skill.' })
  })
}

const noticeTyping = async ($: EngineInterface) => {
  lastEditAt = await $.clock.now()
  if (await read($, typingAtom)) return

  await update($, typingAtom, () => true)
  stopTypingWhenQuiet($)
}

const stopTypingWhenQuiet = ($: EngineInterface) => {
  $.clock.after(TYPING_MS, () => {
    void checkTyping($)
  })
}

const checkTyping = async ($: EngineInterface) => {
  const isStillTyping = (await $.clock.now()) - lastEditAt < TYPING_MS

  if (isStillTyping) {
    stopTypingWhenQuiet($)
  } else {
    await update($, typingAtom, () => false)
  }
}

const answerMention = async ($: EngineInterface, prompt: string) => {
  await act($, 'listen')
  await restBeforeNextRemark($)
  await react($, 'mention', `The developer speaks to you or about you: ${prompt.slice(0, EXCERPT)}`)
}

const remarkOnTurn = async ($: EngineInterface, answer: string, durationMs: number) => {
  await growBond($, { turns: 1 })
  const isQuiet = await isQuietTime($)
  if (durationMs > LONG_TURN_MS || !isQuiet) await act($, 'joy')
  if (isQuiet) return

  await restBeforeNextRemark($)
  await react($, 'done', `The developer asked: ${lastPrompt.slice(0, EXCERPT)}\n\nClaude finished and said: ${answer.slice(0, EXCERPT)}`)
}

const flinch = async ($: EngineInterface) => {
  if (await isQuietTime($)) return

  await restBeforeNextRemark($)
  await act($, 'startle')
  await react($, 'error')
}

const pickSize = (floatRows: number, availableColumns: number): Size | null => {
  const rows = Math.floor(Math.min(LARGEST_ROWS, floatRows + ROWS_BESIDE_PROMPT, availableColumns / COLUMNS_PER_ROW))

  return rows < SMALLEST_ROWS ? null : { rows, columns: Math.round(rows * COLUMNS_PER_ROW) }
}

const isMentioned = (name: string, prompt: string) => new RegExp(`(^|[^\\p{L}])${name}([^\\p{L}]|$)`, 'iu').test(prompt)

const introduce = ({ name, species }: Identity) =>
  `${name} is the user's ${species}, a pet from the better-buddy plugin that sits beside the message box. ${name} answers in its own speech bubble. When the user speaks to ${name}, do not answer as ${name}: keep to your own part in a few words.`

export const register: Register = (on, options) => {
  hasVoice = options['voice'] !== false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: 'Hatch your 3D buddy, or see its card',
      argumentHint: '[new]',
    })
    void wakeUp($)

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const identity = await read($, identityAtom)
    const isHatched = (await read($, modelAtom)) !== null

    if (identity && isHatched && e.args.trim() !== 'new') return { text: drawCard(identity, await readBond($)) }
    if (!identity || isHatched) await layEgg($)
    askClaudeToHatch($)

    return { text: 'An egg! Claude makes the 3D model now. This takes some minutes and uses your plan limits.' }
  })

  on('prompt.edit', ($, e, next) => {
    void noticeTyping($)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta) return next(e)

    lastPrompt = e.text
    const identity = await read($, identityAtom)
    if (!identity || !isMentioned(identity.name, e.text)) return next(e)

    void answerMention($, e.text)

    return next({ ...e, context: [...(e.context ?? []), introduce(identity)] })
  })

  on('tool.call', async ($, e, next) => {
    const answer = await next(e)
    if (answer.isError) void flinch($)

    return answer
  })

  on('turn.complete', ($, e, next) => {
    const isMainAnswer = e.agentId === undefined && e.reason === 'answer'
    if (isMainAnswer) void remarkOnTurn($, e.answer, e.durationMs)

    return next(e)
  })

  on('ui.message', async ($, e, next) => {
    const { touch } = e.data as { touch?: 'pet' | 'tickle' }

    if (touch) {
      await growBond($, { pets: 1 })
      await react($, touch)
    }

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const identity = await read($, identityAtom)
    if ((e.surface !== 'terminal' && e.surface !== 'desktop') || !identity) return next(e)

    const size = pickSize(e.props.floatRows, Math.min(e.props.floatColumns, e.props.maxColumns))
    if (!size) return next(e)

    const { Box, Client, Text } = $.ui.resolve(e)
    const model = await read($, modelAtom)
    const speech = await read($, speechAtom)
    const color = RARITY_COLORS[identity.rarity]
    const props = {
      model,
      spots: color,
      cue: await read($, cueAtom),
      isWorking: e.props.isWorking,
      isTyping: await read($, typingAtom),
      isTalking: speech !== null,
      stats: identity.stats,
      size,
    }

    return (
      <Box width={size.columns} height={1}>
        <Box position="absolute" bottom={0} right={0} flexDirection="column" alignItems="center">
          <Client key="pet" module="./pet.tsx" props={props} width={size.columns} height={size.rows} />
          <Text color={color} bold>
            {model ? identity.name : 'An egg...'}
          </Text>
        </Box>
        {speech !== null && (
          <Box
            position="absolute"
            bottom={BUBBLE_BOTTOM}
            right={size.columns - BUBBLE_OVERLAP}
            width={BUBBLE_COLUMNS}
            borderStyle="round"
            borderColor={color}
            paddingX={1}
          >
            <Text>{speech}</Text>
          </Box>
        )}
      </Box>
    )
  })
}

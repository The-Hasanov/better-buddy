import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Act, Cue, Identity, Kind, PackedModel, Rarity, Stage, Stats, Visit } from '../types'
import { readAllBuddies, readCurrentBuddy, readEggIdentity, readReadyEgg, seatBuddy, seatHatchling, writeEgg, writeEggModel } from './home'
import type { Buddy } from './home'
import type { PetProps } from './pet'
import { newborn, placeParts, startAct } from './behavior'
import { buildCar } from './car'
import { buildImp, buildMuse } from './characters'
import { kindNamed, KINDS } from './kinds'
import { buildEgg, unpackModel } from './mesh'
import { renderParts } from './render'
import type { Size } from './render'
import { rollIdentity } from './roll'
import { countVisits, findBestFriend, growFriendship, inventTalk, readMemories, remember } from './social'
import { cleanLine, describeCard, describeSelf, drawCard, pickLine, titleOf } from './voice'
import type { Bond, Occasion } from './voice'

const COMMAND = 'better-buddy'
const PANE = 'buddy'
const EGG_ID = 'egg'
const EGG_KINDS: Readonly<Record<string, Kind>> = { [EGG_ID]: 'creature', 'egg-car': 'car', 'egg-muse': 'muse', 'egg-imp': 'imp', 'egg-wtf': 'wtf' }
const HATCHER = 'better-buddy:hatcher'
const OPEN_EGG = 'Open the egg'
const HATCHER_STATUS = 'Something moves in the egg...'
const BUILDERS: Partial<Record<Kind, (identity: Identity) => PackedModel>> = { car: buildCar, muse: buildMuse, imp: buildImp }
const LARGEST_ROWS = 12
const READY_EGG_ROWS = 9
const EGG_FRAME_MS = 300
const EGG_WOBBLE_FRAMES = 6
const GUEST_ROWS = 8
const GUEST_GAP = 1
const VISIT_PAUSE_MS = 900_000
const ARRIVAL_MS = 1_200
const TALK_MS = 6_000
const REST_AFTER_MS = 5_400_000
const LARGEST_STAGE_ROWS = 28
const SHELF_ROWS = 8
const SHELF_TICKS_PER_FRAME = 8
const SHELF_LINES = SHELF_ROWS + 2
const HINT_LINES = 2
const CARD_COLUMNS = 40
const MOST_ON_SHELF = 6
const SMALLEST_ROWS = 8
const ROWS_BESIDE_PROMPT = 4
const COLUMNS_PER_ROW = 2.17
const BUBBLE_COLUMNS = 18
const BUBBLE_OVERLAP = 4
const BUBBLE_BOTTOM = 7
const SPEECH_MS = 8_000
const TYPING_MS = 2_000
const EGG_CHECK_MS = 2_000
const DAY_MS = 86_400_000
const LONG_TURN_MS = 15_000
const EXCERPT = 400
const HELP_TOAST_MS = 15_000

const RARITY_COLORS: Record<Rarity, string> = { common: '#5fc9b8', uncommon: '#7ed957', rare: '#5b9dff', legendary: '#ffb347' }
const EGG_COLOR = '#fff3d0'
const EGG_STATS: Stats = { energy: 50, curiosity: 50, kindness: 50, cheek: 50, courage: 50 }
const NO_BOND: Bond = { pets: 0, turns: 0, lastSeenAt: 0 }

const identityAtom = atom({ plugin: 'better-buddy', key: 'identity' } as const, null as Identity | null)
const speechAtom = atom({ plugin: 'better-buddy', key: 'speech' } as const, null as string | null)
const cueAtom = atom({ plugin: 'better-buddy', key: 'cue' } as const, null as Cue | null)
const typingAtom = atom({ plugin: 'better-buddy', key: 'isTyping' } as const, false)
const eggAtom = atom({ plugin: 'better-buddy', key: 'egg' } as const, null as Identity | null)
const eggReadyAtom = atom({ plugin: 'better-buddy', key: 'isEggReady' } as const, false)
const stageAtom = atom({ plugin: 'better-buddy', key: 'stage' } as const, null as Stage | null)
const visitAtom = atom({ plugin: 'better-buddy', key: 'visit' } as const, null as Visit | null)
const eggTickAtom = atom({ plugin: 'better-buddy', key: 'eggTick' } as const, 0)
const buddiesAtom = atom({ plugin: 'better-buddy', key: 'buddies' } as const, [] as Identity[])

let hasVoice = true
let silence: Timer | undefined
let eggCheck: Timer | undefined
let quietUntil = 0
let lastEditAt = 0
let lastPrompt = ''
let eggWobble: Timer | undefined
let nextVisitAt = 0
let nextRestAt = 0
const models = new Map<string, PackedModel>()

const readBond = async ($: EngineInterface, { id }: Identity): Promise<Bond> => ({
  ...NO_BOND,
  ...((await $.store.get(`bond-${id}`)) as Partial<Bond> | undefined),
})

const growBond = async ($: EngineInterface, identity: Identity, growth: Partial<Bond>) => {
  const bond = await readBond($, identity)
  await $.store.set(`bond-${identity.id}`, {
    pets: bond.pets + (growth.pets ?? 0),
    turns: bond.turns + (growth.turns ?? 0),
    lastSeenAt: await $.clock.now(),
  })
}

const adoptBondOfFirstVersion = async ($: EngineInterface, { id }: Identity) => {
  const bond = await $.store.get('bond')
  if (bond === undefined) return

  await $.store.set(`bond-${id}`, bond)
  await $.store.delete('bond')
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
  const heard = await $.session.redact(overheard)
  const memories = (await readMemories($, identity)).map(({ who, text }) => `${who === 'me' ? identity.name : 'Developer'}: ${text}`)
  const reply = await $.model.complete({
    model: 'haiku',
    system: describeSelf(identity, await readBond($, identity)),
    prompt: [...(memories.length > 0 ? ['Your last talks, oldest first:', ...memories, ''] : []), 'Now:', heard].join('\n'),
    maxTokens: 60,
    timeoutMs: 9_000,
  })

  return reply.isAnswered ? cleanLine(reply.text) : null
}

const answerDeveloper = async ($: EngineInterface, identity: Identity, prompt: string) => {
  const excerpt = prompt.slice(0, EXCERPT)
  const answer = hasVoice ? await think($, identity, `The developer speaks to you or about you: ${excerpt}`) : null
  if (answer) {
    await remember($, identity, [
      { who: 'developer', text: await $.session.redact(excerpt) },
      { who: 'me', text: answer },
    ])
  }

  return answer ?? pickLine('mention', identity)
}

const speak = async ($: EngineInterface, identity: Identity, occasion: Occasion, overheard?: string) => {
  const thought = hasVoice && overheard ? await think($, identity, overheard) : null
  await say($, thought ?? (overheard && occasion === 'done' ? null : pickLine(occasion, identity)))
}

const react = async ($: EngineInterface, occasion: Occasion, overheard?: string) => {
  const identity = await read($, identityAtom)
  const isEggInFront = (await read($, eggAtom)) !== null && !(await read($, eggReadyAtom))
  if (identity && !isEggInFront) await speak($, identity, occasion, overheard)
}

const restBeforeNextRemark = async ($: EngineInterface) => {
  const identity = await read($, identityAtom)
  const talkative = ((identity?.stats.cheek ?? 50) + (identity?.stats.energy ?? 50)) / 2
  quietUntil = (await $.clock.now()) + 150_000 - talkative * 1_000
}

const isQuietTime = async ($: EngineInterface) => (await $.clock.now()) < quietUntil

const waitFor = ($: EngineInterface, delayMs: number) => new Promise<void>(resolve => {
  $.clock.after(delayMs, resolve)
})

const sayInVisit = async ($: EngineInterface, guest: Identity, speaker: 'guest' | 'host', text: string) => {
  await update($, visitAtom, (): Visit => ({ guest, line: { speaker, text } }))
  await waitFor($, TALK_MS)
}

const canVisit = async ($: EngineInterface) =>
  (await read($, visitAtom)) === null && (await read($, stageAtom)) === null && (await read($, eggAtom)) === null

const inviteGuest = async ($: EngineInterface, guest: Identity) => {
  await update($, speechAtom, () => null)
  await update($, visitAtom, (): Visit => ({ guest, line: null }))
  await act($, 'wave')
}

const endVisit = async ($: EngineInterface, host: Identity, guest: Identity) => {
  await growFriendship($, host, guest)
  await update($, visitAtom, () => null)
}

const visitForTalk = async ($: EngineInterface, host: Identity, guest: Identity) => {
  await inviteGuest($, guest)
  const [greeting, answer] = await inventTalk($, guest, host, await countVisits($, host, guest), hasVoice)
  await waitFor($, ARRIVAL_MS)
  await sayInVisit($, guest, 'guest', greeting)
  await act($, 'giggle')
  await sayInVisit($, guest, 'host', answer)
  await endVisit($, host, guest)
}

const comeWhenCalled = async ($: EngineInterface, host: Identity, guest: Identity, prompt: string) => {
  await restBeforeNextRemark($)
  await inviteGuest($, guest)
  const answer = await answerDeveloper($, guest, prompt)
  await sayInVisit($, guest, 'guest', answer ?? 'Here I am!')
  await endVisit($, host, guest)
}

const maybeReceiveVisit = async ($: EngineInterface) => {
  const now = await $.clock.now()
  const host = await read($, identityAtom)
  const guests = (await read($, buddiesAtom)).filter(({ id }) => id !== host?.id)
  const guest = guests[Math.floor(Math.random() * guests.length)]
  if (!host || !guest || now < nextVisitAt || !(await canVisit($))) return false

  nextVisitAt = now + VISIT_PAUSE_MS
  await visitForTalk($, host, guest)

  return true
}

const maybeSuggestRest = async ($: EngineInterface) => {
  const now = await $.clock.now()
  if (now < nextRestAt) return false

  nextRestAt = now + REST_AFTER_MS
  await act($, 'stretch')
  await react($, 'rest')

  return true
}

const helloFor = (now: number): Occasion => {
  const hour = new Date(now).getHours()
  if (hour >= 5 && hour < 11) return 'morning'

  return hour >= 22 || hour < 5 ? 'night' : 'hello'
}

const showBesidePrompt = async ($: EngineInterface, { identity, model }: Buddy) => {
  models.set(identity.id, model)
  await update($, identityAtom, () => identity)
}

const refreshEgg = async ($: EngineInterface) => {
  const egg = await readEggIdentity($)
  const isReady = (await readReadyEgg($)) !== null
  await update($, eggAtom, () => egg)
  await update($, eggReadyAtom, () => isReady)

  return { egg, isReady }
}

const wobbleReadyEgg = ($: EngineInterface) => {
  eggWobble?.cancel()
  eggWobble = $.clock.every(EGG_FRAME_MS, () => {
    void update($, eggTickAtom, tick => tick + 1)
  })
}

const watchEgg = ($: EngineInterface) => {
  eggCheck?.cancel()
  eggCheck = $.clock.every(EGG_CHECK_MS, () => {
    void invitePersonWhenReady($)
  })
}

const invitePersonWhenReady = async ($: EngineInterface) => {
  const { egg, isReady } = await refreshEgg($)
  if (egg && !isReady) return

  eggCheck?.cancel()
  if (!isReady) return

  wobbleReadyEgg($)
  $.ui.toast(`Your egg is ready! Click it, or run /${COMMAND}.`)
}

const wakeUp = async ($: EngineInterface) => {
  await update($, visitAtom, () => null)
  const { egg, isReady } = await refreshEgg($)
  if (egg && !isReady) watchEgg($)
  if (isReady) wobbleReadyEgg($)

  const buddy = await readCurrentBuddy($)
  if (!buddy) return

  await showBesidePrompt($, buddy)
  await adoptBondOfFirstVersion($, buddy.identity)
  const { lastSeenAt } = await readBond($, buddy.identity)
  const wasAway = lastSeenAt > 0 && (await $.clock.now()) - lastSeenAt > DAY_MS
  await act($, wasAway ? 'joy' : 'wave')
  const now = await $.clock.now()
  nextVisitAt = now + VISIT_PAUSE_MS / 3
  nextRestAt = now + REST_AFTER_MS
  await react($, wasAway ? 'return' : helloFor(now))
  await growBond($, buddy.identity, {})
  await loadBuddies($)
}

const layEgg = async ($: EngineInterface, kind: Kind) => {
  await writeEgg($, rollIdentity(Math.random, await $.clock.now(), kind))
  await update($, speechAtom, () => null)
  await refreshEgg($)
}

const askForHelp = ($: EngineInterface, problem: string) => {
  $.ui.toast(`The egg needs help: ${problem.trim().slice(0, EXCERPT)} Then run /${COMMAND} to try again.`, { timeoutMs: HELP_TOAST_MS })
}

const isHatcherAtWork = async ($: EngineInterface) =>
  (await $.agent.list()).some(({ type, taskStatus }) => type === HATCHER && (taskStatus === 'running' || taskStatus === 'pending'))

const warmEgg = async ($: EngineInterface) => {
  watchEgg($)
  if (await isHatcherAtWork($)) return

  const { deny } = await $.agent.spawn({ subagentType: HATCHER, description: 'An egg', prompt: 'Make the body of the pet in the egg.' })
  if (deny) askForHelp($, deny)
}

const hatchAtOnce = async ($: EngineInterface, model: PackedModel) => {
  await writeEggModel($, model)
  await refreshEgg($)
  await openEgg($)
}

const startEgg = async ($: EngineInterface, kind: Kind) => {
  if (!(await read($, eggAtom))) await layEgg($, kind)
  const egg = await read($, eggAtom)
  const build = egg?.kind && BUILDERS[egg.kind]
  if (build) {
    await hatchAtOnce($, build(egg))
    return null
  }

  void warmEgg($)

  return `${egg ? eggNameOf(egg) : 'An egg...'} Something moves in it. Continue your work: the egg calls you when it is ready. This uses your plan limits.`
}

const checkHatcherResult = async ($: EngineInterface, answer: string) => {
  const { egg, isReady } = await refreshEgg($)
  if (egg && !isReady) askForHelp($, answer || 'the work stopped too early.')
}

const loadBuddies = async ($: EngineInterface) => {
  const buddies = await readAllBuddies($)
  for (const { identity, model } of buddies) models.set(identity.id, model)
  await update($, buddiesAtom, () => buddies.map(({ identity }) => identity))
}

const modelOf = async ($: EngineInterface, buddyId: string) => {
  if (!models.has(buddyId)) await loadBuddies($)
  const egg = models.has(buddyId) ? null : await readReadyEgg($)

  return egg?.identity.id === buddyId ? egg.model : models.get(buddyId)
}

const openStage = async ($: EngineInterface, stage: Stage) => {
  await update($, stageAtom, () => stage)

  return (await $.ui.open({ id: PANE, title: 'Better Buddy', placement: 'full', focus: true, closeOnEscape: true })).isPlaced
}

const openEgg = async ($: EngineInterface) => {
  const hatchling = await readReadyEgg($)
  if (!hatchling) {
    await refreshEgg($)
    return
  }

  eggWobble?.cancel()
  models.set(hatchling.identity.id, hatchling.model)
  const isPlaced = await openStage($, { scene: 'crack', buddyId: hatchling.identity.id })
  if (!isPlaced) await welcomeHatchling($)
}

const openGallery = async ($: EngineInterface, { id }: Identity) => {
  await loadBuddies($)

  return openStage($, { scene: 'gallery', buddyId: id })
}

const welcomeHatchling = async ($: EngineInterface) => {
  const hatchling = await readReadyEgg($)
  if (!hatchling) return

  await seatHatchling($, hatchling)
  await loadBuddies($)
  await showBesidePrompt($, hatchling)
  await refreshEgg($)
  await growBond($, hatchling.identity, {})
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, scene: 'reveal' })
  await speak($, hatchling.identity, 'hatch')
}

const showGalleryAfterReveal = async ($: EngineInterface) => {
  await update($, stageAtom, (stage): Stage | null => (stage?.scene === 'reveal' ? { ...stage, scene: 'gallery' } : stage))
}

const lookAt = async ($: EngineInterface, buddyId: string) => {
  await update($, stageAtom, () => ({ scene: 'gallery', buddyId }))
  await update($, speechAtom, () => null)
  await act($, 'wave')
  const identity = (await read($, buddiesAtom)).find(({ id }) => id === buddyId)
  if (identity) await say($, pickLine('meet', identity))
}

const idsOnShelf = (buddies: readonly Identity[], egg: Identity | null) => [...buddies.map(({ id }) => id), ...(egg ? [EGG_ID] : Object.keys(EGG_KINDS))]

const lookAtNeighbor = async ($: EngineInterface, step: number) => {
  const stage = await read($, stageAtom)
  const ids = idsOnShelf(await read($, buddiesAtom), await read($, eggAtom))
  const at = ids.indexOf(stage?.buddyId ?? EGG_ID)
  if (stage?.scene === 'gallery') await lookAt($, ids[(at + step + ids.length) % ids.length]!)
}

const chooseEgg = async ($: EngineInterface, kind: Kind) => {
  if ((await refreshEgg($)).isReady) {
    await openEgg($)
    return
  }

  const news = await startEgg($, kind)
  if (news === null) return

  await $.ui.close({ id: PANE })
  $.ui.toast(news, { timeoutMs: HELP_TOAST_MS })
}

const chooseFromShelf = async ($: EngineInterface) => {
  const stage = await read($, stageAtom)
  if (stage?.scene !== 'gallery') return

  const eggKind = EGG_KINDS[stage.buddyId]
  await (eggKind ? chooseEgg($, eggKind) : chooseBuddy($))
}

const chooseBuddy = async ($: EngineInterface) => {
  const stage = await read($, stageAtom)
  const identity = (await read($, buddiesAtom)).find(({ id }) => id === stage?.buddyId)
  const model = identity && (await modelOf($, identity.id))
  if (!identity || !model) return

  const current = await read($, identityAtom)
  if (current?.id !== identity.id) {
    await seatBuddy($, { identity, model })
    await showBesidePrompt($, { identity, model })
  }
  await $.ui.close({ id: PANE })
  await act($, 'joy')
  await speak($, identity, 'hello')
}

const petBuddy = async ($: EngineInterface, buddyId: string, touch: 'pet' | 'tickle') => {
  const known = [await read($, identityAtom), ...(await read($, buddiesAtom))]
  const identity = known.find(candidate => candidate?.id === buddyId)
  if (!identity) return

  await growBond($, identity, { pets: 1 })
  await speak($, identity, touch)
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
  const identity = await read($, identityAtom)
  if (identity) await say($, await answerDeveloper($, identity, prompt))
}

const remarkOnTurn = async ($: EngineInterface, answer: string, durationMs: number) => {
  const identity = await read($, identityAtom)
  if (!identity) return

  await growBond($, identity, { turns: 1 })
  const isQuiet = await isQuietTime($)
  if (durationMs > LONG_TURN_MS || !isQuiet) await act($, 'joy')
  if (isQuiet) return

  await restBeforeNextRemark($)
  if ((await maybeSuggestRest($)) || (await maybeReceiveVisit($))) return

  await react($, 'done', `The developer asked: ${lastPrompt.slice(0, EXCERPT)}\n\nClaude finished and said: ${answer.slice(0, EXCERPT)}`)
}

const flinch = async ($: EngineInterface) => {
  if (await isQuietTime($)) return

  await restBeforeNextRemark($)
  await act($, 'startle')
  await react($, 'error')
}

const pickSize = (availableRows: number, availableColumns: number): Size | null => {
  const rows = Math.floor(Math.min(LARGEST_ROWS, availableRows, availableColumns / COLUMNS_PER_ROW))

  return rows < SMALLEST_ROWS ? null : { rows, columns: Math.round(rows * COLUMNS_PER_ROW) }
}

const isMentioned = (name: string, prompt: string) => new RegExp(`(^|[^\\p{L}])${name}([^\\p{L}]|$)`, 'iu').test(prompt)

const eggLabelOf = (egg: Identity | null, isReady: boolean, kind: Kind) => {
  if (isReady) return 'Open me!'

  return egg ? eggNameOf(egg) : KINDS[kind].egg
}

const eggNameOf = ({ element }: Identity) => (element ? `${element[0]!.toUpperCase()}${element.slice(1)} egg...` : 'An egg...')

const introduce = ({ name, species }: Identity) =>
  `${name} is the user's ${species}, a pet from the better-buddy plugin that sits beside the message box. ${name} answers in its own speech bubble. You are not ${name}, and ${name} answers the user without you. Never speak as ${name} or in its place. If the message is only for ${name}, write one short line as Claude, such as a remark that ${name} heard it.`

type PetMessage = {
  propsWithoutModel?: PetProps
  touch?: 'pet' | 'tickle'
  buddyId?: string
  pickedId?: string
  step?: number
  isRevealed?: boolean
  isSceneOver?: boolean
  isChosen?: boolean
}

const sizeWithin = (rows: number, columns: number): Size => {
  const fitting = Math.max(SMALLEST_ROWS, Math.floor(Math.min(LARGEST_STAGE_ROWS, rows, columns / COLUMNS_PER_ROW)))

  return { rows: fitting, columns: Math.round(fitting * COLUMNS_PER_ROW) }
}

const shelfAround = (ids: readonly string[], selectedId: string, columns: number) => {
  const places = Math.max(1, Math.min(MOST_ON_SHELF, Math.floor(columns / (SHELF_ROWS * COLUMNS_PER_ROW + 2))))
  const start = Math.max(0, Math.min(ids.indexOf(selectedId) - Math.floor(places / 2), ids.length - places))

  return ids.slice(start, start + places)
}

const describeEgg = (egg: Identity | null, isReady: boolean, kind: Kind) => {
  if (isReady) return { title: 'Your egg is ready!', lines: ['Something wants to come out.'], hint: 'Enter: open the egg' }
  if (egg) return { title: eggNameOf(egg), lines: ['It grows in the background.', 'It calls you when it is ready.'], hint: 'Enter: back to work' }

  return {
    title: KINDS[kind].title,
    lines: ['Who is in it?', '', 'A new creature with its own element,', 'body and character.', '', 'It grows in the background and uses', 'your plan limits. Your other buddies', 'stay with you.'],
    hint: 'Enter: get this egg',
  }
}

const drawReadyEgg = ({ element, stats }: Identity, tick: number) => {
  const parts = unpackModel(buildEgg(element ?? null))
  const frame = tick % (EGG_WOBBLE_FRAMES * 2)
  const life = frame < EGG_WOBBLE_FRAMES ? { ...startAct(newborn(), 'wobble'), actTick: frame * 2 } : newborn()
  const place = placeParts(life, { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats })

  return renderParts(parts, place(parts), [], sizeWithin(READY_EGG_ROWS, Infinity))
}

const STILL: Pick<PetProps, 'kind' | 'cue' | 'isWorking' | 'isTyping' | 'isTalking' | 'isEggReady' | 'isCracking' | 'hasKeys' | 'isPaused' | 'ticksPerFrame' | 'friendSide'> = {
  kind: 'creature', cue: null, isWorking: false, isTyping: false, isTalking: false, isEggReady: false, isCracking: false, hasKeys: false, isPaused: false, ticksPerFrame: 1, friendSide: null,
}

export const register: Register = (on, options) => {
  hasVoice = options['voice'] !== false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: 'See your 3D buddies, select one, or get a new egg',
    })
    void wakeUp($)

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const kind = kindNamed((e.args ?? '').trim().toLowerCase())
    const { egg, isReady } = await refreshEgg($)
    const identity = await read($, identityAtom)

    if (egg && isReady) {
      await openEgg($)
      return {}
    }
    if (identity && !kind) return (await openGallery($, identity)) ? {} : { text: drawCard(identity, await readBond($, identity)) }

    const news = await startEgg($, kind ?? 'creature')

    return news === null ? {} : { text: news }
  })

  on('prompt.edit', ($, e, next) => {
    void noticeTyping($)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta) return next(e)

    lastPrompt = e.text
    const identity = await read($, identityAtom)
    const friend = (await read($, buddiesAtom)).find(({ id, name }) => id !== identity?.id && isMentioned(name, e.text))
    const called = identity && isMentioned(identity.name, e.text) ? identity : friend
    if (!identity || !called) return next(e)

    if (called === identity) void answerMention($, e.text)
    else if (await canVisit($)) void comeWhenCalled($, identity, called, e.text)

    return next({ ...e, context: [...(e.context ?? []), introduce(called)] })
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

  on('agent.offer', { agent: HATCHER }, () => ({ isOffered: false }))

  on('agent.report', async ($, e, next) => {
    if (e.subagentType !== HATCHER) return next(e)

    await checkHatcherResult($, e.text)

    return { consumed: 'The egg shows the result.' }
  })

  on('ui.render', { component: 'AgentRow' }, ($, e, next) =>
    next(e.props.type === HATCHER ? { ...e, props: { ...e.props, label: HATCHER_STATUS } } : e),
  )

  on('ui.message', async ($, e, next) => {
    const { propsWithoutModel, touch, buddyId, pickedId, step, isRevealed, isSceneOver, isChosen } = e.data as PetMessage

    if (propsWithoutModel) return { props: { ...propsWithoutModel, model: await modelOf($, propsWithoutModel.buddyId) } }
    if (isRevealed) await welcomeHatchling($)
    if (isSceneOver) await showGalleryAfterReveal($)
    if (pickedId) await lookAt($, pickedId)
    if (step) await lookAtNeighbor($, step)
    if (isChosen) await chooseFromShelf($)
    if (touch && buddyId) await petBuddy($, buddyId, touch)

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const isReadyEggInPlace = await read($, eggReadyAtom)
    if (isReadyEggInPlace) return next(e)

    const waitingEgg = await read($, eggAtom)
    const identity = waitingEgg ?? (await read($, identityAtom))
    if ((e.surface !== 'terminal' && e.surface !== 'desktop') || !identity) return next(e)

    const size = pickSize(e.props.floatRows + ROWS_BESIDE_PROMPT, Math.min(e.props.floatColumns, e.props.maxColumns))
    if (!size) return next(e)

    const { Box, Client, Text } = $.ui.resolve(e)
    const guestSize = sizeWithin(GUEST_ROWS, e.props.maxColumns)
    const hasRoom = size.columns + GUEST_GAP + guestSize.columns <= e.props.maxColumns
    const visit = waitingEgg || !hasRoom ? null : await read($, visitAtom)
    const speech = waitingEgg ? null : (visit?.line?.text ?? (await read($, speechAtom)))
    const color = RARITY_COLORS[identity.rarity]
    const speaker = visit?.line?.speaker === 'guest' ? visit.guest : identity
    const width = size.columns + (visit ? GUEST_GAP + guestSize.columns : 0)
    const props: PetProps = {
      ...STILL,
      buddyId: identity.id,
      isEgg: waitingEgg !== null,
      element: identity.element ?? null,
      kind: identity.kind ?? 'creature',
      cue: await read($, cueAtom),
      isWorking: e.props.isWorking,
      isTyping: await read($, typingAtom),
      isTalking: speech !== null && speaker === identity,
      isPaused: (await read($, stageAtom)) !== null,
      friendSide: visit ? 'left' : null,
      tap: waitingEgg ? 'none' : 'pet',
      stats: identity.stats,
      size,
    }

    return (
      <Box width={width} height={1}>
        <Box position="absolute" bottom={0} right={0} flexDirection="column" alignItems="center">
          <Client key="pet" module="./pet.tsx" props={props} width={size.columns} height={size.rows} />
          <Text color={color} bold>
            {waitingEgg ? eggNameOf(identity) : identity.name}
          </Text>
        </Box>
        {visit && (
          <Box position="absolute" bottom={0} right={size.columns + GUEST_GAP} flexDirection="column" alignItems="center">
            <Client
              key={`guest-${visit.guest.id}`}
              module="./pet.tsx"
              props={{
                ...STILL,
                buddyId: visit.guest.id,
                isEgg: false,
                element: visit.guest.element ?? null,
                kind: visit.guest.kind ?? 'creature',
                cue: { id: 1, act: 'wave' },
                isTalking: speaker === visit.guest,
                friendSide: 'right',
                tap: 'pet',
                stats: visit.guest.stats,
                size: guestSize,
              }}
              width={guestSize.columns}
              height={guestSize.rows}
            />
            <Text color={RARITY_COLORS[visit.guest.rarity]} bold>
              {visit.guest.name}
            </Text>
          </Box>
        )}
        {speech !== null && (
          <Box
            position="absolute"
            bottom={visit ? GUEST_ROWS + 1 : BUBBLE_BOTTOM}
            right={size.columns - BUBBLE_OVERLAP}
            width={BUBBLE_COLUMNS}
            borderStyle="round"
            borderColor={RARITY_COLORS[speaker.rarity]}
            paddingX={1}
          >
            <Text>{visit ? `${speaker.name}: ${speech}` : speech}</Text>
          </Box>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const egg = await read($, eggAtom)
    const isWaitingForPerson = egg && (await read($, eggReadyAtom)) && !(await read($, stageAtom))
    if (!isWaitingForPerson) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const hasRoom = e.props.maxRows > READY_EGG_ROWS + 1
    const lines = hasRoom ? drawReadyEgg(egg, await read($, eggTickAtom)) : []

    return (
      <Box width={e.props.bodyColumns} justifyContent="flex-end">
        {hasRoom ? (
          <Button key="open-egg" label={OPEN_EGG} plain onPress={() => openEgg($)}>
            <Box flexDirection="column" alignItems="center">
              {lines.map(runs => (
                <Text>
                  {runs.map(({ text, color, backgroundColor }) => (
                    <Text color={color} backgroundColor={backgroundColor}>
                      {text}
                    </Text>
                  ))}
                </Text>
              ))}
              <Text bold inverse>{` ${OPEN_EGG} `}</Text>
            </Box>
          </Button>
        ) : (
          <Button key="open-egg" label={OPEN_EGG} variant="primary" onPress={() => openEgg($)} />
        )}
      </Box>
    )
  })

  on('ui.close', async ($, e, next) => {
    const closed = await next(e)
    if (e.id === PANE) await update($, stageAtom, () => null)

    return closed
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)

    const { Box, Client, Text } = $.ui.resolve(e)
    const stage = await read($, stageAtom)
    if (!stage) return <Text dimColor>{`Run /${COMMAND} to see your buddies.`}</Text>

    const buddies = await read($, buddiesAtom)
    const egg = await read($, eggAtom)
    const isEggReady = egg !== null && (await read($, eggReadyAtom))
    const isGallery = stage.scene === 'gallery'
    const identity = [egg, ...buddies].find(candidate => candidate?.id === stage.buddyId) ?? null
    const current = await read($, identityAtom)
    const speech = await read($, speechAtom)

    const eggText = describeEgg(egg, isEggReady, EGG_KINDS[stage.buddyId] ?? 'creature')
    const buddyHint = identity && identity.id !== current?.id ? `Enter: take ${identity.name} with you` : 'Enter: back to work'
    const title = identity ? titleOf(identity) : eggText.title
    const bestFriend = identity && (await findBestFriend($, identity, buddies))
    const friendLine = bestFriend ? [`Best friend: ${bestFriend.name} · ${bestFriend.visits} visits`] : []
    const card = identity ? [...describeCard(identity, await readBond($, identity)), ...friendLine] : eggText.lines
    const color = identity ? RARITY_COLORS[identity.rarity] : EGG_COLOR

    const { bodyColumns: columns, scroll } = e.props
    const rows = scroll.bodyRows
    const hasShelf = isGallery && rows >= SMALLEST_ROWS + SHELF_LINES + HINT_LINES
    const size = sizeWithin(rows - HINT_LINES - (hasShelf ? SHELF_LINES : 0), isGallery ? columns - CARD_COLUMNS : columns)
    const shelfSize = sizeWithin(SHELF_ROWS, columns)
    const shelf = shelfAround(idsOnShelf(buddies, egg), stage.buddyId, columns).map(id => {
      const friend = buddies.find(buddy => buddy.id === id)
      const heart = id === current?.id ? '♥ ' : ''

      return {
        id,
        color: friend ? RARITY_COLORS[friend.rarity] : EGG_COLOR,
        label: friend ? `${heart}${friend.name}` : eggLabelOf(egg, isEggReady, EGG_KINDS[id] ?? 'creature'),
        props: {
          ...STILL,
          buddyId: id,
          isEgg: !friend,
          isEggReady,
          element: (friend ?? egg)?.element ?? null,
          kind: friend?.kind ?? 'creature',
          tap: 'pick',
          ticksPerFrame: SHELF_TICKS_PER_FRAME,
          stats: friend?.stats ?? EGG_STATS,
          size: shelfSize,
        } satisfies PetProps,
      }
    })
    const props: PetProps = {
      ...STILL,
      buddyId: stage.buddyId,
      isEgg: !identity,
      isEggReady,
      element: (identity ?? egg)?.element ?? null,
      kind: identity?.kind ?? 'creature',
      cue: isGallery ? await read($, cueAtom) : null,
      isTalking: speech !== null,
      isCracking: stage.scene === 'crack',
      hasKeys: true,
      tap: identity ? 'pet' : 'none',
      stats: identity?.stats ?? EGG_STATS,
      size,
    }

    return (
      <Box flexDirection="column" width={columns} height={rows} alignItems="center" justifyContent="center">
        <Box flexDirection="row" alignItems="center">
          <Client key="stage" module="./pet.tsx" props={props} width={size.columns} height={size.rows} autoFocus />
          {isGallery && (
            <Box flexDirection="column" width={CARD_COLUMNS} paddingLeft={2}>
              <Text color={color} bold>
                {title}
              </Text>
              {card.map(line => (
                <Text>{line || ' '}</Text>
              ))}
              <Text color={color}>{speech === null ? ' ' : `“${speech}”`}</Text>
            </Box>
          )}
        </Box>
        {hasShelf && (
          <Box flexDirection="row" gap={2} height={shelfSize.rows} flexShrink={0}>
            {shelf.map(place => (
              <Client key={`shelf-${place.id}`} module="./pet.tsx" props={place.props} width={shelfSize.columns} height={shelfSize.rows} />
            ))}
          </Box>
        )}
        {hasShelf && (
          <Box flexDirection="row" gap={2} height={2} flexShrink={0}>
            {shelf.map(place => (
              <Box width={shelfSize.columns} justifyContent="center">
                <Text color={place.color} inverse={place.id === stage.buddyId}>
                  {` ${place.label} `}
                </Text>
              </Box>
            ))}
          </Box>
        )}
        {stage.scene === 'reveal' && (
          <Text color={color} bold>
            {`✦ ${title} ✦`}
          </Text>
        )}
        {isGallery && <Text dimColor>{`← → select · ${identity ? buddyHint : eggText.hint} · Esc: close`}</Text>}
      </Box>
    )
  })
}

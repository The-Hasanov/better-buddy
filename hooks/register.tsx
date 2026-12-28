import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, Register, Timer } from 'claude-code'

import type { Act, CarLook, Cue, EggWork, Identity, Kind, PackedModel, Size as BuddySize, Stage, Stats, Visit } from '../types'
import { banishBuddy, exportBuddy, readAllBuddies, readCurrentBuddy, readEggIdentity, readReadyEgg, saveBuddy, saveIdentity, seatBuddy, seatHatchling, writeEgg, writeEggModel } from './home'
import type { Buddy } from './home'
import type { PadMessage } from './pad'
import type { Canvas, PetProps, PictureFrame } from './pet'
import { BLANK_PICTURE, paintPicture } from './picture'
import type { Picture } from './picture'
import { bodyPartsOf, sceneOf } from './scene'
import { tileParts } from './tiles'
import { canPicture, clickPlayground, eggPartsOf, paintPlayground, picturePlayground, playOnce, startGoodbye, throwToSelected } from './playground'
import type { Playground } from './playground'
import type { PlayNews } from './play'
import { FRAME_MS, newborn, placeParts, startAct, TICKS_PER_DRAWING_AWAY, ticksIn } from './behavior'
import { RARITY_COLORS, shineOf, sparksAround } from './rarity'
import { buildCar, CARS, PAINT_NAMES } from './car'
import { buildImp, buildMuse } from './characters'
import { renderParts } from './render'
import type { Size } from './render'
import { cleanName, isNameTaken, pickFreeName, rollIdentity } from './roll'
import { countVisits, findBestFriend, forgetBuddy, growFriendship, inventTalk, readMemories, remember } from './social'
import { cleanLine, describeBriefly, describeCard, describeSelf, drawCard, pickLine, titleOf } from './voice'
import type { Bond, Occasion } from './voice'
import { isMentioned, wishIn } from './wishes'
import type { Wish } from './wishes'

const COMMAND = 'better-buddy'
const PANE = 'better-buddy'
const PAD = 'pad'
const PARK = 'park'
const PARK_PICTURE = 'park-picture'
const NAME_FIELD = 'name'
const EGG_ID = 'egg'
const GIFT_ID = 'gift'
const GIFT_OPENED_KEY = 'isGiftOpened'
const BUILDERS: Partial<Record<Kind, (identity: Identity) => PackedModel>> = { muse: buildMuse, imp: buildImp }
const HIDDEN_KEY = 'isHidden'
const EGG_PULSE_KEY = 'eggPulse'
const HATCHER = 'better-buddy:hatcher'
const OPEN_EGG = 'Open the egg'
const HATCHER_STATUS = 'Something moves in the egg...'
const SIZE_ROWS: Record<BuddySize, number> = { tiny: 6, small: 8, medium: 10, large: 12 }
const SIZES = Object.keys(SIZE_ROWS) as BuddySize[]
const READY_EGG_ROWS = 9
const EGG_FRAME_MS = 300
const REST_PER_WORK = 0.5
const SLOW_PICTURE_MS = 35
const PICTURE_PROBE = 'picture-probe'
const PROBE_GAP_MS = 500
const MOST_PROBES = 12
const TEXT_IN_PLACE_OF_PICTURE = 'draws its alt'
const NEWEST_PICTURE_SHARE = 0.2
const EGG_WOBBLE_FRAMES = 6
const GUEST_ROWS = 8
const GUEST_GAP = 1
const ROWS_WITH_NEIGHBOR = 8
const VISIT_PAUSE_MS = 900_000
const ARRIVAL_MS = 1_200
const TALK_MS = 6_000
const REST_AFTER_MS = 5_400_000
const LARGEST_STAGE_ROWS = 28
const HINT_LINES = 2
const ACTION_LINES = 2
const BRIEF_LINES = 3
const EVERYBODY_HERE = { isAway: false, isMotionReduced: false }
const CARD_COLUMNS = 42
const CARD_PADDING = 2
const LONGEST_CARD_ROWS = 20
const PORTRAIT_ROWS = 14
const FEWEST_COLUMNS_WITH_CARD = 110
const LARGEST_PLAYGROUND: Size = { columns: 220, rows: 66 }
const SMALLEST_ROWS = 8
const ROWS_BESIDE_PROMPT = 4
const COLUMNS_PER_ROW = 2.17
const BUBBLE_COLUMNS = 18
const BUBBLE_OVERLAP = 4
const BUBBLE_BOTTOM = 7
const SPEECH_MS = 8_000
const TYPING_MS = 2_000
const EGG_CHECK_MS = 2_000
const EGG_PULSE_LIFE_MS = 10_000
const ACTIVE_STATUSES: readonly string[] = ['pending', 'running', 'waiting']
const DAMAGED_BUDDY = 'Your buddy cannot wake: a file in ~/.claude/better-buddy is damaged. Repair identity.json or model.json there, then try again.'
const DAY_MS = 86_400_000
const LONG_TURN_MS = 15_000
const EXCERPT = 400
const HELP_TOAST_MS = 15_000

const EGG_COLOR = '#fff3d0'
const VOID_COLOR = '#d48cff'
const EGG_STATS: Stats = { energy: 50, curiosity: 50, kindness: 50, cheek: 50, courage: 50 }
const NO_BOND: Bond = { pets: 0, turns: 0, catches: 0, apples: 0, lastSeenAt: 0 }

const identityAtom = atom({ plugin: 'better-buddy', key: 'identity' } as const, null as Identity | null)
const speechAtom = atom({ plugin: 'better-buddy', key: 'speech' } as const, null as string | null)
const cueAtom = atom({ plugin: 'better-buddy', key: 'cue' } as const, null as Cue | null)
const typingAtom = atom({ plugin: 'better-buddy', key: 'isTyping' } as const, false)
const eggAtom = atom({ plugin: 'better-buddy', key: 'egg' } as const, null as Identity | null)
const eggReadyAtom = atom({ plugin: 'better-buddy', key: 'isEggReady' } as const, false)
const eggWorkAtom = atom({ plugin: 'better-buddy', key: 'eggWork' } as const, 'none' as EggWork)
const stageAtom = atom({ plugin: 'better-buddy', key: 'stage' } as const, null as Stage | null)
const visitAtom = atom({ plugin: 'better-buddy', key: 'visit' } as const, null as Visit | null)
const eggTickAtom = atom({ plugin: 'better-buddy', key: 'eggTick' } as const, 0)
const neighborAtom = atom({ plugin: 'better-buddy', key: 'hasNeighbor' } as const, false)
const hiddenAtom = atom({ plugin: 'better-buddy', key: 'isHidden' } as const, false)
const slowAtom = atom({ plugin: 'better-buddy', key: 'isSlow' } as const, false)
const picturesAtom = atom({ plugin: 'better-buddy', key: 'canDrawPictures' } as const, null as boolean | null)
const giftAtom = atom({ plugin: 'better-buddy', key: 'isGiftHere' } as const, false)
const buddiesAtom = atom({ plugin: 'better-buddy', key: 'buddies' } as const, [] as Identity[])

let hasVoice = true
let silence: Timer | undefined
let eggCheck: Timer | undefined
let quietUntil = 0
let lastEditAt = 0
let lastPrompt = ''
let grantedPrompt: string | null = null
let eggWobble: Timer | undefined
let nextVisitAt = 0
let nextRestAt = 0
let playTimer: Timer | undefined
let playground: Playground | null = null
let isDrawing = false
let nextFrameAt = 0
let lastPlayedAt = 0
let usualPictureMs = 0
const ASLEEP = { sessionId: null as string | null, isAwake: Promise.resolve(false) }
let awakening = ASLEEP
let undrawnTicks = 0
let viewer = EVERYBODY_HERE
const models = new Map<string, PackedModel>()
const pictures = new Map<string, Picture>()
const petsInPainting = new Set<string>()
let pictureProbe: Timer | undefined

const readBond = async ($: EngineInterface, { id }: Identity): Promise<Bond> => ({
  ...NO_BOND,
  ...((await $.store.get(`bond-${id}`)) as Partial<Bond> | undefined),
})

const growBond = async ($: EngineInterface, identity: Identity, growth: Partial<Bond>) => {
  const bond = await readBond($, identity)
  await $.store.set(`bond-${identity.id}`, {
    pets: bond.pets + (growth.pets ?? 0),
    turns: bond.turns + (growth.turns ?? 0),
    catches: bond.catches + (growth.catches ?? 0),
    apples: bond.apples + (growth.apples ?? 0),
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

const isMine = async ($: EngineInterface, { id }: Identity) =>
  [await read($, identityAtom), ...(await read($, buddiesAtom))].some(buddy => buddy?.id === id)

const answerDeveloper = async ($: EngineInterface, identity: Identity, prompt: string) => {
  const excerpt = prompt.slice(0, EXCERPT)
  const answer = hasVoice ? await think($, identity, `The developer speaks to you or about you: ${excerpt}`) : null
  if (answer && (await isMine($, identity))) {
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

const isEggInFront = async ($: EngineInterface) => (await read($, eggWorkAtom)) === 'here' && (await read($, eggAtom)) !== null && !(await read($, eggReadyAtom))

const react = async ($: EngineInterface, occasion: Occasion, overheard?: string) => {
  const identity = await read($, identityAtom)
  if (identity && !(await isEggInFront($)) && !(await read($, hiddenAtom))) await speak($, identity, occasion, overheard)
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

const isVisiting = async ($: EngineInterface, { id }: Identity) => (await read($, visitAtom))?.guest.id === id

const sayInVisit = async ($: EngineInterface, guest: Identity, speaker: 'guest' | 'host', text: string) => {
  if (!(await isVisiting($, guest))) return

  await update($, visitAtom, (): Visit => ({ guest, line: { speaker, text } }))
  await waitFor($, TALK_MS)
}

const canVisit = async ($: EngineInterface) =>
  (await read($, visitAtom)) === null && (await read($, stageAtom)) === null && !(await isEggInFront($)) && !(await read($, eggReadyAtom)) && !(await read($, neighborAtom)) && !(await read($, hiddenAtom))

const inviteGuest = async ($: EngineInterface, guest: Identity) => {
  await update($, speechAtom, () => null)
  await update($, visitAtom, (): Visit => ({ guest, line: null }))
  await act($, 'wave')
}

const endVisit = async ($: EngineInterface, host: Identity, guest: Identity) => {
  if (!(await isVisiting($, guest))) return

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

type EggPulse = { eggId: string; sessionId: string; at: number }

const isHatcherAtWork = async ($: EngineInterface) => (await $.agent.list()).some(({ type, status }) => type === HATCHER && ACTIVE_STATUSES.includes(status))

const findEggWork = async ($: EngineInterface, { id }: Identity): Promise<EggWork> => {
  const pulse = (await $.store.get(EGG_PULSE_KEY)) as EggPulse | undefined
  const isAlive = pulse?.eggId === id && (await $.clock.now()) - pulse.at < EGG_PULSE_LIFE_MS
  const isElsewhere = isAlive && pulse.sessionId !== (await $.session.id())
  if (await isHatcherAtWork($)) return 'here'

  return isElsewhere ? 'elsewhere' : 'none'
}

const keepEggPulse = async ($: EngineInterface, { id }: Identity) => {
  const pulse: EggPulse = { eggId: id, sessionId: await $.session.id(), at: await $.clock.now() }
  await $.store.set(EGG_PULSE_KEY, pulse)
}

const endEggWork = async ($: EngineInterface) => {
  await update($, eggWorkAtom, () => 'none')
  await $.store.delete(EGG_PULSE_KEY)
}

const followEggWork = async ($: EngineInterface, egg: Identity) => {
  const work = await findEggWork($, egg)
  const hasStopped = work === 'none' && (await read($, eggWorkAtom)) === 'here'
  if (!hasStopped) {
    await update($, eggWorkAtom, () => work)
    if (work === 'here') await keepEggPulse($, egg)
    return
  }

  const latest = await refreshEgg($)
  if (!latest.egg || latest.isReady) return

  await endEggWork($)
  $.ui.toast(`The egg stopped. To continue, run /${COMMAND}, select the egg and press Enter.`, { timeoutMs: HELP_TOAST_MS })
}

const invitePersonWhenReady = async ($: EngineInterface) => {
  const { egg, isReady } = await refreshEgg($)
  if (egg && !isReady) {
    await followEggWork($, egg)
    return
  }

  eggCheck?.cancel()
  if (!isReady) return

  wobbleReadyEgg($)
  $.ui.toast(`Your egg is ready! Click it, or run /${COMMAND}.`)
}

const wakeUp = async ($: EngineInterface) => {
  const wasHidden = (await $.store.get(HIDDEN_KEY)) === true
  await update($, hiddenAtom, () => wasHidden)
  await update($, visitAtom, () => null)
  const { egg, isReady } = await refreshEgg($)
  if (egg && !isReady) {
    await followEggWork($, egg)
    watchEgg($)
  }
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

const wakeUpOncePerSession = async ($: EngineInterface) => {
  const sessionId = await $.session.id()
  if (sessionId !== awakening.sessionId) awakening = { sessionId, isAwake: wakeUp($).then(() => true, () => false) }

  return awakening.isAwake
}

const wakeUpForCommand = async ($: EngineInterface) => {
  if (await wakeUpOncePerSession($)) return true

  awakening = ASLEEP

  return wakeUpOncePerSession($)
}

const wakeUpAfterDrawing = ($: EngineInterface) => {
  $.clock.after(0, () => {
    void wakeUpOncePerSession($)
  })
}

const layEgg = async ($: EngineInterface) => {
  await writeEgg($, rollIdentity(Math.random, await $.clock.now()))
  await update($, speechAtom, () => null)
  await refreshEgg($)
}

const askForHelp = ($: EngineInterface, problem: string) => {
  $.ui.toast(`The egg needs help: ${problem.trim().slice(0, EXCERPT)} Then run /${COMMAND} to try again.`, { timeoutMs: HELP_TOAST_MS })
}

const startHatcher = async ($: EngineInterface) => {
  const { deny } = await $.agent.spawn({ subagentType: HATCHER, description: 'An egg', prompt: 'Make the body of the pet in the egg.' })
  if (deny) askForHelp($, deny)

  return !deny
}

const warmEgg = async ($: EngineInterface, egg: Identity) => {
  const work = await findEggWork($, egg)
  if (work === 'none') {
    await keepEggPulse($, egg)
    if (await startHatcher($)) await update($, eggWorkAtom, () => 'here')
    else await endEggWork($)
  }
  watchEgg($)
}

const hatchAtOnce = async ($: EngineInterface, model: PackedModel) => {
  await writeEggModel($, model)
  await refreshEgg($)
  await openEgg($)
}

const startEgg = async ($: EngineInterface) => {
  if (!(await read($, eggAtom))) await layEgg($)
  const egg = await read($, eggAtom)
  const build = egg?.kind && BUILDERS[egg.kind]
  if (build) {
    await hatchAtOnce($, build(egg))
    return null
  }

  if (egg) void warmEgg($, egg)

  return `${egg ? eggNameOf(egg) : 'An egg...'} Something moves in it. Continue your work: the egg calls you when it is ready. This uses your plan limits.`
}

const checkHatcherResult = async ($: EngineInterface, answer: string) => {
  const { egg, isReady } = await refreshEgg($)
  await endEggWork($)
  if (egg && !isReady) askForHelp($, answer || 'the work stopped too early.')
}

const loadBuddies = async ($: EngineInterface) => {
  const buddies = await readAllBuddies($)
  for (const { identity, model } of buddies) models.set(identity.id, model)
  await update($, buddiesAtom, () => buddies.map(({ identity }) => identity))
  const isGiftOpened = (await $.store.get(GIFT_OPENED_KEY)) === true
  await update($, giftAtom, () => !isGiftOpened)
}

const modelOf = async ($: EngineInterface, buddyId: string) => {
  if (!models.has(buddyId)) await loadBuddies($)

  return savedModelOf($, buddyId)
}

const savedModelOf = async ($: EngineInterface, buddyId: string) => {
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
  stopPlaying()
  models.set(hatchling.identity.id, hatchling.model)
  const isPlaced = await openStage($, { scene: 'crack', buddyId: hatchling.identity.id })
  if (!isPlaced) await welcomeHatchling($)
}

const PLAY_NEWS = {
  catch: { growth: { catches: 1 }, deed: 'caught the ball' },
  eat: { growth: { apples: 1 }, deed: 'ate the apple' },
} as const

const tellPlayNews = async ($: EngineInterface, { kind, playerId }: PlayNews) => {
  const buddy = (await read($, buddiesAtom)).find(({ id }) => id === playerId)
  if (!buddy) return

  await growBond($, buddy, PLAY_NEWS[kind].growth)
  await tellForMoment($, `${buddy.name} ${PLAY_NEWS[kind].deed}: “${pickLine(kind, buddy)}”`)
}

const tellForMoment = async ($: EngineInterface, news: string) => {
  await tellOnStage($, news)
  $.clock.after(SPEECH_MS, () => {
    void update($, stageAtom, (stage): Stage | null => (stage?.news === news ? { ...stage, news: undefined } : stage))
  })
}

const playNextFrame = async ($: EngineInterface) => {
  if (!playground || isDrawing) return

  isDrawing = true
  await drawFrameAfterRest($, playground).finally(() => {
    isDrawing = false
  })
}

const isParkPictured = async ($: EngineInterface, park: Playground) => canPicture(park) && (await read($, picturesAtom)) === true

const pictureOfPlayground = async ($: EngineInterface, park: Playground) => {
  const { value: cell } = await $.state.get({ plugin: 'engine', key: 'cellPixels' })

  return picturePlayground(park, cell)
}

const showPark = async ($: EngineInterface, park: Playground) => {
  if (!(await isParkPictured($, park))) {
    await $.ui.blit({ requestId: PANE, key: PARK, cells: paintPlayground(park), ...park.area })
    return
  }

  const { deny } = await $.ui.blit({ requestId: PANE, key: PARK_PICTURE, source: await pictureOfPlayground($, park), ...park.area })
  if (deny?.includes(TEXT_IN_PLACE_OF_PICTURE)) await update($, picturesAtom, () => false)
}

const drawFrameAfterRest = async ($: EngineInterface, park: Playground) => {
  const startedAt = await $.clock.now()
  if (startedAt < nextFrameAt) return

  const ticks = ticksIn(startedAt - lastPlayedAt)
  lastPlayedAt = startedAt
  for (let tick = 0; tick < ticks; tick += 1) {
    for (const news of playOnce(park, viewer.isMotionReduced)) void tellPlayNews($, news)
  }
  undrawnTicks += ticks
  if (undrawnTicks < (viewer.isAway ? TICKS_PER_DRAWING_AWAY : 1)) return

  undrawnTicks = 0
  await showPark($, park)
  const finishedAt = await $.clock.now()
  const pictureMs = finishedAt - startedAt
  nextFrameAt = finishedAt + pictureMs * REST_PER_WORK
  usualPictureMs += (pictureMs - usualPictureMs) * NEWEST_PICTURE_SHARE
  if (usualPictureMs > SLOW_PICTURE_MS && !(await read($, slowAtom))) await update($, slowAtom, () => true)
}

const startPlaying = ($: EngineInterface) => {
  viewer = EVERYBODY_HERE
  isDrawing = false
  nextFrameAt = 0
  lastPlayedAt = 0
  playTimer?.cancel()
  playTimer = $.clock.every(FRAME_MS, () => {
    void playNextFrame($)
  })
}

const stopPlaying = () => {
  playTimer?.cancel()
  playground = null
}

const followDeletedBuddy = async ($: EngineInterface) => {
  const besidePrompt = await readCurrentBuddy($)
  await (besidePrompt ? showBesidePrompt($, besidePrompt) : update($, identityAtom, () => null))

  return besidePrompt?.identity.id ?? EGG_ID
}

const openPlayground = async ($: EngineInterface, identity: Identity) => {
  await loadBuddies($)
  const id = (await isOnPlayground($, identity.id)) ? identity.id : await followDeletedBuddy($)
  startPlaying($)

  return openStage($, { scene: 'playground', buddyId: id })
}

const withFreeName = async ($: EngineInterface, { identity, model }: Buddy): Promise<Buddy> => {
  const takenNames = (await readAllBuddies($)).map(buddy => buddy.identity.name)

  return { identity: { ...identity, name: pickFreeName(identity.name, takenNames, Math.random, identity.kind) }, model }
}

const settleIn = async ($: EngineInterface, newcomer: Buddy) => {
  await keepHidden($, false)
  await loadBuddies($)
  await showBesidePrompt($, newcomer)
  await growBond($, newcomer.identity, {})
}

const reveal = async ($: EngineInterface, identity: Identity) => {
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, scene: 'reveal' })
  await speak($, identity, 'hatch')
}

const welcomeHatchling = async ($: EngineInterface) => {
  const egg = await readReadyEgg($)
  if (!egg) return

  const hatchling = await withFreeName($, egg)
  await seatHatchling($, hatchling)
  await settleIn($, hatchling)
  await refreshEgg($)
  await reveal($, hatchling.identity)
}

const claimGift = async ($: EngineInterface) => {
  let isClaimed = false
  await update($, giftAtom, isGiftHere => {
    isClaimed = isGiftHere
    return false
  })

  return isClaimed && (await $.store.get(GIFT_OPENED_KEY)) !== true
}

const openGift = async ($: EngineInterface) => {
  if (!(await claimGift($))) return

  const identity = rollIdentity(Math.random, await $.clock.now(), 'gift')
  const car = await withFreeName($, { identity, model: buildCar(identity) })
  await seatBuddy($, car)
  await $.store.set(GIFT_OPENED_KEY, true)
  await settleIn($, car)
  await update($, speechAtom, () => null)
  stopPlaying()
  await openStage($, { scene: 'crack', buddyId: car.identity.id })
}

const revealNewcomer = async ($: EngineInterface) => {
  const stage = await read($, stageAtom)
  const giftedCar = (await read($, buddiesAtom)).find(({ id }) => id === stage?.buddyId)
  await (giftedCar ? reveal($, giftedCar) : welcomeHatchling($))
}

const showPlaygroundAfterReveal = async ($: EngineInterface) => {
  startPlaying($)
  await update($, stageAtom, (stage): Stage | null => (stage?.scene === 'reveal' ? { ...stage, scene: 'playground' } : stage))
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const isOnPlayground = async ($: EngineInterface, buddyId: string) => (await read($, buddiesAtom)).some(({ id }) => id === buddyId)

const lookAt = async ($: EngineInterface, buddyId: string) => {
  if (buddyId !== EGG_ID && buddyId !== GIFT_ID && !(await isOnPlayground($, buddyId))) return

  await update($, stageAtom, () => ({ scene: 'playground', buddyId }))
  await update($, speechAtom, () => null)
  await act($, 'wave')
  const identity = (await read($, buddiesAtom)).find(({ id }) => id === buddyId)
  if (identity) await say($, pickLine('meet', identity))
}

const selectableIds = (buddies: readonly Identity[], isGiftHere: boolean) => [...(isGiftHere ? [GIFT_ID] : []), ...buddies.map(({ id }) => id), EGG_ID]

const lookAtNeighbor = async ($: EngineInterface, step: number) => {
  const stage = await read($, stageAtom)
  const ids = selectableIds(await read($, buddiesAtom), await read($, giftAtom))
  const at = ids.indexOf(stage?.buddyId ?? EGG_ID)
  if (stage?.scene === 'playground') await lookAt($, ids[(at + step + ids.length) % ids.length]!)
}

const chooseEgg = async ($: EngineInterface) => {
  if ((await refreshEgg($)).isReady) {
    await openEgg($)
    return
  }

  const news = await startEgg($)
  if (news === null) return

  await $.ui.close({ id: PANE })
  $.ui.toast(news, { timeoutMs: HELP_TOAST_MS })
}

const chooseSelected = async ($: EngineInterface) => {
  const stage = await read($, stageAtom)
  if (stage?.scene !== 'playground' || stage.isVoidAsked) return

  if (stage.buddyId === GIFT_ID) await openGift($)
  else await ((await isOnPlayground($, stage.buddyId)) ? chooseBuddy($) : chooseEgg($))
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
  await keepHidden($, false)
  await $.ui.close({ id: PANE })
  await act($, 'joy')
  await speak($, identity, 'hello')
}

const selectedBuddy = async ($: EngineInterface) => {
  const stage = await read($, stageAtom)

  return stage?.scene === 'playground' ? (await read($, buddiesAtom)).find(({ id }) => id === stage.buddyId) : undefined
}

const tellOnStage = async ($: EngineInterface, news: string) => {
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, news })
}

const askAboutVoid = async ($: EngineInterface, isVoidAsked: boolean) => {
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, isVoidAsked, isNaming: false })
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const sendSelectedToVoid = async ($: EngineInterface) => {
  const identity = await selectedBuddy($)
  if (!identity || !(await read($, stageAtom))?.isVoidAsked) return

  await update($, stageAtom, (): Stage => ({ scene: 'playground', buddyId: identity.id }))
  await update($, visitAtom, () => null)
  await update($, speechAtom, () => null)
  const isGone = await banishBuddy($, identity.id).then(() => true, () => false)
  if (isGone) await sayGoodbye($, identity)
  else await tellOnStage($, `The void did not take ${identity.name}: its files could not be deleted.`)
  await loadBuddies($)
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const sayGoodbye = async ($: EngineInterface, identity: Identity) => {
  const { id, name } = identity
  const words = pickLine('goodbye', identity) ?? 'Goodbye!'
  if (playground) startGoodbye(playground, id, words)
  await forgetBuddy($, id)
  models.delete(id)
  const nextId = await followDeletedBuddy($)
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, buddyId: nextId, news: `Goodbye, ${name}.` })
}

const changeSize = async ($: EngineInterface) => {
  const identity = await selectedBuddy($)
  if (!identity) return

  await keepChange($, { ...identity, size: SIZES[(SIZES.indexOf(sizeOf(identity)) + 1) % SIZES.length]! })
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const carLookOf = ({ kind, species, paint }: Identity): CarLook | null => (kind === 'car' ? { species, ...(paint && { paint }) } : null)
const itemAfter = <T,>(items: readonly T[], at: number) => items[(at + 1) % items.length]!

const changeCar = async ($: EngineInterface, changeOf: (car: Identity) => Partial<Identity>) => {
  const car = await selectedBuddy($)
  if (car?.kind !== 'car') return

  const identity = { ...car, ...changeOf(car) }
  const model = buildCar(identity)
  models.set(identity.id, model)
  await keepChange($, identity)
  await saveBuddy($, { identity, model })
  await tellForMoment($, `${identity.name} has a new look: ${identity.paint} ${identity.species}.`)
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const changePaint = ($: EngineInterface) => changeCar($, ({ paint }) => ({ paint: itemAfter(PAINT_NAMES, PAINT_NAMES.findIndex(name => name === paint)) }))

const changeStyle = ($: EngineInterface) =>
  changeCar($, car => {
    const [species, look] = itemAfter(CARS, CARS.findIndex(([style]) => style === car.species))

    return { species, look }
  })

const keepChange = async ($: EngineInterface, changed: Identity) => {
  await update($, buddiesAtom, buddies => buddies.map(buddy => (buddy.id === changed.id ? changed : buddy)))
  await update($, identityAtom, current => (current?.id === changed.id ? changed : current))
  await saveIdentity($, changed)
}

const keepHidden = async ($: EngineInterface, isHidden: boolean) => {
  await $.store.set(HIDDEN_KEY, isHidden)
  await update($, hiddenAtom, () => isHidden)
}

const hideBuddy = async ($: EngineInterface, { name }: Identity) => {
  await keepHidden($, true)
  await update($, visitAtom, () => null)
  await update($, speechAtom, () => null)

  return `${name} hides. To see ${name} again, write "${name} come back" or run /${COMMAND} show.`
}

const bringBack = async ($: EngineInterface, identity: Identity) => {
  await keepHidden($, false)
  await act($, 'joy')
  await speak($, identity, 'hello')

  return `${identity.name} is back.`
}

const sizeAfter = (wish: Exclude<Wish, 'hide' | 'show'>, size: BuddySize): BuddySize => {
  if (wish !== 'grow' && wish !== 'shrink') return wish

  return SIZES[SIZES.indexOf(size) + (wish === 'grow' ? 1 : -1)] ?? size
}

const resize = async ($: EngineInterface, identity: Identity, size: BuddySize) => {
  if (size === sizeOf(identity)) return `${identity.name} is already ${size}.`

  await keepChange($, { ...identity, size })

  return `${identity.name} is now ${size}.`
}

const grantWish = async ($: EngineInterface, buddy: Identity, wish: Wish) => {
  if (wish !== 'hide' && wish !== 'show') return resize($, buddy, sizeAfter(wish, sizeOf(buddy)))

  const isBesidePrompt = (await read($, identityAtom))?.id === buddy.id
  if (wish === 'hide') return isBesidePrompt ? hideBuddy($, buddy) : `${buddy.name} is not beside the prompt.`

  return isBesidePrompt && (await read($, hiddenAtom)) ? bringBack($, buddy) : null
}

const findCalled = async ($: EngineInterface, text: string) => {
  const known = [await read($, identityAtom), ...(await read($, buddiesAtom))]

  return known.find(buddy => buddy && isMentioned(buddy.name, text)) ?? null
}

const answerCommandWish = async ($: EngineInterface, text: string) => {
  const buddy = (await findCalled($, text)) ?? (await read($, identityAtom))
  const wish = wishIn(text, buddy?.name ?? COMMAND)
  if (!wish) return null
  if (!buddy) return `You have no buddy yet. Run /${COMMAND} to get an egg.`

  return (await grantWish($, buddy, wish)) ?? `${buddy.name} is already here.`
}

const answerPromptWish = async ($: EngineInterface, buddy: Identity, prompt: string) => {
  const wish = wishIn(prompt, buddy.name)

  return wish && grantWish($, buddy, wish)
}

const askForName = async ($: EngineInterface) => {
  if (!(await selectedBuddy($))) return

  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, isNaming: true, news: 'Write a new name · Enter: save · Enter with no change: keep the name' })
  await $.ui.focus({ requestId: PANE, key: NAME_FIELD })
}

const renameSelected = async ($: EngineInterface, text: string) => {
  const identity = await selectedBuddy($)
  if (!identity) return

  const name = cleanName(text)
  const otherNames = (await readAllBuddies($)).filter(buddy => buddy.identity.id !== identity.id).map(buddy => buddy.identity.name)
  if (!name) {
    await tellOnStage($, 'A name needs 2 letters or more.')
    return
  }
  if (isNameTaken(name, otherNames)) {
    await tellOnStage($, `You have a buddy with the name ${name}. Write a different name.`)
    return
  }

  if (name !== identity.name) await keepChange($, { ...identity, name })
  await update($, stageAtom, (stage): Stage | null => stage && { ...stage, isNaming: false, news: undefined })
  if (name !== identity.name) await tellForMoment($, `${identity.name} is now ${name}.`)
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const exportSelected = async ($: EngineInterface) => {
  const identity = await selectedBuddy($)
  const model = identity && (await modelOf($, identity.id))
  if (!identity || !model) return

  const file = await exportBuddy($, { identity, model }).catch(() => null)
  await tellOnStage($, file ? `Saved ${file}.glb (3D apps) and .stl (3D print)` : 'The export did not work: the Downloads folder refused the files.')
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const petBuddy = async ($: EngineInterface, buddyId: string, touch: 'pet' | 'tickle') => {
  const known = [await read($, identityAtom), ...(await read($, buddiesAtom))]
  const identity = known.find(candidate => candidate?.id === buddyId)
  if (!identity) return

  await growBond($, identity, { pets: 1 })
  await speak($, identity, touch)
}

const throwFromButton = async ($: EngineInterface) => {
  if (playground) throwToSelected(playground)
  await $.ui.focus({ requestId: PANE, key: PAD })
}

const answerKey = async ($: EngineInterface, key: string) => {
  const isVoidAsked = (await read($, stageAtom))?.isVoidAsked === true

  if (key === 'left') await lookAtNeighbor($, -1)
  if (key === 'right') await lookAtNeighbor($, 1)
  if (key === 'return') await chooseSelected($)
  if (key === 'y' && isVoidAsked) await sendSelectedToVoid($)
  if (key === 'n' && isVoidAsked) await askAboutVoid($, false)
  if (key === 's' && !isVoidAsked) await changeSize($)
  if (key === 'c' && !isVoidAsked) await changePaint($)
  if (key === 't' && !isVoidAsked) await changeStyle($)
  if (key === 'r' && !isVoidAsked) await askForName($)
  if (key === 'e' && !isVoidAsked) await exportSelected($)
  if (key === 'b' && !isVoidAsked && playground) throwToSelected(playground)
  if (key === 'v' && !isVoidAsked && (await selectedBuddy($))) await askAboutVoid($, true)
}

const answerClick = async ($: EngineInterface, column: number, row: number) => {
  const click = playground && clickPlayground(playground, column, row)
  if (!click) return

  if (click.kind === 'select') await lookAt($, click.id)
  else if (click.kind === 'choose') await chooseSelected($)
  else await petBuddy($, click.id, click.kind)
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

const noticeNeighborAfterDrawing = ($: EngineInterface, hasNeighbor: boolean) => {
  $.clock.after(0, () => {
    void update($, neighborAtom, () => hasNeighbor)
  })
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

const sizeOf = ({ size }: Identity): BuddySize => size ?? 'large'

const pickSize = (wantedRows: number, availableRows: number, availableColumns: number): Size | null => {
  const rows = Math.floor(Math.min(wantedRows, availableRows, availableColumns / COLUMNS_PER_ROW))

  return rows < Math.min(SMALLEST_ROWS, wantedRows) ? null : { rows, columns: Math.round(rows * COLUMNS_PER_ROW) }
}

const eggLabelOf = (egg: Identity | null, isReady: boolean) => {
  if (isReady) return 'Open me!'

  return egg ? eggNameOf(egg) : '+ New egg'
}

const eggNameOf = ({ element }: Identity) => (element ? `${element[0]!.toUpperCase()}${element.slice(1)} egg...` : 'An egg...')

const introduce = ({ name, species }: Identity) =>
  `${name} is the user's ${species}, a pet from the better-buddy plugin that sits beside the message box. ${name} answers in its own speech bubble. You are not ${name}, and ${name} answers the user without you. Never speak as ${name} or in its place. If the message is only for ${name}, write one short line as Claude, such as a remark that ${name} heard it.`

type PetLook = Omit<PetProps, 'petKey' | 'canvas'>
type PetSurface = 'terminal' | 'desktop'
type PetElements = Pick<Elements['terminal'], 'Box' | 'Client' | 'Image'>

const pictureKeyOf = (petKey: string) => `${petKey}-picture`
const pictureNameOf = ({ petKey, buddyId, isEgg, element, car, size }: PetProps) => [petKey, buddyId, isEgg, element, car?.paint, car?.species, size.columns, size.rows].join(' ')

const paintPet = async ($: EngineInterface, { life, situation, props }: Omit<PictureFrame, 'petKey'>) => {
  const isBuiltByCode = props.isEgg || props.car !== null
  const parts = bodyPartsOf(isBuiltByCode ? props : { ...props, model: await savedModelOf($, props.buddyId) })
  if (!parts) return BLANK_PICTURE

  const { value: cell } = await $.state.get({ plugin: 'engine', key: 'cellPixels' })
  const picture = paintPicture(sceneOf(life, situation, props, parts), props.size, cell)
  pictures.set(pictureNameOf(props), picture)

  return picture
}

const showPictureFrame = async ($: EngineInterface, requestId: string, frame: PictureFrame) => {
  if (petsInPainting.has(frame.petKey)) return

  petsInPainting.add(frame.petKey)
  const source = await paintPet($, frame).finally(() => petsInPainting.delete(frame.petKey))
  const { deny } = await $.ui.blit({ requestId, key: pictureKeyOf(frame.petKey), source, ...frame.props.size })
  if (deny?.includes(TEXT_IN_PLACE_OF_PICTURE)) await update($, picturesAtom, () => false)
}

const stopProbe = () => {
  pictureProbe?.cancel()
  pictureProbe = undefined
}

const probePictures = ($: EngineInterface, requestId: string) => {
  if (pictureProbe) return

  let probes = 0
  pictureProbe = $.clock.every(PROBE_GAP_MS, async () => {
    probes += 1
    const { deny } = await $.ui.blit({ requestId, key: PICTURE_PROBE, source: BLANK_PICTURE })
    const isDecided = deny === undefined || probes >= MOST_PROBES
    if (!isDecided || !pictureProbe) return

    stopProbe()
    await update($, picturesAtom, () => deny === undefined)
  })
}

const canvasOn = async ($: EngineInterface, surface: PetSurface): Promise<Canvas> => {
  if (surface !== 'terminal') return 'tiles'

  return (await read($, picturesAtom)) ? 'picture' : 'cells'
}

type PetMessage = PadMessage & {
  picture?: PictureFrame
  propsWithoutModel?: PetProps
  touch?: 'pet' | 'tickle'
  buddyId?: string
  isRevealed?: boolean
  isSceneOver?: boolean
}

const sizeWithin = (rows: number, columns: number): Size => {
  const fitting = Math.max(SMALLEST_ROWS, Math.floor(Math.min(LARGEST_STAGE_ROWS, rows, columns / COLUMNS_PER_ROW)))

  return { rows: fitting, columns: Math.round(fitting * COLUMNS_PER_ROW) }
}

const GIFT_TEXT = {
  title: 'A gift box',
  lines: ['It is for you!', '', 'Something in it goes "beep".', '', 'You can open it one time only.', 'It uses no plan limits.'],
  hint: 'Enter: open the gift',
}

const describeEgg = (egg: Identity | null, isReady: boolean, work: EggWork) => {
  if (isReady) return { title: 'Your egg is ready!', lines: ['Something wants to come out.'], hint: 'Enter: open the egg' }
  if (egg && work === 'none') return { title: eggNameOf(egg), lines: ['It does not grow now.', 'You can continue the work on it.', 'This uses your plan limits.'], hint: 'Enter: continue' }
  if (egg && work === 'elsewhere') return { title: eggNameOf(egg), lines: ['It grows in a different session.', 'It calls you when it is ready.'], hint: 'Enter: back to work' }
  if (egg) return { title: eggNameOf(egg), lines: ['It grows in the background.', 'It calls you when it is ready.'], hint: 'Enter: back to work' }

  return {
    title: 'A new egg',
    lines: ['Who is in it?', '', 'A new creature with its own element,', 'body and character.', '', 'It grows in the background and uses', 'your plan limits. Your other buddies', 'stay with you.'],
    hint: 'Enter: get this egg',
  }
}

const readyEggAt = ({ element, stats, rarity }: Identity, tick: number) => {
  const parts = eggPartsOf(element ?? null)
  const frame = tick % (EGG_WOBBLE_FRAMES * 2)
  const life = frame < EGG_WOBBLE_FRAMES ? { ...startAct(newborn(), 'wobble'), actTick: frame * 2 } : newborn()
  const place = placeParts(life, { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats })(parts)

  return { parts, place, sparks: sparksAround(shineOf(rarity), tick * 3) }
}

const STILL: Pick<PetProps, 'kind' | 'car' | 'rarity' | 'cue' | 'isWorking' | 'isTyping' | 'isTalking' | 'isEggReady' | 'isCracking' | 'isPaused' | 'isSlow' | 'friendSide'> = {
  kind: 'creature', car: null, rarity: null, cue: null, isWorking: false, isTyping: false, isTalking: false, isEggReady: false, isCracking: false, isPaused: false, isSlow: false, friendSide: null,
}

const drawPet = async ($: EngineInterface, surface: PetSurface, { Box, Client, Image }: PetElements, petKey: string, look: PetLook) => {
  const { columns, rows } = look.size
  const props: PetProps = { ...look, petKey, canvas: await canvasOn($, surface) }
  const pet = <Client key={petKey} module="./pet.tsx" props={props} width={columns} height={rows} />
  if (props.canvas === 'tiles') return <Box mono>{pet}</Box>
  if (props.canvas === 'cells') return pet

  const life = look.isCracking ? startAct(newborn(), 'crack') : newborn()
  const situation = { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats: look.stats, kind: look.kind }
  const source = pictures.get(pictureNameOf(props)) ?? (await paintPet($, { life, situation, props }))

  return (
    <Box width={columns} height={rows}>
      <Image key={pictureKeyOf(petKey)} source={source} columns={columns} rows={rows} alt=" " />
      <Box position="absolute" top={0} left={0}>
        {pet}
      </Box>
    </Box>
  )
}

export const register: Register = (on, options) => {
  hasVoice = options['voice'] !== false

  on('session.start', async ($, e, next) => {
    stopProbe()
    await update($, picturesAtom, () => null)
    await $.command.register({
      name: COMMAND,
      description: 'See your 3D buddies, select one, or get a new egg',
      argumentHint: '[hide | show | bigger | smaller | tiny | small | medium | large]',
    })
    void wakeUpOncePerSession($)

    return next(e)
  })

  on('classic.SessionStart', ($, e, next) => {
    void wakeUpOncePerSession($)

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const isAwake = await wakeUpForCommand($)
    if (!isAwake && !(await read($, identityAtom))) return { text: DAMAGED_BUDDY }

    const wishAnswer = await answerCommandWish($, e.args)
    if (wishAnswer) return { text: wishAnswer }

    const { egg, isReady } = await refreshEgg($)
    const identity = await read($, identityAtom)

    if (egg && isReady) {
      await openEgg($)
      return {}
    }
    if (identity) return (await openPlayground($, identity)) ? {} : { text: drawCard(identity, await readBond($, identity)) }

    const news = await startEgg($)

    return news === null ? {} : { text: news }
  })

  on('prompt.edit', ($, e, next) => {
    void noticeTyping($)

    return next(e)
  })

  on('prompt.change', { origin: { kind: 'engine' } }, ($, e, next) => {
    const isGrantedPromptBack = grantedPrompt !== null && e.text.trim() === grantedPrompt
    if (isGrantedPromptBack) {
      grantedPrompt = null
      void $.prompt.fill({ text: '' })
    }

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command || e.isMeta) return next(e)

    const identity = await read($, identityAtom)
    const called = await findCalled($, e.text)
    const wishAnswer = called && (await answerPromptWish($, called, e.text))
    if (wishAnswer) {
      grantedPrompt = e.text.trim()
      return { drop: wishAnswer }
    }

    lastPrompt = e.text
    if (!identity || !called || (await read($, hiddenAtom))) return next(e)

    if (called.id === identity.id) void answerMention($, e.text)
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
    const { picture, propsWithoutModel, touch, buddyId, isRevealed, isSceneOver, key, clickAt, viewer: seenViewer } = e.data as PetMessage

    if (picture) {
      await showPictureFrame($, e.requestId, picture)
      return next(e)
    }
    if (propsWithoutModel) return { props: { ...propsWithoutModel, model: await modelOf($, propsWithoutModel.buddyId) } }
    if (isRevealed) await revealNewcomer($)
    if (isSceneOver) await showPlaygroundAfterReveal($)
    if (touch && buddyId) await petBuddy($, buddyId, touch)
    if (seenViewer) viewer = seenViewer
    if (key) await answerKey($, key)
    if (clickAt) await answerClick($, clickAt.x, clickAt.y)

    return next(e)
  })

  on('ui.render', { component: 'BesidePromptList' }, async ($, e, next) => {
    const neighbors = e.props.plugins.filter(name => name !== COMMAND)
    const isHere = neighbors.length < e.props.plugins.length
    if ((await read($, neighborAtom)) !== neighbors.length > 0) noticeNeighborAfterDrawing($, neighbors.length > 0)

    return next({ ...e, props: { ...e.props, plugins: isHere ? [...neighbors, COMMAND] : neighbors } })
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    wakeUpAfterDrawing($)
    const isReadyEggInPlace = await read($, eggReadyAtom)
    if (isReadyEggInPlace || (await read($, hiddenAtom))) return next(e)

    const buddy = await read($, identityAtom)
    const isEggAlone = buddy === null
    const waitingEgg = isEggAlone || (await isEggInFront($)) ? await read($, eggAtom) : null
    const identity = waitingEgg ?? buddy
    if ((e.surface !== 'terminal' && e.surface !== 'desktop') || !identity) return next(e)

    const hasNeighbor = await read($, neighborAtom)
    const wantedRows = hasNeighbor ? Math.min(ROWS_WITH_NEIGHBOR, SIZE_ROWS[sizeOf(identity)]) : SIZE_ROWS[sizeOf(identity)]
    const size = pickSize(wantedRows, e.props.floatRows + ROWS_BESIDE_PROMPT, Math.min(e.props.floatColumns, e.props.maxColumns))
    if (!size) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const Probe = e.surface === 'terminal' && (await read($, picturesAtom)) === null ? $.ui.resolve(e).Image : null
    if (Probe) probePictures($, e.requestId)
    const invited = waitingEgg || hasNeighbor ? null : await read($, visitAtom)
    const guestRows = invited ? Math.min(GUEST_ROWS, SIZE_ROWS[sizeOf(invited.guest)]) : GUEST_ROWS
    const guestSize: Size = { rows: guestRows, columns: Math.round(guestRows * COLUMNS_PER_ROW) }
    const hasRoom = size.columns + GUEST_GAP + guestSize.columns <= e.props.maxColumns
    const visit = hasRoom ? invited : null
    const speech = waitingEgg ? null : (visit?.line?.text ?? (await read($, speechAtom)))
    const color = RARITY_COLORS[identity.rarity]
    const speaker = visit?.line?.speaker === 'guest' ? visit.guest : identity
    const width = size.columns + (visit ? GUEST_GAP + guestSize.columns : 0)
    const bubbleOverlap = (await canvasOn($, e.surface)) === 'picture' ? 0 : BUBBLE_OVERLAP
    const props: PetLook = {
      ...STILL,
      buddyId: identity.id,
      isEgg: waitingEgg !== null,
      element: identity.element ?? null,
      kind: identity.kind ?? 'creature',
      car: carLookOf(identity),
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
        {Probe && <Probe key={PICTURE_PROBE} source={BLANK_PICTURE} columns={1} rows={1} alt=" " />}
        <Box position="absolute" bottom={0} right={0} flexDirection="column" alignItems="center">
          {await drawPet($, e.surface, $.ui.resolve(e), 'pet', props)}
          <Text color={color} bold>
            {waitingEgg ? eggNameOf(identity) : identity.name}
          </Text>
        </Box>
        {visit && (
          <Box position="absolute" bottom={0} right={size.columns + GUEST_GAP} flexDirection="column" alignItems="center">
            {await drawPet($, e.surface, $.ui.resolve(e), `guest-${visit.guest.id}`, {
              ...STILL,
              buddyId: visit.guest.id,
              isEgg: false,
              element: visit.guest.element ?? null,
              kind: visit.guest.kind ?? 'creature',
              car: carLookOf(visit.guest),
              cue: { id: 1, act: 'wave' },
              isTalking: speaker === visit.guest,
              friendSide: 'right',
              tap: 'pet',
              stats: visit.guest.stats,
              size: guestSize,
            })}
            <Text color={RARITY_COLORS[visit.guest.rarity]} bold>
              {visit.guest.name}
            </Text>
          </Box>
        )}
        {speech !== null && (
          <Box
            position="absolute"
            bottom={visit ? GUEST_ROWS + 1 : BUBBLE_BOTTOM}
            right={size.columns - bubbleOverlap}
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
    const { parts, place, sparks } = readyEggAt(egg, await read($, eggTickAtom))
    const eggSize = sizeWithin(READY_EGG_ROWS, Infinity)
    const isDesktop = e.surface === 'desktop'
    const lines = hasRoom && !isDesktop ? renderParts(parts, place, sparks, eggSize) : []
    const tiles = hasRoom && isDesktop ? tileParts(parts, place, eggSize) : []

    return (
      <Box width={e.props.bodyColumns} justifyContent="flex-end">
        {hasRoom && isDesktop ? (
          <Box flexDirection="column" alignItems="center">
            <Box mono width={eggSize.columns} height={eggSize.rows}>
              {tiles.map(({ left, top, width, height, color }) => (
                <Box position="absolute" left={left} top={top} width={width} height={height} backgroundColor={color} />
              ))}
            </Box>
            <Button key="open-egg" label={OPEN_EGG} variant="primary" onPress={() => openEgg($)} />
          </Box>
        ) : hasRoom ? (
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
    if (e.id === PANE) {
      stopPlaying()
      await update($, stageAtom, () => null)
    }

    return closed
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    if (e.surface !== 'terminal' && e.surface !== 'desktop') return next(e)

    const { Box, Button, Client, Image, Input, Text } = $.ui.resolve(e)
    const Raster = e.surface === 'terminal' ? $.ui.resolve(e).Raster : null
    const stage = await read($, stageAtom)
    if (!stage) return <Text dimColor>{`Run /${COMMAND} to see your buddies.`}</Text>

    const buddies = await read($, buddiesAtom)
    const egg = await read($, eggAtom)
    const isEggReady = egg !== null && (await read($, eggReadyAtom))
    const identity = [egg, ...buddies].find(candidate => candidate?.id === stage.buddyId) ?? null
    const speech = await read($, speechAtom)
    const isGiftHere = await read($, giftAtom)
    const isGift = stage.buddyId === GIFT_ID
    const eggText = isGift ? GIFT_TEXT : describeEgg(egg, isEggReady, await read($, eggWorkAtom))
    const title = identity ? titleOf(identity) : eggText.title
    const color = identity ? RARITY_COLORS[identity.rarity] : EGG_COLOR
    const { bodyColumns: columns, scroll } = e.props
    const rows = scroll.bodyRows

    const hasCard = columns >= FEWEST_COLUMNS_WITH_CARD
    const area: Size = {
      columns: Math.min(LARGEST_PLAYGROUND.columns, columns - (hasCard ? CARD_COLUMNS : 0)),
      rows: Math.max(1, Math.min(LARGEST_PLAYGROUND.rows, rows - ACTION_LINES - (hasCard ? 0 : BRIEF_LINES))),
    }
    const isPlayground = stage.scene === 'playground'
    const isCar = identity?.kind === 'car'
    const hasRoomForAllButtons = hasCard || !isCar
    const size = isPlayground ? sizeWithin(area.rows - 2, area.columns) : sizeWithin(rows - HINT_LINES, columns)
    const props: PetLook = {
      ...STILL,
      buddyId: stage.buddyId,
      isEgg: !identity,
      isEggReady: isGift || isEggReady,
      element: (isGift ? null : (identity ?? egg)?.element) ?? null,
      kind: isGift ? 'car' : (identity?.kind ?? 'creature'),
      car: identity && carLookOf(identity),
      rarity: identity?.rarity ?? null,
      cue: isPlayground ? await read($, cueAtom) : null,
      isTalking: speech !== null,
      isCracking: stage.scene === 'crack',
      tap: identity ? 'pet' : 'none',
      stats: identity?.stats ?? EGG_STATS,
      size,
    }

    if (!isPlayground) {
      return (
        <Box flexDirection="column" width={columns} height={rows} alignItems="center" justifyContent="center">
          {await drawPet($, e.surface, $.ui.resolve(e), 'stage', props)}
          <Client key={PAD} module="./pad.tsx" props={{ columns, rows: 1 }} width={columns} height={1} autoFocus />
          {stage.scene === 'reveal' && (
            <Text color={color} bold>
              {`✦ ${title} ✦`}
            </Text>
          )}
        </Box>
      )
    }

    const current = await read($, identityAtom)
    const bestFriend = identity && (await findBestFriend($, identity, buddies))
    const friendLine = bestFriend ? [`Best friend: ${bestFriend.name} · ${bestFriend.visits} visits`] : []
    const bond = identity && (await readBond($, identity))
    const card = identity && bond ? [...describeCard(identity, bond), ...friendLine] : eggText.lines
    const brief = identity && bond ? describeBriefly(identity, bond).join('\n') : eggText.lines.join(' ')
    const buddyHint = identity && identity.id !== current?.id ? `Enter: take ${identity.name} with you` : 'Enter: back to work'
    const park: Playground = {
      area,
      guests: buddies.flatMap(buddy => {
        const model = models.get(buddy.id)
        const label = buddy.id === current?.id ? `♥ ${buddy.name}` : buddy.name

        return model ? [{ id: buddy.id, stats: buddy.stats, model, label, color: RARITY_COLORS[buddy.rarity], kind: buddy.kind ?? 'creature', element: buddy.element ?? null, rarity: buddy.rarity, size: sizeOf(buddy) }] : []
      }),
      egg: { id: EGG_ID, label: eggLabelOf(egg, isEggReady), color: EGG_COLOR, element: egg?.element ?? null, rarity: isEggReady ? egg.rarity : 'common', isReady: isEggReady },
      giftId: isGiftHere ? GIFT_ID : null,
      selectedId: stage.buddyId,
      isTalking: speech !== null,
      cue: await read($, cueAtom),
    }
    playground = Raster ? park : null
    const parkPicture = Raster && (await isParkPictured($, park)) ? await pictureOfPlayground($, park) : null
    const isSlow = await read($, slowAtom)
    const portraitSize = Raster && pickSize(PORTRAIT_ROWS, area.rows - LONGEST_CARD_ROWS, CARD_COLUMNS - CARD_PADDING)

    return (
      <Box flexDirection="column" width={columns} height={rows}>
        <Box flexDirection="row">
          {Raster ? (
            <Box width={area.columns} height={area.rows}>
              {parkPicture ? (
                <Image key={PARK_PICTURE} source={parkPicture} columns={area.columns} rows={area.rows} alt=" " />
              ) : (
                <Raster key={PARK} columns={area.columns} rows={area.rows} cells={paintPlayground(park)} />
              )}
              <Box position="absolute" top={0} left={0}>
                <Client key={PAD} module="./pad.tsx" props={area} width={area.columns} height={area.rows} autoFocus />
              </Box>
            </Box>
          ) : (
            <Box flexDirection="column" width={area.columns} height={area.rows} alignItems="center">
              {await drawPet($, e.surface, $.ui.resolve(e), 'stage', props)}
              <Box flexDirection="row" gap={2}>
                {selectableIds(buddies, isGiftHere).map(id => (
                  <Button key={`select-${id}`} label={id === GIFT_ID ? GIFT_TEXT.title : (buddies.find(buddy => buddy.id === id)?.name ?? eggLabelOf(egg, isEggReady))} onPress={() => lookAt($, id)} />
                ))}
              </Box>
              <Client key={PAD} module="./pad.tsx" props={{ columns: area.columns, rows: 1 }} width={area.columns} height={1} autoFocus />
            </Box>
          )}
          {hasCard && (
            <Box flexDirection="column" width={CARD_COLUMNS} paddingLeft={CARD_PADDING}>
              {portraitSize && (
                <Box justifyContent="center" flexShrink={0}>
                  {await drawPet($, e.surface, $.ui.resolve(e), `portrait-${stage.buddyId}`, { ...props, size: portraitSize, isSlow })}
                </Box>
              )}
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
        {!hasCard && (
          <Box flexDirection="column" height={BRIEF_LINES}>
            <Text color={color} bold wrap="truncate">
              {speech === null ? title : `${title} “${speech}”`}
            </Text>
            <Text>{brief}</Text>
          </Box>
        )}
        {stage.isVoidAsked && identity ? (
          <Box flexDirection="row" gap={3}>
            <Text color={VOID_COLOR} bold>{`Send ${identity.name} to the void for ever?`}</Text>
            <Button key="void-yes" hotkey="y" plain label="Yes, goodbye" onPress={() => sendSelectedToVoid($)} />
            <Button key="void-no" hotkey="n" plain label="No, stay" onPress={() => askAboutVoid($, false)} />
          </Box>
        ) : stage.isNaming && identity ? (
          <Box flexDirection="row" height={1}>
            <Input key={NAME_FIELD} label="New name" value={identity.name} submitLabel="save" onSubmit={text => renameSelected($, text)} />
          </Box>
        ) : (
          <Box flexDirection="row" gap={2} height={1}>
            {isCar && <Button key="paint" hotkey="c" plain label="Color" onPress={() => changePaint($)} />}
            {isCar && <Button key="style" hotkey="t" plain label="Style" onPress={() => changeStyle($)} />}
            {identity && Raster && hasRoomForAllButtons && <Button key="ball" hotkey="b" plain label="Throw the ball" onPress={() => throwFromButton($)} />}
            {identity && <Button key="size" hotkey="s" plain label={`Size (${sizeOf(identity)})`} onPress={() => changeSize($)} />}
            {identity && <Button key="rename" hotkey="r" plain label="Rename" onPress={() => askForName($)} />}
            {identity && hasRoomForAllButtons && <Button key="export" hotkey="e" plain label="Export in 3D" onPress={() => exportSelected($)} />}
            {identity && <Button key="void" hotkey="v" plain label="Send to the void" onPress={() => askAboutVoid($, true)} />}
          </Box>
        )}
        <Text dimColor wrap="truncate">{stage.news ?? `← → or click: select · ${identity ? buddyHint : eggText.hint} · Esc: close${Raster ? ' · Click the grass or an apple to play' : ''}`}</Text>
      </Box>
    )
  })
}

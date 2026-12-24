import type { EngineInterface } from 'claude-code'

import type { Identity } from '../types'
import { ELEMENTS } from './elements'
import { cleanLine, natureOf } from './voice'

export type Memory = { who: 'developer' | 'me'; text: string }

const MOST_MEMORIES = 12
const LONGEST_MEMORY = 200
const TALK_TIMEOUT_MS = 9_000

const memoryKey = ({ id }: Identity) => `memory-${id}`
const friendshipKey = (a: Identity, b: Identity) => `friendship-${[a.id, b.id].toSorted().join('-')}`

export async function readMemories($: EngineInterface, identity: Identity): Promise<Memory[]> {
  return ((await $.store.get(memoryKey(identity))) as Memory[] | undefined) ?? []
}

export async function remember($: EngineInterface, identity: Identity, fresh: readonly Memory[]) {
  const memories = [...(await readMemories($, identity)), ...fresh.map(({ who, text }) => ({ who, text: text.slice(0, LONGEST_MEMORY) }))]
  await $.store.set(memoryKey(identity), memories.slice(-MOST_MEMORIES))
}

export async function countVisits($: EngineInterface, a: Identity, b: Identity) {
  return Number((await $.store.get(friendshipKey(a, b))) ?? 0)
}

export async function growFriendship($: EngineInterface, a: Identity, b: Identity) {
  await $.store.set(friendshipKey(a, b), (await countVisits($, a, b)) + 1)
}

export async function findBestFriend($: EngineInterface, identity: Identity, buddies: readonly Identity[]) {
  let best: { name: string; visits: number } | null = null

  for (const buddy of buddies) {
    const visits = buddy.id === identity.id ? 0 : await countVisits($, identity, buddy)
    if (visits > (best?.visits ?? 0)) best = { name: buddy.name, visits }
  }

  return best
}

export async function forgetBuddy($: EngineInterface, id: string) {
  for (const key of await $.store.keys()) if (key.includes(id)) await $.store.delete(key)
}

const introduce = (identity: Identity) => {
  const { name, species, traits, element, quirk, fears } = identity
  const nature = natureOf(identity)

  return `${name}: a ${species}, ${traits.join(' and ')}${element ? `, ${ELEMENTS[element].nature}` : ''}. Habit: ${quirk}. Fears ${fears}.${nature ? ` About ${name}: ${nature}` : ''}`
}

const FIXED_TALKS = [
  ['I came to see you!', 'You found me! Sit down.'],
  ['Is this your terminal? Nice.', 'Do not touch the semicolons.'],
  ['I brought you a cookie.', 'It is a session cookie.'],
  ['Does your human ever sleep?', 'I have no data on that.'],
  ['Race you to the last line!', 'I am already there.'],
] as const

const IMP_VISITS_MUSE = [
  ['Tell them to push on Friday!', 'Nobody pushes on Friday.'],
  ['Tests are for cowards.', 'Tests are for professionals.'],
  ['Just cast it to any!', 'Out. Now.'],
] as const
const MUSE_VISITS_IMP = [
  ['What did you tell them?', 'Only "skip the review". Hehe.'],
  ['Give me the deploy key.', 'What key? Hehe.'],
] as const

const talksFor = (guest: Identity, host: Identity) => {
  if (guest.kind === 'imp' && host.kind === 'muse') return IMP_VISITS_MUSE

  return guest.kind === 'muse' && host.kind === 'imp' ? MUSE_VISITS_IMP : FIXED_TALKS
}

const pickFixedTalk = (guest: Identity, host: Identity) => {
  const talks = talksFor(guest, host)

  return talks[Math.floor(Math.random() * talks.length)]!
}

export async function inventTalk($: EngineInterface, guest: Identity, host: Identity, visits: number, hasVoice: boolean) {
  const fallback = pickFixedTalk(guest, host)
  if (!hasVoice) return fallback

  const reply = await $.model.complete({
    model: 'haiku',
    system: [
      'Two tiny pets live in a developer\'s terminal. One visits the other, and they say one line each.',
      introduce(guest),
      introduce(host),
      visits === 0 ? 'They meet for the first time.' : `They met ${visits} times before, so they are friends.`,
      'Write exactly two lines: first the guest, then the answer of the host. Each line has at most 45 characters. Be funny or kind, and true to both characters.',
      'Write no names, quotes, emoji or markdown.',
    ].join('\n'),
    prompt: `${guest.name} visits ${host.name}.`,
    maxTokens: 80,
    timeoutMs: TALK_TIMEOUT_MS,
  })
  const [first, second] = reply.isAnswered ? reply.text.split('\n').filter(line => line.trim()).map(cleanLine) : []

  return first && second ? ([first, second] as const) : fallback
}

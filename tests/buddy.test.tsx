import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import type { Identity } from '../types'
import { liveOneTick, newborn } from '../hooks/behavior'
import type { Situation } from '../hooks/behavior'
import { rollIdentity } from '../hooks/roll'
import { cleanLine } from '../hooks/voice'
import { DUMPLING } from './dumpling'

const CELL = {
  plugin: 'better-buddy',
  component: 'BesidePrompt',
  surface: 'terminal',
  props: { maxColumns: 64, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const

const MOCHI: Identity = {
  ...rollIdentity(() => 0.5, 0),
  name: 'Mochi',
  stats: { energy: 50, curiosity: 50, kindness: 50, cheek: 10, courage: 50 },
}

const setUp = (on: On, files: Record<string, string>, reply = 'Nice commit!') => {
  const clock = mock.clock(on)
  const asked: string[] = []
  const submitted: string[] = []
  mock.store(on)
  mock.env(on, { HOME: '/home/me' })
  const nameOf = (path: string) => path.replace(/^.*better-buddy\//, '')

  on('fs.stat', (_, e) => (nameOf(e.path) in files ? { value: { kind: 'file', size: 1, mtimeMs: 0, version: '1' } } : { deny: 'missing' }) as never)
  on('fs.read', (_, e) => ({ value: files[nameOf(e.path)] }) as never)
  on('fs.write', (_, e) => {
    files[nameOf(e.path)] = String((e as { text?: string; content?: string }).text ?? (e as { content?: string }).content)
    return { value: {} } as never
  })
  on('fs.remove', (_, e) => {
    delete files[nameOf(e.path)]
    return { value: {} } as never
  })
  on('session.redact', (_, e) => ({ value: e.text }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'better-buddy' } }))
  on('ui.message', () => ({}))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.submit', (_, e) => {
    submitted.push(e.text)
    return { text: e.text, context: e.context } as never
  })
  on('model.complete', (_, e) => {
    asked.push(`${e.system}\n${e.prompt}`)
    return { value: { isAnswered: true, text: reply, usage: {} } } as never
  })

  return { clock, asked, submitted, files }
}

const begin = { cwd: '/', surface: 'terminal', isInteractive: true } as const
const hatched = () => ({ 'identity.json': JSON.stringify(MOCHI), 'model.json': JSON.stringify(DUMPLING) })
const typed = (text: string) => ({ text, wait: false, origin: { kind: 'composer' } }) as const
const settle = async (clock: { advance: (ms: number) => Promise<void> }) => {
  for (let step = 0; step < 5; step += 1) await clock.advance(1)
}

test('a hatched buddy greets the user and shows its name', async ($, on) => {
  const { clock } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(CELL)

  expect(await ui.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  expect((await ui.findAll({ type: 'Text', in: 'pet' })).length > 30).toBe(true)
  await ui.unmount()
})

test('a click pets the buddy, and it answers for some seconds', async ($, on) => {
  const { clock } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await clock.advance(9_000)
  const ui = await $.ui.mount(CELL)

  await ui.pointer({ type: 'down', x: 12, y: 5, button: 'left' })
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /nice|More|favorite/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', in: 'pet', text: /♥/ })).toBeDefined()

  await clock.advance(9_000)
  expect(await ui.find({ type: 'Text', text: /nice|More|favorite/ })).toBeUndefined()
  await ui.unmount()
})

test('its name in a prompt makes it answer in its own voice', async ($, on) => {
  const { clock, asked } = setUp(on, hatched(), '"I hid the semicolon."')
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(CELL)

  await $.prompt.submit(typed('mochi, where is my semicolon?'))
  await settle(clock)
  expect(asked.length).toBe(1)
  expect(asked[0]).toContain('where is my semicolon')
  expect(await ui.find({ type: 'Text', text: /^I hid the semicolon\.$/ })).toBeDefined()

  await $.prompt.submit(typed('mochitsuki is a word that only contains the name'))
  await settle(clock)
  expect(asked.length).toBe(1)
  await ui.unmount()
})

test('without its own voice it sends nothing to a model', { options: { voice: false } }, async ($, on) => {
  const { clock, asked } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await $.prompt.submit(typed('hello Mochi'))
  await settle(clock)

  expect(asked.length).toBe(0)
})

test('/better-buddy lays an egg, asks Claude for a model, and hatches when the model arrives', async ($, on) => {
  const { clock, submitted, files } = setUp(on, {})
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await clock.advance(400)
  await settle(clock)
  const ui = await $.ui.mount(CELL)

  expect(submitted.some(text => text.includes('better-buddy:hatch'))).toBe(true)
  expect('identity.json' in files).toBe(true)
  expect(await ui.find({ type: 'Text', text: /An egg/ })).toBeDefined()

  files['model.json'] = JSON.stringify(DUMPLING)
  await clock.advance(2_100)
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /An egg/ })).toBeUndefined()
  await ui.unmount()
})

test('a new hatch keeps the old friend', async ($, on) => {
  const { clock, files } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: 'new' } as never)
  await settle(clock)

  expect(Object.keys(files).filter(name => name.startsWith('friends/mochi-')).length).toBe(2)
  expect('model.json' in files).toBe(false)
})

const CALM: Situation = { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats: MOCHI.stats }

test('it looks around but never spins', () => {
  let life = newborn()
  let widest = 0

  for (let tick = 0; tick < 3_000; tick += 1) {
    life = liveOneTick(life, CALM)
    widest = Math.max(widest, Math.abs(life.gazeX))
  }

  expect(widest > 0.3).toBe(true)
  expect(widest < 1).toBe(true)
})

test('it looks at the message box while the user types', () => {
  let life = newborn()
  for (let tick = 0; tick < 60; tick += 1) life = liveOneTick(life, { ...CALM, isTyping: true })

  expect(life.gazeX < -0.5).toBe(true)
  expect(life.gazeY < -0.1).toBe(true)
})

test('it sleeps when nothing happens, and activity wakes it', () => {
  let life = { ...newborn(), nextFidget: Infinity }
  for (let tick = 0; tick < 3_100; tick += 1) life = liveOneTick(life, CALM)
  expect(life.isAsleep).toBe(true)

  expect(liveOneTick(life, { ...CALM, isTyping: true }).isAsleep).toBe(false)
})

test('a line from the model is short and clean', () => {
  expect(cleanLine('"Hello there."\nmore')).toBe('Hello there.')
  expect(cleanLine('-')).toBe(null)
  expect((cleanLine('word '.repeat(40)) ?? '').length <= 65).toBe(true)
})

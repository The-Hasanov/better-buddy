import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import type { Identity } from '../types'
import { liveOneTick, newborn, placeParts } from '../hooks/behavior'
import type { Situation } from '../hooks/behavior'
import { rollIdentity } from '../hooks/roll'
import { buildCar, CARS } from '../hooks/car'
import { buildImp, buildMuse } from '../hooks/characters'
import { inventTalk } from '../hooks/social'
import { KINDS } from '../hooks/kinds'
import { isPackedModel, unpackModel } from '../hooks/mesh'
import { cleanLine, describeSelf, pickLine } from '../hooks/voice'
import { DUMPLING } from './dumpling'

const CELL = {
  plugin: 'better-buddy',
  component: 'BesidePrompt',
  surface: 'terminal',
  props: { maxColumns: 64, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const

const PANE = {
  plugin: 'better-buddy',
  component: 'Pane',
  requestId: 'buddy',
  surface: 'terminal',
  props: { title: 'Better Buddy', isFocused: true, bodyColumns: 160, placement: 'full', scroll: { offset: 0, bodyRows: 48, contentRows: 48 }, view: {} },
} as unknown as typeof CELL

const BAND = {
  plugin: 'better-buddy',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 100, scroll: { offset: 0, bodyRows: 20, contentRows: 1 }, view: {} },
} as unknown as typeof CELL

const MOCHI: Identity = {
  ...rollIdentity(() => 0.5, 0),
  name: 'Mochi',
  stats: { energy: 50, curiosity: 50, kindness: 50, cheek: 10, courage: 50 },
}

const setUp = (on: On, files: Record<string, string>, reply = 'Nice commit!') => {
  const clock = mock.clock(on)
  const asked: string[] = []
  const submitted: string[] = []
  const spawned: string[] = []
  const toasts: string[] = []
  const opened: { id: string; placement?: string }[] = []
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

  on('fs.list', (_, e) => {
    const inside = Object.keys(files).filter(name => name.startsWith(`${nameOf(String(e.path))}/`))
    const names = new Set(inside.map(name => name.split('/')[1]!))
    return { value: [...names].map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) } as never
  })
  on('ui.open', (_, e) => {
    opened.push(e)
    return { value: { isPlaced: true } } as never
  })
  on('ui.close', () => ({ value: undefined }) as never)
  on('agent.list', () => ({ value: [] }) as never)
  on('agent.spawn', (_, e) => {
    spawned.push((e as unknown as { subagent_type: string }).subagent_type)
    return { model: 'test', agentId: 'hatcher-1' }
  })
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text))
    return { value: undefined } as never
  })

  return { clock, asked, submitted, spawned, toasts, opened, files }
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
  await ui.advance(200)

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
  await ui.advance(200)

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

test('it remembers the last talk', async ($, on) => {
  const { clock, asked } = setUp(on, hatched(), 'Tell me about the blue button.')
  await $.session.start(begin)
  await settle(clock)
  await $.prompt.submit(typed('Mochi, I am tired today'))
  await settle(clock)
  await $.prompt.submit(typed('Mochi, what did I say?'))
  await settle(clock)

  expect(asked[0]).not.toContain('oldest first')
  expect(asked[1]).toContain('Developer: Mochi, I am tired today')
  expect(asked[1]).toContain('Mochi: Tell me about the blue button.')
})

const PIP: Identity = { ...MOCHI, id: 'pip-1', name: 'Pip', bornAt: MOCHI.bornAt + 1 }
const withPip = () => ({
  ...hatched(),
  'friends/pip-pip-1/identity.json': JSON.stringify(PIP),
  'friends/pip-pip-1/model.json': JSON.stringify({ ...DUMPLING, id: 'pip' }),
})

test('a friend comes when the user calls it, answers, and goes home', async ($, on) => {
  const { clock } = setUp(on, withPip(), 'You called? I ran!')
  await $.session.start(begin)
  await settle(clock)
  await clock.advance(9_000)
  const ui = await $.ui.mount(CELL)
  expect(await ui.find({ type: 'Text', text: /^Pip$/ })).toBeUndefined()

  await $.prompt.submit(typed('Pip, come here!'))
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /^Pip$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Mochi$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Pip: You called\? I ran!$/ })).toBeDefined()

  await clock.advance(7_000)
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /^Pip$/ })).toBeUndefined()

  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /Best friend: Pip/ })).toBeDefined()
  await pane.unmount()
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

const nameIn = (file: string | undefined) => (JSON.parse(file ?? '{}') as Identity).name

test('a new egg waits beside the prompt, and the crack and the reveal use the full screen', async ($, on) => {
  const { clock, submitted, spawned, toasts, opened, files } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  expect(spawned.length).toBe(0)
  const gallery = await $.ui.mount(PANE)
  expect(await gallery.find({ type: 'Text', text: /New egg/ })).toBeDefined()
  await gallery.key({ key: 'right', in: 'stage' })
  await settle(clock)
  expect(await gallery.find({ type: 'Text', text: /^A new egg$/ })).toBeDefined()
  expect(spawned.length).toBe(0)
  await gallery.key({ key: 'return', in: 'stage' })
  await settle(clock)
  await gallery.unmount()
  opened.length = 0
  const cell = await $.ui.mount(CELL)

  expect(spawned).toEqual(['better-buddy:hatcher'])
  expect(submitted.length).toBe(0)
  expect(nameIn(files['identity.json'])).toBe('Mochi')
  expect(await cell.find({ type: 'Text', text: / egg\.\.\./ })).toBeDefined()

  await cell.pointer({ type: 'down', x: 12, y: 5, button: 'left' })
  await settle(clock)
  expect(opened.length).toBe(0)

  files['egg/model.json'] = JSON.stringify({ ...DUMPLING, id: 'hatchling' })
  await clock.advance(2_100)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: /Mochi| egg/ })).toBeUndefined()
  expect(toasts.filter(text => text.includes('Your egg is ready')).length).toBe(1)

  const hatchling = nameIn(files['egg/identity.json'])
  const band = await $.ui.mount(BAND)
  expect((await band.findAll({ type: 'Text' })).length > 20).toBe(true)
  await band.press({ key: 'open-egg' })
  await settle(clock)
  expect(opened.map(({ placement }) => placement)).toEqual(['full'])
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: new RegExp(hatchling) })).toBeUndefined()

  await pane.advance(200)
  await settle(clock)
  await pane.advance(4_500)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: new RegExp(`${hatchling} the`) })).toBeDefined()
  expect(nameIn(files['identity.json'])).toBe(hatchling)
  expect('egg/identity.json' in files).toBe(false)
  expect(Object.keys(files).filter(name => name.startsWith('friends/mochi-')).length).toBe(2)

  await pane.advance(3_000)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /Energy/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  await pane.unmount()
  await band.unmount()
  await cell.unmount()
})

test('with no buddy, the command gets the first egg', async ($, on) => {
  const { clock, spawned, opened, files } = setUp(on, {})
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)

  expect(spawned).toEqual(['better-buddy:hatcher'])
  expect(opened.length).toBe(0)
  expect('egg/identity.json' in files).toBe(true)
})

test('the gallery shows all buddies, and Enter takes the selected one', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /^Mochi the/ })).toBeDefined()

  await pane.key({ key: 'right', in: 'stage' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /^Pip the/ })).toBeDefined()
  expect(nameIn(files['identity.json'])).toBe('Mochi')

  await pane.key({ key: 'return', in: 'stage' })
  await settle(clock)
  expect(nameIn(files['identity.json'])).toBe('Pip')
  expect(Object.keys(files).filter(name => name.startsWith('friends/mochi-')).length).toBe(2)
  await pane.unmount()
})

const reportOf = (subagentType: string, text: string) =>
  ({ agentId: 'hatcher-1', subagentType, provider: { plugin: 'better-buddy', tier: 'user' }, status: 'completed', text }) as never

test('the hatcher report stays out of the chat, and a failure asks the user for help', async ($, on) => {
  const { clock, toasts } = setUp(on, {})
  on('agent.report', (_, e) => ({ text: e.text }))
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)

  const report = await $.agent.report(reportOf('better-buddy:hatcher', '3D Builds needs a Pro plan.'))
  expect(report.consumed !== undefined).toBe(true)
  expect(toasts.some(text => text.includes('3D Builds needs a Pro plan.'))).toBe(true)

  const other = await $.agent.report(reportOf('Explore', 'found it'))
  expect(other.text).toBe('found it')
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

const everyCar = CARS.map(([species]) => buildCar({ ...MOCHI, kind: 'car', species }))

test('each car has a body, two eyes and four wheels that turn only while it drives', () => {
  for (const model of everyCar) {
    const parts = unpackModel(model)
    const wheel = parts.find(({ joint }) => joint === 'wheel_fl')!
    const life = { ...newborn(), tick: 5 }
    const placeWheel = (isWorking: boolean) => placeParts(life, { ...CALM, kind: 'car', isWorking })(parts)(wheel)

    expect(new Set(parts.map(({ joint }) => joint)).size).toBe(7)
    expect(isPackedModel(model)).toBe(true)
    expect(placeWheel(true)[9]).not.toBe(placeWheel(false)[9])
  }
})

for (const kind of ['car', 'muse', 'imp']) test(`a ${kind} egg opens at once, without the hatcher`, async ($, on) => {
  const { clock, spawned, opened, files } = setUp(on, {})
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: kind } as never)
  await settle(clock)

  expect(spawned.length).toBe(0)
  expect(opened.length).toBe(1)
  expect((JSON.parse(files['egg/identity.json']!) as Identity).kind).toBe(kind)
})

test('the shelf offers a car egg and a WTF egg, and the WTF egg goes to the hatcher', async ($, on) => {
  const { clock, spawned, files } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /Car egg/ })).toBeDefined()

  await pane.key({ key: 'left', in: 'stage' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /^A WTF egg$/ })).toBeDefined()
  await pane.key({ key: 'return', in: 'stage' })
  await settle(clock)

  expect(spawned).toEqual(['better-buddy:hatcher'])
  expect((JSON.parse(files['egg/identity.json']!) as Identity).kind).toBe('wtf')
  await pane.unmount()
})

test('a WTF buddy swears at errors, and a creature does not', () => {
  expect(KINDS.wtf.lines!.error).toContain(pickLine('error', { ...MOCHI, kind: 'wtf' })!)
  expect(KINDS.wtf.lines!.error).not.toContain(pickLine('error', MOCHI)!)
  expect(describeSelf({ ...MOCHI, kind: 'wtf' }, { pets: 0, turns: 0, lastSeenAt: 0 })).toContain('swear')
})

test('the muse takes her headphones off and raises one brow at an error', () => {
  const parts = unpackModel(buildMuse({ ...MOCHI, kind: 'muse' }))
  const heightOf = (joint: string, life = newborn()) => placeParts(life, { ...CALM, kind: 'muse' })(parts)(parts.find(part => part.joint === joint)!)[11]
  const startled = { ...newborn(), act: 'startle' as const, actTick: 7 }
  const riseOf = (joint: string) => heightOf(joint, startled) - heightOf(joint)

  expect(riseOf('headphones') < riseOf('head') - 0.15).toBe(true)
  expect(riseOf('brow_right') > riseOf('brow_left') + 0.03).toBe(true)
  expect(isPackedModel(buildImp({ ...MOCHI, kind: 'imp' }))).toBe(true)
})

test('the imp and the muse argue when they meet', async $ => {
  const [, answer] = await inventTalk($, { ...MOCHI, kind: 'imp' }, { ...MOCHI, kind: 'muse' }, 0, false)

  expect(['Nobody pushes on Friday.', 'Tests are for professionals.', 'Out. Now.']).toContain(answer)
})

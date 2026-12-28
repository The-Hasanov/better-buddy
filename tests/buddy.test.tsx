import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Act, Identity, Kind, Rarity } from '../types'
import { ACT_TICKS, glyphsOf, liveOneTick, newborn, placeParts, startAct, ticksPerDrawing } from '../hooks/behavior'
import { hatchScene } from '../hooks/hatching'
import { blob, buildCrackingEgg, isPackedModel, unpackModel } from '../hooks/mesh'
import { shineOf, sparksAround } from '../hooks/rarity'
import type { Situation } from '../hooks/behavior'
import { ASH_TICKS, burnAway, scatterAshes } from '../hooks/ashes'
import { EMPTY, SAMPLES, toCell } from '../hooks/render'
import { buildGlb, buildStl } from '../hooks/export'
import { ELEMENT_NAMES } from '../hooks/elements'
import { limitColors } from '../hooks/palette'
import { spotAt } from '../hooks/park'
import { canWrite } from '../hooks/letters'
import { encodePng } from '../hooks/png'
import { paintPicture } from '../hooks/picture'
import { hasSign } from '../hooks/signs'
import { MOST_TILES, tileParts } from '../hooks/tiles'
import { ELEMENTS } from '../hooks/elements'
import { isAwakeOnLawn, openPlayground, playOneTick, sendToVoid, shakeAppleNear, throwBall, VANISH_TICKS, welcomeGuests } from '../hooks/play'
import { placeWithSmoke } from '../hooks/smoke'
import { cleanName, pickFreeName, rollIdentity, SPECIES } from '../hooks/roll'
import { createSimplifier, weld } from '../scripts/simplify.mjs'
import type { SimpleMesh } from '../scripts/simplify.mjs'
import { designBuddy, SPECIES_NAMES } from '../scripts/templates/index.mjs'
import { buildCar, CARS } from '../hooks/car'
import { buildImp, buildMuse } from '../hooks/characters'
import { KINDS } from '../hooks/kinds'
import { inventTalk } from '../hooks/social'
import { cleanLine, describeSelf, pickLine } from '../hooks/voice'
import { wishIn } from '../hooks/wishes'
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
  requestId: 'better-buddy',
  surface: 'terminal',
  props: { title: 'Better Buddy', isFocused: true, bodyColumns: 160, placement: 'full', scroll: { offset: 0, bodyRows: 48, contentRows: 48 }, view: {} },
} as unknown as typeof CELL

const NARROW_PANE = { ...PANE, props: { ...PANE.props, bodyColumns: 80, scroll: { offset: 0, bodyRows: 24, contentRows: 24 } } } as unknown as typeof CELL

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
  const blits: string[] = []
  const pictures: { key: string; rgba?: string; png?: string }[] = []
  const stored = new Map<string, unknown>()
  const disk = { isLocked: false, eggKind: 'creature' as Kind, beforeRead: Promise.resolve(), onForget: () => {} }
  const terminal = { sessionId: 'session-1', blitMs: 0, wakes: 0, canDrawPictures: false, hatcher: { status: 'running', taskStatus: 'running' } }
  on('store.get', (_, e) => {
    if (e.key === 'isHidden') terminal.wakes += 1
    return { value: stored.get(e.key) } as never
  })
  on('store.set', (_, e) => {
    stored.set(e.key, e.value)
    return { value: undefined } as never
  })
  on('store.delete', (_, e) => {
    disk.onForget()
    stored.delete(e.key)
    return { value: undefined } as never
  })
  on('store.keys', () => ({ value: [...stored.keys()] }) as never)
  mock.env(on, { HOME: '/home/me' })
  const nameOf = (path: string) => path.replace(/^.*better-buddy\//, '')

  on('fs.stat', (_, e) => (nameOf(e.path) in files ? { value: { kind: 'file', size: 1, mtimeMs: 0, version: '1' } } : { deny: 'missing' }) as never)
  on('fs.read', async (_, e) => {
    await disk.beforeRead
    return { value: files[nameOf(e.path)] } as never
  })
  on('fs.write', (_, e) => {
    const { base64 } = e as { base64?: string }
    const content = base64 ?? String((e as { text?: string; content?: string }).text ?? (e as { content?: string }).content)
    const isEggIdentity = nameOf(e.path) === 'egg/identity.json'
    files[nameOf(e.path)] = isEggIdentity ? JSON.stringify({ ...JSON.parse(content), kind: disk.eggKind }) : content
    return { value: {} } as never
  })
  on('fs.remove', (_, e) => {
    if (disk.isLocked) return { deny: 'busy' } as never
    delete files[nameOf(e.path)]
    return { value: {} } as never
  })
  on('session.id', () => ({ value: terminal.sessionId }) as never)
  on('classic.SessionStart', () => ({}))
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
  on('ui.blit', async (_, e) => {
    const { cells, source, key } = e as { cells?: string; source?: { rgba?: string; png?: string }; key: string }
    if (source) {
      pictures.push({ key, ...source })
      return { value: terminal.canDrawPictures ? {} : { deny: 'the Image draws its alt here' } } as never
    }
    blits.push(cells!)
    if (terminal.blitMs > 0) await clock.sleep(terminal.blitMs)
    return { value: {} } as never
  })
  on('ui.focus', { plugin: '*' }, () => ({ value: {} }) as never)
  on('ui.close', () => ({ value: undefined }) as never)
  on('agent.list', () => ({ value: spawned.map(type => ({ type, ...terminal.hatcher })) }) as never)
  on('agent.spawn', (_, e) => {
    spawned.push((e as unknown as { subagent_type: string }).subagent_type)
    return { model: 'test', agentId: 'hatcher-1' }
  })
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text))
    return { value: undefined } as never
  })

  return { clock, asked, submitted, spawned, toasts, opened, files, blits, pictures, stored, disk, terminal }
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

test('the buddy wakes again after /clear, but one time only in each session', async ($, on) => {
  const { clock, terminal, files } = setUp(on, {})
  await $.classic.SessionStart({ source: 'startup' })
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(CELL)
  Object.assign(files, hatched())

  await $.classic.SessionStart({ source: 'compact' })
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /Mochi/ })).toBeUndefined()

  terminal.sessionId = 'session-2'
  await $.classic.SessionStart({ source: 'clear' })
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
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

type Mounted = { find: (query: { type: 'Raster' }) => Promise<unknown> }
const wordsOnPlayground = async (pane: Mounted) => {
  const { props } = (await pane.find({ type: 'Raster' })) as { props: { cells: string } }
  const bytes = Uint8Array.from(atob(props.cells), letter => letter.charCodeAt(0))
  const words = new Uint32Array(bytes.buffer)

  return Array.from({ length: words.length / 3 }, (_, at) => String.fromCodePoint(words[at * 3]!)).join('')
}

const nameIn = (file: string | undefined) => (JSON.parse(file ?? '{}') as Identity).name

test('a new egg waits beside the prompt, and the full screen shows a hatchling with a name that no other buddy has', async ($, on) => {
  const { clock, submitted, spawned, toasts, opened, files } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  expect(spawned.length).toBe(0)
  const playground = await $.ui.mount(PANE)
  expect(await wordsOnPlayground(playground)).toContain('+ New egg')
  await playground.key({ key: 'right', in: 'pad' })
  await settle(clock)
  expect(await playground.find({ type: 'Text', text: /^A new egg$/ })).toBeDefined()
  expect(spawned.length).toBe(0)
  await playground.key({ key: 'return', in: 'pad' })
  await settle(clock)
  await playground.unmount()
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

  files['egg/identity.json'] = JSON.stringify({ ...JSON.parse(files['egg/identity.json']!), name: 'mochi' })
  const band = await $.ui.mount(BAND)
  expect((await band.findAll({ type: 'Text' })).length > 20).toBe(true)
  await band.press({ key: 'open-egg' })
  await settle(clock)
  expect(opened.map(({ placement }) => placement)).toEqual(['full'])
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: / the / })).toBeUndefined()

  await pane.advance(200)
  await settle(clock)
  await pane.advance(4_500)
  await settle(clock)
  const hatchling = nameIn(files['identity.json'])
  expect(hatchling.toLowerCase()).not.toBe('mochi')
  expect(await pane.find({ type: 'Text', text: new RegExp(`${hatchling} the`) })).toBeDefined()
  expect('egg/identity.json' in files).toBe(false)
  expect(Object.keys(files).filter(name => name.startsWith('friends/mochi-')).length).toBe(2)

  await pane.advance(3_000)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /Energy/ })).toBeDefined()
  expect(await wordsOnPlayground(pane)).toContain('Mochi')
  await pane.unmount()
  await band.unmount()
  await cell.unmount()
})

const STOPPED = { status: 'killed', taskStatus: 'killed' }
const DAMAGED = '{"version":1,'
const eggBeside = (id: string) => ({ ...hatched(), 'egg/identity.json': JSON.stringify({ ...MOCHI, id, name: 'Nori' }) })
const selectEgg = async (pane: { key: (press: { key: string; in: string }) => Promise<unknown> }, clock: Parameters<typeof settle>[0]) => {
  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
}

test('a damaged friend file does not stop the buddy, the other friends or the commands', async ($, on) => {
  const { clock, stored, terminal } = setUp(on, { ...withPip(), 'friends/broken-x/identity.json': JSON.stringify({ ...MOCHI, id: 'x', name: 'Broken' }), 'friends/broken-x/model.json': DAMAGED })
  const pane = await openPlaygroundPane($, clock)
  expect(await wordsOnPlayground(pane)).toContain('Pip')
  await pane.unmount()

  const cell = await $.ui.mount(CELL)
  for (let step = 0; step < 20; step += 1) await clock.advance(50)
  expect(terminal.wakes).toBe(1)
  await $.command.run({ command: 'better-buddy', args: 'hide' } as never)
  expect(stored.get('isHidden')).toBe(true)
  await cell.unmount()
})

test('a damaged current buddy causes no loop and no egg, and the command wakes it after the repair', async ($, on) => {
  const { clock, files, spawned, terminal } = setUp(on, { ...hatched(), 'identity.json': DAMAGED })
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  for (let step = 0; step < 20; step += 1) await clock.advance(50)
  expect(terminal.wakes).toBe(1)

  const answer = await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  expect(JSON.stringify(answer)).toContain('damaged')
  expect(files['identity.json']).toBe(DAMAGED)
  expect('egg/identity.json' in files).toBe(false)
  expect(spawned.length).toBe(0)

  Object.assign(files, hatched())
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  await cell.unmount()
})

test('a late error of an old session does not wake the new session again', async ($, on) => {
  const { clock, disk, terminal } = setUp(on, hatched())
  let failOldRead = (_: Error) => {}
  disk.beforeRead = new Promise((_, reject) => {
    failOldRead = reject
  })
  await $.session.start(begin)
  await settle(clock)
  disk.beforeRead = Promise.resolve()
  terminal.sessionId = 'session-2'
  const cell = await $.ui.mount(CELL)
  await settle(clock)
  expect(terminal.wakes).toBe(2)

  failOldRead(new Error('too late'))
  for (let step = 0; step < 10; step += 1) await clock.advance(50)
  await $.command.run({ command: 'better-buddy', args: 'tiny' } as never)
  await settle(clock)
  expect(terminal.wakes).toBe(2)
  await cell.unmount()
})

test('a hatcher that waits for its own work is not a stopped hatcher', async ($, on) => {
  const { clock, spawned, toasts, terminal } = setUp(on, eggBeside('nori'))
  const pane = await openPlaygroundPane($, clock)
  await selectEgg(pane, clock)
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  terminal.hatcher = { status: 'waiting', taskStatus: 'completed' }
  const cell = await $.ui.mount(CELL)
  await clock.advance(6_100)
  await settle(clock)

  expect(await cell.find({ type: 'Text', text: / egg\.\.\./ })).toBeDefined()
  expect(toasts.filter(text => text.includes('The egg stopped')).length).toBe(0)
  expect(spawned.length).toBe(1)
  await cell.unmount()
  await pane.unmount()
})

test('an egg whose stopped hatcher works again comes back beside the prompt', async ($, on) => {
  const { clock, terminal } = setUp(on, eggBeside('nori'))
  const pane = await openPlaygroundPane($, clock)
  await selectEgg(pane, clock)
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  terminal.hatcher = STOPPED
  await clock.advance(2_100)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: /Mochi/ })).toBeDefined()

  terminal.hatcher = { status: 'running', taskStatus: 'running' }
  await clock.advance(2_100)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: / egg\.\.\./ })).toBeDefined()
  await cell.unmount()
  await pane.unmount()
})

test('an egg that grows in a different session gets no second hatcher, until that session stops', async ($, on) => {
  const { clock, spawned, stored } = setUp(on, eggBeside('nori'))
  const beat = () => stored.set('eggPulse', { eggId: 'nori', sessionId: 'session-9', at: clock.now() })
  beat()
  const pane = await openPlaygroundPane($, clock)
  await selectEgg(pane, clock)
  expect(await pane.find({ type: 'Text', text: /grows in a different session/ })).toBeDefined()
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  expect(spawned.length).toBe(0)

  await pane.unmount()

  await clock.advance(15_000)
  await settle(clock)
  const later = await openPlaygroundPane($, clock)
  await selectEgg(later, clock)
  expect(await later.find({ type: 'Text', text: /does not grow now/ })).toBeDefined()
  await later.key({ key: 'return', in: 'pad' })
  await settle(clock)
  expect(spawned.length).toBe(1)
  expect((stored.get('eggPulse') as { sessionId: string }).sessionId).toBe('session-1')
  await later.unmount()
})

test('the command never starts an egg when a buddy is on the disk, also when the plugin did not wake', async ($, on) => {
  const { clock, spawned, opened, files } = setUp(on, hatched())
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)

  expect('egg/identity.json' in files).toBe(false)
  expect(spawned.length).toBe(0)
  expect(opened.length).toBe(1)
})

test('the buddy comes back after /resume, whose event still has the old session', async ($, on) => {
  const { clock, terminal, files } = setUp(on, {})
  await $.session.start(begin)
  await settle(clock)
  Object.assign(files, hatched())
  await $.classic.SessionStart({ source: 'resume' })
  terminal.sessionId = 'resumed-session'
  const cell = await $.ui.mount(CELL)
  await settle(clock)

  expect(await cell.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  await cell.unmount()
})

test('when the hatcher stops, the buddy comes back beside the prompt, and Enter on the egg continues the work', async ($, on) => {
  const { clock, spawned, toasts, terminal } = setUp(on, hatched())
  const pane = await openPlaygroundPane($, clock)
  const chooseTheEgg = async () => {
    await pane.key({ key: 'right', in: 'pad' })
    await settle(clock)
    await pane.key({ key: 'return', in: 'pad' })
    await settle(clock)
  }
  await chooseTheEgg()
  const cell = await $.ui.mount(CELL)
  await clock.advance(2_100)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: / egg\.\.\./ })).toBeDefined()

  terminal.hatcher = STOPPED
  await clock.advance(2_100)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  expect(await cell.find({ type: 'Text', text: / egg\.\.\./ })).toBeUndefined()
  expect(toasts.filter(text => text.includes('The egg stopped')).length).toBe(1)

  await pane.unmount()
  const again = await openPlaygroundPane($, clock)
  await again.key({ key: 'right', in: 'pad' })
  await settle(clock)
  expect(await again.find({ type: 'Text', text: /does not grow now/ })).toBeDefined()
  await again.key({ key: 'return', in: 'pad' })
  await settle(clock)
  expect(spawned.length).toBe(2)
  await again.unmount()
  await cell.unmount()
})

test('an egg of a different session does not cover the buddy, but it calls the user when it is ready', async ($, on) => {
  const { clock, spawned, toasts, files } = setUp(on, { ...hatched(), 'egg/identity.json': JSON.stringify({ ...MOCHI, id: 'other', name: 'Nori' }) })
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await clock.advance(4_200)
  await settle(clock)
  expect(await cell.find({ type: 'Text', text: /Mochi/ })).toBeDefined()
  expect(spawned.length).toBe(0)
  expect(toasts.length).toBe(0)

  files['egg/model.json'] = JSON.stringify(DUMPLING)
  await clock.advance(2_100)
  await settle(clock)
  expect(toasts.filter(text => text.includes('Your egg is ready')).length).toBe(1)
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

test('the playground shows all buddies, and Enter takes the selected one', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /^Mochi the/ })).toBeDefined()

  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /^Pip the/ })).toBeDefined()
  expect(nameIn(files['identity.json'])).toBe('Mochi')

  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  expect(nameIn(files['identity.json'])).toBe('Pip')
  expect(Object.keys(files).filter(name => name.startsWith('friends/mochi-')).length).toBe(2)
  await pane.unmount()
})

const openPlaygroundPane = async ($: Parameters<TestBody>[0], clock: Parameters<typeof settle>[0], site = PANE) => {
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)

  return $.ui.mount(site)
}

test('all buddies are on the playground, and they move until the pane closes', async ($, on) => {
  const { clock, blits } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  const words = await wordsOnPlayground(pane)
  expect(words).toContain('♥ Mochi')
  expect(words).toContain(' Pip ')
  expect(words).toContain('+ New egg')

  await clock.advance(1_000)
  expect(blits.length >= 9).toBe(true)
  expect(new Set(blits).size > 1).toBe(true)
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  const blitsAtClose = blits.length
  await clock.advance(1_000)
  expect(blits.length).toBe(blitsAtClose)
  await pane.unmount()
})

test('the void asks first, and then the buddy and its memories are gone', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)

  await pane.key({ key: 'v', in: 'pad' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /to the void for ever/ })).toBeDefined()
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  await pane.press({ key: 'void-no' })
  await settle(clock)
  expect(nameIn(files['identity.json'])).toBe('Mochi')

  await pane.press({ key: 'void' })
  await settle(clock)
  await pane.press({ key: 'void-yes' })
  await settle(clock)
  expect(nameIn(files['identity.json'])).toBe('Pip')
  expect(await pane.find({ type: 'Text', text: /^Mochi the/ })).toBeUndefined()

  await pane.press({ key: 'void' })
  await settle(clock)
  await pane.press({ key: 'void-yes' })
  await settle(clock)
  expect(Object.keys(files)).toEqual([])
  expect(await pane.find({ type: 'Text', text: /^A new egg$/ })).toBeDefined()
  await pane.unmount()
})

test('a goodbye that fails keeps the buddy, and tells the user', async ($, on) => {
  const { clock, files, disk } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
  disk.isLocked = true
  await pane.key({ key: 'v', in: 'pad' })
  await settle(clock)
  await pane.key({ key: 'y', in: 'pad' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /The void did not take Pip/ })).toBeDefined()
  expect('friends/pip-pip-1/identity.json' in files).toBe(true)
  await clock.advance(4_000)
  expect(await wordsOnPlayground(pane)).toContain('Pip')
  await pane.unmount()
})

test('a visitor that goes to the void does not come back or leave a friendship', async ($, on) => {
  const { clock, stored } = setUp(on, withPip())
  await $.session.start(begin)
  await settle(clock)
  await $.prompt.submit(typed('Pip, come here!'))
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  for (const key of ['right', 'v', 'y']) {
    await pane.key({ key, in: 'pad' })
    await settle(clock)
  }
  await clock.advance(10_000)
  await settle(clock)
  expect(stored.size > 0).toBe(true)
  expect([...stored.keys()].filter(key => key.includes(PIP.id))).toEqual([])
  const cell = await $.ui.mount(CELL)
  expect(await cell.find({ type: 'Text', text: /^Pip$/ })).toBeUndefined()
  await cell.unmount()
  await pane.unmount()
})

test('the playground draws less often without the window focus, and at full speed after it opens again', async ($, on) => {
  const { clock, blits } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.post({ viewer: { isAway: true, isMotionReduced: false } }, { in: 'pad' })
  await settle(clock)
  blits.length = 0
  await clock.advance(1_000)
  expect(blits.length >= 3 && blits.length <= 5).toBe(true)
  expect(new Set(blits).size > 1).toBe(true)
  blits.length = 0

  await pane.unmount()
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  await clock.advance(400)
  expect(blits.length > 2).toBe(true)
})

test('the buddy beside the prompt keeps moving without the window focus', async ($, on) => {
  const { clock } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(CELL)
  await ui.advance(200)
  await ui.setWindowFocused(false)
  const pictures = new Set<string>()
  for (let step = 0; step < 10; step += 1) {
    await ui.advance(300)
    pictures.add(JSON.stringify(await ui.findAll({ type: 'Text', in: 'pet' })))
  }
  expect(pictures.size > 5).toBe(true)
  await ui.unmount()
})

test('key combinations do nothing on the playground', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.key({ key: 'e', ctrl: true, in: 'pad' })
  await pane.key({ key: 's', meta: true, in: 'pad' })
  await settle(clock)
  expect(Object.keys(files).some(name => name.includes('Downloads'))).toBe(false)
  expect((JSON.parse(files['identity.json']!) as Identity).size).toBeUndefined()
  await pane.unmount()
})

test('a narrow terminal still shows the stats and the plan limits', async ($, on) => {
  const { clock } = setUp(on, withPip())
  const narrow = await openPlaygroundPane($, clock, NARROW_PANE)
  expect(await narrow.find({ type: 'Text', text: /Energy 50 · Curiosity 50/ })).toBeDefined()
  await narrow.key({ key: 'left', in: 'pad' })
  await settle(clock)
  expect(await narrow.find({ type: 'Text', text: /one time only/ })).toBeDefined()
  await narrow.unmount()
})

test('the card shows the selected buddy above its stats when the terminal has room', async ($, on) => {
  const { clock } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  const portraitRowsOf = async (id: string) => (await pane.findAll({ type: 'Text', in: `portrait-${id}` })).filter(({ props }) => (props as { wrap?: string }).wrap === 'truncate').length
  await pane.advance(300)
  await settle(clock)
  await pane.advance(300)
  expect(await portraitRowsOf(MOCHI.id)).toBe(14)

  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
  await pane.advance(300)
  await settle(clock)
  await pane.advance(300)
  expect(await portraitRowsOf(PIP.id)).toBe(14)
  expect(await pane.find({ key: `portrait-${MOCHI.id}` })).toBeUndefined()
  await pane.unmount()

  const short = await $.ui.mount({ ...PANE, props: { ...PANE.props, scroll: { offset: 0, bodyRows: 29, contentRows: 29 } } } as unknown as typeof CELL)
  expect(await short.find({ key: `portrait-${PIP.id}` })).toBeUndefined()
  expect(await short.find({ type: 'Text', text: /Energy/ })).toBeDefined()
  await short.unmount()
})

test('a click on a tiny playground does not throw the ball to nowhere', () => {
  for (const rows of [1, 2, 3, 4]) {
    for (let row = 0; row < rows; row += 1) {
      const spot = spotAt({ columns: 60, rows }, 3, 30, row)
      expect(spot === null || (Number.isFinite(spot.x) && Number.isFinite(spot.y))).toBe(true)
    }
  }
})

test('after a throw that nobody answers, buddies play with the ball again', () => {
  let seed = 4
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let world = welcomeGuests(openPlayground(4), [{ id: 'a', stats: MOCHI.stats }], 4, random)
  world = throwBall(world, { x: 0, y: 0.6 }, () => false)
  let kicks = 0
  for (let tick = 0; tick < 6_000; tick += 1) {
    world = playOneTick(world, null, random)
    if (world.players[0]!.task.kind === 'kick') kicks += 1
  }
  expect(kicks > 0).toBe(true)
})

test('a buddy keeps its new size', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
  await pane.press({ key: 'size' })
  await settle(clock)
  expect((JSON.parse(files['friends/pip-pip-1/identity.json']!) as Identity).size).toBe('tiny')
  expect((JSON.parse(files['identity.json']!) as Identity).size).toBeUndefined()

  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  await pane.unmount()
  const cell = await $.ui.mount(CELL)
  await cell.advance(1_500)
  await settle(clock)
  await cell.advance(300)
  expect(new Set((await cell.findAll({ type: 'Text', in: 'pet' })).filter(({ props }) => (props as { wrap?: string }).wrap === 'truncate')).size).toBe(6)
  await cell.unmount()
})

test('a prompt with only the name and a wish is a wish, and work for Claude is not', () => {
  const wishes = {
    'Mochi hide': 'hide', 'please hide, mochi!': 'hide', 'Mochi go away': 'hide', 'can you hide yourself Mochi?': 'hide',
    'Mochi cameback': 'show', 'mochi come back please': 'show', 'Mochi, comeback': 'show',
    'Mochi bigger': 'grow', 'make Mochi a bit smaller': 'shrink', 'set Mochi size to small': 'small', 'Mochi be TINY': 'tiny',
    'Mochi, hide the sidebar': null, 'Mochi, make the button bigger': null, 'Mochi, you are so big': null, 'Mochi': null, 'Mochi, how are you?': null,
  }
  for (const [prompt, wish] of Object.entries(wishes)) expect(`${prompt}: ${wishIn(prompt, 'Mochi')}`).toBe(`${prompt}: ${wish}`)
})

test('a buddy hides and comes back, by prompt and by command', async ($, on) => {
  const { clock, submitted, asked, stored, opened } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  const isShown = async () => (await cell.find({ type: 'Text', text: /^Mochi$/ })) !== undefined
  const run = async (args: string) => {
    await $.command.run({ command: 'better-buddy', args } as never)
    await settle(clock)
  }
  const write = async (text: string) => {
    await $.prompt.submit(typed(text)).catch(() => undefined)
    await settle(clock)
  }
  expect(await isShown()).toBe(true)

  await write('Mochi hide')
  expect(await isShown()).toBe(false)
  expect(stored.get('isHidden')).toBe(true)
  await $.session.start(begin)
  await settle(clock)
  expect(await isShown()).toBe(false)

  await write('Mochi, where is my semicolon?')
  expect(submitted).toEqual(['Mochi, where is my semicolon?'])
  expect(asked.length).toBe(0)

  await write('mochi cameback')
  expect(await isShown()).toBe(true)
  await run('hide')
  expect(await isShown()).toBe(false)
  await run('show')
  expect(await isShown()).toBe(true)
  expect(submitted.length).toBe(1)
  expect(opened.length).toBe(0)
  await cell.unmount()
})

type BoxEvents = { change: (e: { text: string; cursor: number; origin: { kind: 'engine' } }) => Promise<unknown> }

test('a granted wish does not stay in the message box, and another draft does', async ($, on) => {
  const { clock } = setUp(on, hatched())
  const fills: string[] = []
  on('prompt.change', (_, e) => ({ text: e.text }))
  on('prompt.fill', (_, e) => {
    fills.push(e.text)
    return { isFilled: true }
  })
  const putBack = async (text: string) => {
    await ($.prompt as unknown as BoxEvents).change({ text, cursor: text.length, origin: { kind: 'engine' } })
    await settle(clock)
  }
  await $.session.start(begin)
  await settle(clock)

  await putBack('Mochi hide')
  await $.prompt.submit(typed('Mochi hide')).catch(() => undefined)
  await putBack('a different draft')
  expect(fills).toEqual([])
  await putBack('Mochi hide')
  expect(fills).toEqual([''])
})

test('a prompt or the command changes the size of a buddy', async ($, on) => {
  const { clock, files, submitted } = setUp(on, withPip())
  await $.session.start(begin)
  await settle(clock)
  const sizeIn = (file: string) => (JSON.parse(files[file]!) as Identity).size

  await $.prompt.submit(typed('Mochi smaller please')).catch(() => undefined)
  expect(sizeIn('identity.json')).toBe('medium')
  await $.command.run({ command: 'better-buddy', args: 'tiny' } as never)
  expect(sizeIn('identity.json')).toBe('tiny')
  await $.prompt.submit(typed('make Pip small')).catch(() => undefined)
  expect(sizeIn('friends/pip-pip-1/identity.json')).toBe('small')
  expect(sizeIn('identity.json')).toBe('tiny')
  expect(submitted.length).toBe(0)
})

test('with no buddy, a wish does not start an egg', async ($, on) => {
  const { clock, spawned } = setUp(on, {})
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: 'hide' } as never)
  await settle(clock)
  expect(spawned.length).toBe(0)
})

test('the export writes one GLB file and one STL file', async ($, on) => {
  const { clock, files } = setUp(on, hatched())
  const pane = await openPlaygroundPane($, clock)
  await pane.press({ key: 'export' })
  await settle(clock)
  const saved = Object.keys(files).filter(name => name.includes('Downloads/mochi-'))
  expect(saved.map(name => name.split('.').at(-1)).toSorted()).toEqual(['glb', 'stl'])
  expect(await pane.find({ type: 'Text', text: /Saved ~\/Downloads\/mochi-/ })).toBeDefined()
  await pane.unmount()
})

test('the GLB and STL files are well formed', () => {
  const glb = buildGlb('Mochi', DUMPLING)
  const view = new DataView(glb.buffer as ArrayBuffer)
  const jsonBytes = view.getUint32(12, true)
  const scene = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + jsonBytes)))
  expect(view.getUint32(8, true)).toBe(glb.length)
  expect(scene.meshes.length).toBe(DUMPLING.parts.length)
  expect(scene.buffers[0].byteLength).toBe(glb.length - 28 - jsonBytes)

  const stl = buildStl(DUMPLING)
  expect(stl.length).toBe(84 + new DataView(stl.buffer as ArrayBuffer).getUint32(80, true) * 50)
})

test('buddies play everywhere, stay on the playground, and the void takes one away', () => {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const guests = ['a', 'b', 'c', 'd'].map(id => ({ id, stats: MOCHI.stats }))
  const kinds = new Set<string>()
  let world = welcomeGuests(openPlayground(4), guests, 4, random)

  for (let tick = 0; tick < 6_000; tick += 1) {
    world = playOneTick(world, null, random)
    for (const { x, y, z, task } of world.players) {
      kinds.add(task.kind === 'ride' ? task.station : task.kind)
      expect(Math.abs(x) <= 4.01 && y >= 0 && y <= 1 && z >= 0 && z < 3).toBe(true)
    }
  }
  expect([...kinds].toSorted()).toEqual(['chase', 'flee', 'go', 'kick', 'meet', 'nap', 'rest', 'slide', 'swing'])

  world = welcomeGuests(sendToVoid(world, 'a', 'Bye!'), guests.slice(1), 4, random)
  expect(world.players.length).toBe(4)
  for (let tick = 0; tick < VANISH_TICKS; tick += 1) world = playOneTick(world, null, random)
  expect(welcomeGuests(world, guests.slice(1), 4, random).players.map(({ id }) => id)).toEqual(['b', 'c', 'd'])
})

test('buddies walk around each other and do not walk for ever', () => {
  let seed = 5
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const guests = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, stats: MOCHI.stats }))
  const walked = new Map<string, number>()
  let world = welcomeGuests(openPlayground(4.25), guests, 4.25, random)
  let pairs = 0
  let mixedPairs = 0

  for (let tick = 0; tick < 5_000; tick += 1) {
    world = playOneTick(world, null, random)
    for (const { id, task } of world.players) walked.set(id, task.kind === 'go' ? (walked.get(id) ?? 0) + 1 : 0)
    expect(Math.max(...walked.values()) < 400).toBe(true)

    const onFoot = world.players.filter(({ task }) => task.kind !== 'ride')
    onFoot.forEach((one, at) => onFoot.slice(at + 1).forEach(other => {
      pairs += 1
      if (Math.hypot(one.x - other.x, (one.y - other.y) * 3.75) < 0.6) mixedPairs += 1
    }))
  }
  expect(mixedPairs / pairs < 0.005).toBe(true)
})

test('a cell shows an edge at one eighth of its height, with or without a background', () => {
  const [red, blue] = [0xf00000, 0x0000f0]
  const cellOf = (paintAt: (x: number, y: number) => number) =>
    toCell(Int32Array.from({ length: SAMPLES.x * SAMPLES.y }, (_, at) => paintAt(at % SAMPLES.x, Math.floor(at / SAMPLES.x))), SAMPLES.x, 0)

  expect(cellOf(() => EMPTY)).toEqual({ text: ' ', ink: EMPTY, paper: EMPTY })
  expect(cellOf(() => red)).toEqual({ text: '█', ink: red, paper: EMPTY })
  expect(cellOf((_, y) => (y >= 5 ? red : EMPTY))).toEqual({ text: '▃', ink: red, paper: EMPTY })
  expect(cellOf((_, y) => (y >= 5 ? red : blue))).toEqual({ text: '▃', ink: red, paper: blue })
  expect(cellOf((_, y) => (y < 3 ? red : blue))).toEqual({ text: '▅', ink: blue, paper: red })
  expect(cellOf(x => (x < 1 ? red : blue))).toEqual({ text: '▎', ink: red, paper: blue })
  expect(cellOf((x, y) => (x < 2 && y < 4 ? red : EMPTY))).toEqual({ text: '▘', ink: red, paper: EMPTY })
})

const DESKTOP_CELL = { ...CELL, surface: 'desktop' } as unknown as typeof CELL
const DESKTOP_PANE = { ...PANE, surface: 'desktop' } as unknown as typeof CELL
const PROBE_MS = 600

test('a terminal that can draw pictures shows the buddy in real pixels, and a click still pets it', async ($, on) => {
  const { clock, terminal, pictures } = setUp(on, hatched())
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  await clock.advance(9_000)
  const ui = await $.ui.mount(CELL)
  await ui.advance(200)
  expect((await ui.findAll({ type: 'Text', in: 'pet' })).length > 30).toBe(true)

  await clock.advance(PROBE_MS)
  await settle(clock)
  await ui.advance(400)
  await settle(clock)
  expect((await ui.findAll({ type: 'Text', in: 'pet' })).length).toBe(0)
  expect(await ui.find({ type: 'Image' })).toBeDefined()
  expect(pictures.filter(({ key }) => key === 'pet-picture').length > 0).toBe(true)

  await ui.pointer({ type: 'down', x: 12, y: 5, button: 'left' })
  await settle(clock)
  expect(await ui.find({ type: 'Text', text: /nice|More|favorite/ })).toBeDefined()
  const boxes = (await ui.findAll({ type: 'Box' })) as unknown as { props: { borderStyle?: string; right?: number } }[]
  const bubble = boxes.find(({ props }) => props.borderStyle === 'round')
  const image = (await ui.find({ type: 'Image' })) as unknown as { props: { columns: number } }
  expect(bubble!.props.right! >= image.props.columns).toBe(true)

  terminal.canDrawPictures = false
  await ui.advance(400)
  await settle(clock)
  await ui.advance(400)
  expect((await ui.findAll({ type: 'Text', in: 'pet' })).length > 30).toBe(true)
  await ui.unmount()
})

test('a terminal without pictures keeps the block characters, and the plugin stops its questions', async ($, on) => {
  const { clock, pictures } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(CELL)
  await clock.advance(10_000)
  await settle(clock)
  const asked = pictures.length
  await clock.advance(10_000)
  await ui.advance(200)

  expect(asked > 0).toBe(true)
  expect(pictures.length).toBe(asked)
  expect(await ui.find({ type: 'Image' })).toBeUndefined()
  expect((await ui.findAll({ type: 'Text', in: 'pet' })).length > 30).toBe(true)
  await ui.unmount()
})

test('the desktop app draws the buddy with colored boxes, beside the prompt and in the pane', async ($, on) => {
  const { clock } = setUp(on, hatched())
  await $.session.start(begin)
  await settle(clock)
  const ui = await $.ui.mount(DESKTOP_CELL)
  await ui.advance(400)
  const boxes = await ui.findAll({ type: 'Box', in: 'pet' })
  expect(boxes.length > 100 && boxes.length <= MOST_TILES + 20).toBe(true)
  expect(await ui.find({ type: 'Text', in: 'pet', text: /[▀▄█▌]/ })).toBeUndefined()
  await ui.unmount()

  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(DESKTOP_PANE)
  await pane.advance(400)
  expect((await pane.findAll({ type: 'Box', in: 'stage' })).length > 100).toBe(true)
  await pane.unmount()
})

const buildCrackingEggParts = (element: Identity['element'] | null) => unpackModel(buildCrackingEgg(element ?? null))
const DESKTOP_BAND = { ...BAND, surface: 'desktop' } as unknown as typeof CELL
type Clock = Parameters<typeof settle>[0]
type Drawn = { findAll: (query: { type: 'Image' }) => Promise<unknown[]> }
const findPictures = async (clock: Clock) => {
  await clock.advance(PROBE_MS)
  await settle(clock)
}
const parkIn = async (pane: { findAll: (query: { type: 'Image' }) => Promise<unknown[]> }) => ((await pane.findAll({ type: 'Image' })) as { props: { source: { png?: string } } }[]).find(({ props }) => props.source.png)
const sourceIn = async (ui: Drawn) => ((await ui.findAll({ type: 'Image' })) as { props: { source: { rgba: string; width: number } } }[]).find(({ props }) => props.source.rgba)?.props.source

test('with pictures, an egg that grows shows beside the prompt', async ($, on) => {
  const { clock, terminal } = setUp(on, { 'egg/identity.json': JSON.stringify({ ...MOCHI, id: 'nori-1', name: 'Nori' }) })
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await findPictures(clock)
  expect((await sourceIn(cell))!.width > 1).toBe(true)
  await cell.unmount()
})

test('with pictures, the pane shows each buddy, the egg and the gift', async ($, on) => {
  const { clock, terminal } = setUp(on, { ...withPip(), 'egg/identity.json': JSON.stringify({ ...MOCHI, id: 'nori-1', name: 'Nori' }) })
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await findPictures(clock)
  await cell.unmount()
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  for (let step = 0; step < 5; step += 1) {
    expect((await sourceIn(pane))!.width > 1).toBe(true)
    await pane.key({ key: 'right', in: 'pad' })
    await settle(clock)
  }
  await pane.unmount()
})

test('with pictures, a new car color changes the portrait at once', async ($, on) => {
  const car: Identity = { ...rollIdentity(() => 0, 0, 'gift'), name: 'Turbo' }
  const { clock, terminal } = setUp(on, { 'identity.json': JSON.stringify(car), 'model.json': JSON.stringify(buildCar(car)) })
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await findPictures(clock)
  await cell.unmount()
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  const before = await sourceIn(pane)
  await pane.key({ key: 'c', in: 'pad' })
  await settle(clock)

  expect(before).toBeDefined()
  expect((await sourceIn(pane))!.rgba).not.toBe(before!.rgba)
  await pane.unmount()
})

test('with pictures, a ready egg stays closed on the first picture', async ($, on) => {
  const { clock, terminal, files } = setUp(on, { ...hatched(), 'egg/identity.json': JSON.stringify({ ...MOCHI, id: 'nori-1', name: 'Nori' }) })
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await findPictures(clock)
  await cell.unmount()
  const model = { ...DUMPLING, id: 'hatchling' }
  files['egg/model.json'] = JSON.stringify(model)
  await clock.advance(2_100)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  const first = (await pane.find({ type: 'Image' })) as unknown as { props: { source: { rgba: string }; columns: number; rows: number } }
  const situation: Situation = { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats: MOCHI.stats, kind: 'creature' }
  const { source, columns, rows } = first.props
  const parts = unpackModel(model)
  const closed = hatchScene(startAct(newborn(), 'crack'), situation, MOCHI.element ?? null, MOCHI.rarity, buildCrackingEggParts(MOCHI.element ?? null), parts)

  expect(source.rgba).toBe(paintPicture(closed, { columns, rows }).rgba)
  await pane.unmount()
})

test('with pictures, the playground moves in real pixels, and a name that the pixel font does not have keeps the blocks', async ($, on) => {
  const { clock, terminal, pictures, blits } = setUp(on, withPip())
  terminal.canDrawPictures = true
  await $.session.start(begin)
  await settle(clock)
  const cell = await $.ui.mount(CELL)
  await findPictures(clock)
  await cell.unmount()
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)
  await clock.advance(1_000)
  const frames = pictures.filter(({ key }) => key === 'park-picture')
  expect(await parkIn(pane)).toBeDefined()
  expect(new Set(frames.map(({ png }) => png)).size > 2).toBe(true)
  expect(blits.length).toBe(0)

  await pane.key({ key: 'r', in: 'pad' })
  await settle(clock)
  await pane.input({ key: 'name', text: 'Мочи' })
  await settle(clock)
  await clock.advance(1_000)
  expect(await parkIn(pane)).toBeUndefined()
  expect(blits.length > 2).toBe(true)
  await pane.unmount()
})

test('the pixel font has the usual letters, and a PNG has the correct size and checksums', () => {
  for (const text of ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', "0123456789 '-!?.,+", '♥ Çiçək ▼', '+ New egg']) expect(canWrite(text)).toBe(true)
  expect(canWrite('Мочи')).toBe(false)
  const png = encodePng(new Int32Array(24).fill(0x102030), 6)
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  expect([png[19], png[23]]).toEqual([6, 4])
  expect([...png.subarray(-4)]).toEqual([0xae, 0x42, 0x60, 0x82])
})

test('on the desktop, a ready egg shows and its button opens it', async ($, on) => {
  const { clock, opened } = setUp(on, { ...hatched(), 'egg/identity.json': JSON.stringify({ ...MOCHI, id: 'nori-1', name: 'Nori' }), 'egg/model.json': JSON.stringify(DUMPLING) })
  await $.session.start(begin)
  await settle(clock)
  await clock.advance(2_100)
  await settle(clock)
  const band = await $.ui.mount(DESKTOP_BAND)
  expect((await band.findAll({ type: 'Box' })).length > 50).toBe(true)
  await band.press({ key: 'open-egg' })
  await settle(clock)
  expect(opened.length).toBe(1)
  await band.unmount()
})

test('each body fits the limits of a picture and of the desktop tree, and each sign has a picture', () => {
  const situation: Situation = { isWorking: false, isTyping: false, isTalking: false, pointer: null, stats: MOCHI.stats }
  const looks = [DUMPLING, buildMuse(MOCHI), buildImp(MOCHI), buildCar({ id: '1', species: 'suv', paint: 'red' })].map(unpackModel)
  for (const parts of looks) {
    const place = placeParts(newborn(), situation)(parts)
    for (const rows of [6, 12, 28]) {
      const size = { rows, columns: Math.round(rows * 2.17) }
      const tiles = tileParts(parts, place, size)
      expect(tiles.length > 50 && tiles.length <= MOST_TILES).toBe(true)
      expect(JSON.stringify(tiles.map(tile => ({ type: 'Box', props: { position: 'absolute', ...tile } }))).length < 100_000).toBe(true)
      const { rgba, width, height } = paintPicture({ parts, place, glyphs: [] }, size, { width: 18, height: 40 })
      expect(atob(rgba).length).toBe(width * height * 4)
      expect(width * height < 92_000).toBe(true)
    }
  }
  for (const text of [...Object.values(ELEMENTS).map(({ glyph }) => glyph), 'z', '♥', '♪', '!', '?', '⋈', '×', '✦', '·']) expect(hasSign(text)).toBe(true)
})

test('the playground never needs more color pairs than the terminal can keep', () => {
  let seed = 3
  const randomColor = () => (seed = (seed * 16807) % 2147483647) & 0xffffff
  const pairs = new Set<string>()
  const texts = ['█', '▀', '▌', '▛', 'M']

  for (let at = 0; at < 4_000; at += 1) {
    const { ink, paper } = limitColors({ text: texts[at % texts.length]!, ink: randomColor(), paper: randomColor() })
    pairs.add(`${ink} ${paper}`)
  }
  expect(pairs.size > 500 && pairs.size <= 1_024).toBe(true)
})

test('a thrown ball always gets a catcher, and it comes back to the user', () => {
  let seed = 21
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const guests = ['a', 'b', 'c', 'd'].map(id => ({ id, stats: MOCHI.stats }))
  let world = welcomeGuests(openPlayground(4), guests, 4, random)

  for (let round = 0; round < 40; round += 1) {
    const isForOne = round % 2 === 0
    const target = isForOne ? world.players[round % 4]! : { x: random() * 7 - 3.5, y: 0.3 + random() * 0.7 }
    world = throwBall(world, target, isForOne ? ({ id }) => id === (target as { id: string }).id : isAwakeOnLawn)
    const isAnyoneCalled = world.players.some(({ task }) => task.kind === 'fetch')
    let catcherId: string | null = null
    for (let tick = 0; tick < 160 && !catcherId; tick += 1) {
      world = playOneTick(world, null, random)
      catcherId = world.news.find(({ kind }) => kind === 'catch')?.playerId ?? null
    }
    expect((catcherId !== null) === isAnyoneCalled).toBe(true)
    if (isForOne) expect(catcherId).toBe((target as { id: string }).id)
    for (let tick = 0; tick < 13; tick += 1) world = playOneTick(world, null, random)
    if (catcherId) expect(world.ball.y > 0.9).toBe(true)
    for (let tick = 0; tick < 60; tick += 1) world = playOneTick(world, null, random)
  }
})

test('a shaken apple falls, exactly one buddy eats it, and it grows again', () => {
  let seed = 9
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const guests = ['a', 'b', 'c'].map(id => ({ id, stats: MOCHI.stats }))
  let world = welcomeGuests(openPlayground(4), guests, 4, random)
  expect(shakeAppleNear(world, 2, 0)).toBe(null)

  for (const { x, z } of world.apples) world = shakeAppleNear(world, x, z)!
  expect(world.apples.every(({ place }) => place === 'grass')).toBe(true)
  let meals = 0
  for (let tick = 0; tick < 400; tick += 1) {
    world = playOneTick(world, null, random)
    meals += world.news.filter(({ kind }) => kind === 'eat').length
  }
  expect(meals).toBe(3)
  for (let tick = 0; tick < 320; tick += 1) world = playOneTick(world, null, random)
  expect(world.apples.every(({ place }) => place === 'tree')).toBe(true)
})

test('a buddy that leaves becomes ash from the edge inward, until nothing is left', () => {
  const picture = { columns: 6, rows: 6, fine: SAMPLES, samples: new Int32Array(24 * 48).map((_, at) => (at % 24 > 1 && at % 24 < 22 && at >= 24 * 4 && at < 24 * 44 ? 0x2fc9a8 : EMPTY)) }
  const solidAt = (tick: number) => burnAway(picture, tick).filter(paint => paint !== EMPTY).length
  const flakesAt = (tick: number) => {
    let flakes = 0
    scatterAshes(picture, tick, () => (flakes += 1))
    return flakes
  }
  const solids = Array.from({ length: ASH_TICKS + 1 }, (_, tick) => solidAt(tick))

  expect(solids[0]).toBe(800)
  expect(solids.every((solid, tick) => tick === 0 || solid <= solids[tick - 1]!)).toBe(true)
  expect(solids[ASH_TICKS]).toBe(0)
  expect(flakesAt(ASH_TICKS / 2) > 30).toBe(true)
  expect(flakesAt(ASH_TICKS)).toBe(0)
  const half = burnAway(picture, 18)
  expect(half[24 * 24 + 11]).not.toBe(EMPTY)
  expect(half[24 * 24 + 21]).toBe(EMPTY)
})

test('a buddy says goodbye on the playground before it leaves', async ($, on) => {
  const { clock } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  for (const key of ['right', 'v', 'y']) {
    await pane.key({ key, in: 'pad' })
    await settle(clock)
  }
  expect(await wordsOnPlayground(pane)).toMatch(/Goodbye!|Bye!/)
  expect(await pane.find({ type: 'Text', text: /^Goodbye, Pip\.$/ })).toBeDefined()
  await pane.unmount()
})

test('a screen update during the goodbye does not skip the void animation', async ($, on) => {
  const { clock, disk } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await clock.advance(7_900)
  expect(await pane.find({ type: 'Text', text: /^“.+”$/ })).toBeDefined()
  await pane.key({ key: 'v', in: 'pad' })
  await settle(clock)

  let finishReading = () => {}
  disk.onForget = () => {
    disk.beforeRead = new Promise(resolve => (finishReading = resolve))
  }
  await pane.key({ key: 'y', in: 'pad' })
  await settle(clock)
  await clock.advance(200)
  expect(await pane.find({ type: 'Text', text: /^“.+”$/ })).toBeUndefined()
  finishReading()
  await settle(clock)

  expect(await wordsOnPlayground(pane)).toMatch(/Goodbye!|Bye!/)
  await pane.unmount()
})

test('only the eggs and the bodies of rare and legendary buddies shine', () => {
  const life = { ...startAct(newborn(), 'crack'), actTick: 34 }
  const egg = unpackModel(buildCrackingEgg('water'))
  const buddy = unpackModel(DUMPLING)
  const partsOf = (rarity: Rarity) => hatchScene(life, CALM, 'water', rarity, egg, buddy).parts.length

  expect(partsOf('uncommon')).toBe(partsOf('common'))
  expect(partsOf('rare') > partsOf('common')).toBe(true)
  expect(partsOf('legendary') > partsOf('rare')).toBe(true)
  expect(sparksAround(shineOf('common'), 5)).toEqual([])
  expect(sparksAround(shineOf('legendary'), 5).length > sparksAround(shineOf('rare'), 5).length).toBe(true)
})

const PALETTE = { main: ['#111111', '#222222'], soft: ['#121212', '#232323'], second: '#333333', accent: '#444444', light: '#555555' }
const NATURAL = { main: ['#991111', '#992222'], soft: ['#991212', '#992323'], second: '#993333', accent: '#994444', light: '#995555' }
const TEST_STYLE = { legendaryGold: '#777700', naturalPalettes: Object.fromEntries(SPECIES_NAMES.map(species => [species, NATURAL])), palettes: Object.fromEntries(ELEMENT_NAMES.map(element => [element, PALETTE])), shared: { eye: '#666666', shine: '#777777', blush: '#888888' }, irises: ['#676767', '#686868'] }

test('each animal has a template that works with each element', () => {
  expect(SPECIES.map(([name]) => name).toSorted()).toEqual(SPECIES_NAMES.toSorted())

  for (const species of [...SPECIES_NAMES, 'moon cat']) {
    for (const element of ELEMENT_NAMES) {
      const parts = designBuddy({ id: 'a1b2c3d4', species, element }, TEST_STYLE)!
      const names = parts.map(({ name }) => name)
      expect(['body', 'head', 'eye_left', 'eye_right'].every(name => names.includes(name))).toBe(true)
      expect(names.filter(name => /_mark$/.test(name)).length).toBe(1)
      expect(new Set(names).size).toBe(names.length)
      expect(parts.every(({ color, shapes }) => /^#\d{6}$/.test(color) && shapes.length > 0 && !shapes.join().includes('NaN'))).toBe(true)
    }
  }
  expect(designBuddy({ id: '1', species: 'chair', element: 'fire' }, TEST_STYLE)).toBe(null)
})

test('a simplified body stays closed and round, and hidden parts use few triangles', () => {
  const cornersOf = (radius: number) => {
    const { positions, triangles } = unpackModel({ version: 1, id: 'ball', unit: 1000, parts: [blob('body', '#ffffff', [0, 0, 0], [radius, radius, radius])] })[0]!

    return [...triangles].map(index => [...positions.slice(index * 3, index * 3 + 3)])
  }
  const [large, small] = [cornersOf(0.5), cornersOf(0.3)].map(corners => ({ mesh: weld(corners), weight: 1 }))
  const [outside, hidden] = createSimplifier([large!, small!])(400) as [SimpleMesh, SimpleMesh]
  const edges = new Map<string, number>()
  outside.triangles.forEach((from, at) => {
    const to = outside.triangles[at % 3 === 2 ? at - 2 : at + 1]!
    const key = [from, to].toSorted((a, b) => a - b).join()
    edges.set(key, (edges.get(key) ?? 0) + 1)
  })

  expect((outside.triangles.length + hidden.triangles.length) / 3 <= 400).toBe(true)
  expect([...edges.values()].every(uses => uses === 2)).toBe(true)
  expect(outside.vertices.every(point => Math.abs(Math.hypot(...point) - 0.5) < 0.03)).toBe(true)
  expect(hidden.triangles.length < outside.triangles.length / 2).toBe(true)
})

test('the rarity sets the colors of an animal, and the mark always shows the element', () => {
  const colorsOf = (species: string, rarity: Rarity) => {
    const parts = designBuddy({ id: 'a1b2c3d4', species, element: 'fire', rarity }, TEST_STYLE)!

    return { body: parts.find(({ name }) => name === 'body')!.color, all: parts.map(({ color }) => color), mark: parts.find(({ name }) => name.endsWith('_mark'))!.color }
  }

  for (const species of [...SPECIES_NAMES, 'moon cat']) {
    expect(NATURAL.main.includes(colorsOf(species, 'common').body)).toBe(true)
    expect(NATURAL.main.includes(colorsOf(species, 'uncommon').body)).toBe(true)
    expect(PALETTE.main.includes(colorsOf(species, 'rare').body)).toBe(true)
    expect(PALETTE.main.includes(colorsOf(species, 'legendary').body)).toBe(true)
    expect(colorsOf(species, 'common').mark).toBe(PALETTE.accent)
  }
  expect(colorsOf('fox kit', 'common').all.includes(NATURAL.second)).toBe(true)
  expect(colorsOf('fox kit', 'uncommon').all.includes(PALETTE.second)).toBe(true)
  expect(colorsOf('fox kit', 'legendary').all.includes(TEST_STYLE.legendaryGold)).toBe(true)
})

test('two buddies of one species are not equal, and one buddy is always the same', () => {
  const draw = (id: string) => JSON.stringify(designBuddy({ id, species: 'fox kit', element: 'fire' }, TEST_STYLE))

  expect(draw('00ff12aa')).toBe(draw('00ff12aa'))
  expect(draw('00ff12aa')).not.toBe(draw('71c3d2e4'))
})

test('the ball key makes the selected buddy catch, and the card counts it', async ($, on) => {
  const { clock } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.key({ key: 'b', in: 'pad' })
  await clock.advance(4_000)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /^Mochi caught the ball/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Catches: 1$/ })).toBeDefined()
  await clock.advance(9_000)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /caught the ball/ })).toBeUndefined()
  await pane.unmount()
})

test('a slow terminal gets fewer pictures, and the playground keeps its speed', async ($, on) => {
  const { clock, terminal, blits } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  const portrait = async () => JSON.stringify(await pane.findAll({ type: 'Text', in: `portrait-${MOCHI.id}` }))
  const countPortraits = async () => {
    const pictures = new Set<string>()
    for (let step = 0; step < 20; step += 1) {
      await pane.advance(100)
      pictures.add(await portrait())
    }

    return pictures.size
  }
  const usualPortraits = await countPortraits()

  terminal.blitMs = 250
  blits.length = 0
  await pane.key({ key: 'b', in: 'pad' })
  await clock.advance(4_000)
  await settle(clock)
  expect(blits.length <= 12).toBe(true)
  expect(await pane.find({ type: 'Text', text: /Catches: 1$/ })).toBeDefined()
  expect((await countPortraits()) < usualPortraits / 2).toBe(true)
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

const NEW_FIDGETS: readonly Act[] = ['sneeze', 'butterfly', 'doze']

test('it sneezes, watches a butterfly and almost sleeps beside the prompt, but not on the playground', () => {
  const fidgetsIn = (situation: Situation) => {
    const seen = new Set<Act | null>()
    for (let turn = 0; turn < 500; turn += 1) seen.add(liveOneTick({ ...newborn(), nextFidget: 0 }, situation).act)

    return NEW_FIDGETS.filter(act => seen.has(act))
  }

  expect(fidgetsIn(CALM)).toEqual(NEW_FIDGETS)
  expect(fidgetsIn({ ...CALM, isOnPlayground: true })).toEqual([])
})

test('each new idle move shows its signs in the picture and then stops', () => {
  const parts = unpackModel(DUMPLING)
  for (const act of NEW_FIDGETS) {
    let life = { ...startAct(newborn(), act), nextFidget: Infinity }
    let signs = 0
    for (let tick = 0; tick < ACT_TICKS[act]; tick += 1) {
      const glyphs = glyphsOf(life, 'fire')
      signs += glyphs.length
      expect(glyphs.every(({ x, y }) => x >= 0 && x < 1 && y >= 0 && y < 1)).toBe(true)
      expect(parts.map(placeParts(life, CALM)(parts)).flat().every(Number.isFinite)).toBe(true)
      life = liveOneTick(life, CALM)
    }
    expect(signs > 0).toBe(true)
    expect(life.act).toBe(null)
  }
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

test('a second pet beside the prompt keeps its place, and the buddy goes to the right of it', async ($, on) => {
  setUp(on, hatched())
  const orders: (readonly string[])[] = []
  on('ui.render', { component: 'BesidePromptList' }, (_, e) => {
    orders.push(e.props.plugins)
    return { type: 'engine', ref: 0 } as never
  })
  for (const plugins of [['better-buddy', 'buddy'], ['buddy', 'better-buddy'], ['buddy'], ['better-buddy']]) {
    await $.ui.render({ component: 'BesidePromptList', surface: 'terminal', props: { plugins } } as never)
  }
  expect(orders).toEqual([['buddy', 'better-buddy'], ['buddy', 'better-buddy'], ['buddy'], ['better-buddy']])
})

test('a calm buddy draws less often than an active one', () => {
  expect(ticksPerDrawing(startAct(newborn(), 'dance'), CALM)).toBe(1)
  expect(ticksPerDrawing(newborn(), { ...CALM, pointer: { x: 0.5, y: 0.5 } })).toBe(1)
  expect(ticksPerDrawing(newborn(), CALM)).toBe(2)
  expect(ticksPerDrawing({ ...newborn(), isAsleep: true }, CALM)).toBe(4)
})

test('names stay different, also with more buddies than names', () => {
  const taken: string[] = []
  for (let hatch = 0; hatch < 200; hatch += 1) taken.push(pickFreeName('Mochi', taken, Math.random))
  expect(new Set(taken.map(name => name.toLowerCase())).size).toBe(200)
})

test('a name is safe for files, for prompts and for the screen', () => {
  expect(cleanName('  Sir   Pip  ')).toBe('Sir Pip')
  expect(cleanName('../../Gülü*.json')).toBe('Gülüjson')
  expect(cleanName('a name that is much too long')?.length).toBe(16)
  for (const empty of ['', '   ', 'x', '***', "-'-"]) expect(cleanName(empty)).toBeNull()
})

test('a buddy keeps its new name in one place, and two buddies cannot have one name', async ($, on) => {
  const { clock, files } = setUp(on, withPip())
  const pane = await openPlaygroundPane($, clock)
  await pane.key({ key: 'right', in: 'pad' })
  await settle(clock)
  await pane.key({ key: 'r', in: 'pad' })
  await settle(clock)

  await pane.input({ key: 'name', text: 'mochi' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /You have a buddy with the name mochi/ })).toBeDefined()
  expect(nameIn(files['friends/pip-pip-1/identity.json'])).toBe('Pip')

  await pane.input({ key: 'name', text: 'Sir Pip' })
  await settle(clock)
  expect(nameIn(files['friends/pip-pip-1/identity.json'])).toBe('Sir Pip')
  expect(await wordsOnPlayground(pane)).toContain('Sir Pip')
  expect(await pane.find({ key: 'name' })).toBeUndefined()

  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  await pane.key({ key: 'left', in: 'pad' })
  await settle(clock)
  await pane.key({ key: 'return', in: 'pad' })
  await settle(clock)
  expect(nameIn(files['identity.json'])).toBe('Mochi')
  expect(Object.keys(files).filter(name => name.includes('pip-1/identity.json'))).toEqual(['friends/pip-pip-1/identity.json'])
  await pane.unmount()
})

test('a line from the model is short and clean', () => {
  expect(cleanLine('"Hello there."\nmore')).toBe('Hello there.')
  expect(cleanLine('-')).toBe(null)
  expect((cleanLine('word '.repeat(40)) ?? '').length <= 65).toBe(true)
})

const LARGEST_MESSAGE = 95_000

test('each car style has a body, eyes, pupils and four wheels that turn only while it drives', () => {
  expect(CARS.map(([style]) => style)).toEqual(['SUV', 'sedan', 'muscle car', 'sports car', 'Formula 1 car', 'retro car', 'cyber car', 'forklift'])
  for (const [species] of CARS) {
    const model = buildCar({ id: 'car', species, paint: 'blue' })
    const parts = unpackModel(model)
    const wheel = parts.find(({ joint }) => joint === 'wheel_fl')!
    const life = { ...newborn(), tick: 5 }
    const placeWheel = (isWorking: boolean, stride = 0) => placeParts(life, { ...CALM, kind: 'car', isWorking, stride })(parts)(wheel)

    expect(new Set(parts.map(({ joint }) => joint))).toEqual(new Set(['body', 'eye', 'pupil', 'wheel_fl', 'wheel_fr', 'wheel_bl', 'wheel_br']))
    expect(isPackedModel(model)).toBe(true)
    expect(placeWheel(true)[9]).not.toBe(placeWheel(false)[9])
    expect(placeWheel(false, 1)[9]).not.toBe(placeWheel(false)[9])
  }
})

test('only a car smokes: from the exhaust, from the tires and from the hood', () => {
  const parts = unpackModel(buildCar({ id: 'car', species: 'sedan', paint: 'blue' }))
  const puffsOf = (life: ReturnType<typeof newborn>, situation: Partial<Situation> = {}) => {
    const scene = placeWithSmoke(parts, life, { ...CALM, kind: 'car', ...situation })

    return scene.parts.slice(parts.length).map(part => ({ color: part.color.join(), height: scene.place(part)[11] }))
  }
  const acting = (act: Act) => ({ ...startAct(newborn(), act), actTick: 7 })
  const exhaust = puffsOf({ ...newborn(), tick: 7 }, { isWorking: true })

  expect(puffsOf(newborn())).toEqual([])
  expect(exhaust.length > 2).toBe(true)
  expect(puffsOf({ ...newborn(), tick: 7 }, { stride: 1 }).length).toBe(exhaust.length)
  expect(puffsOf(acting('joy')).length).toBe(8)
  expect(puffsOf(acting('startle')).every(({ height }) => height > 0.4)).toBe(true)
  expect(new Set([exhaust, puffsOf(acting('joy')), puffsOf(acting('startle'))].map(([puff]) => puff!.color)).size).toBe(3)
  expect(puffsOf(acting('joy'), { kind: 'creature' })).toEqual([])
})

test('the bodies that code builds are small enough for one message to the screen', () => {
  const bodies = [buildMuse(MOCHI), buildImp(MOCHI), ...CARS.map(([species]) => buildCar({ id: 'car', species }))]

  for (const body of bodies) expect(JSON.stringify(body).length < LARGEST_MESSAGE).toBe(true)
})

test('the keys change the color and the style of a car, and the files keep them', async ($, on) => {
  const car: Identity = { ...rollIdentity(() => 0, 0, 'gift'), name: 'Turbo' }
  const { clock, files } = setUp(on, { 'identity.json': JSON.stringify(car), 'model.json': JSON.stringify(buildCar(car)) })
  const pane = await openPlaygroundPane($, clock)
  const saved = () => JSON.parse(files['identity.json']!) as Identity
  expect([saved().paint, saved().species]).toEqual(['red', 'SUV'])

  await pane.key({ key: 'c', in: 'pad' })
  await settle(clock)
  await pane.press({ key: 'style' })
  await settle(clock)

  expect([saved().paint, saved().species]).toEqual(['orange', 'sedan'])
  expect(files['model.json']).toBe(JSON.stringify(buildCar(saved())))
  expect(await pane.find({ type: 'Text', text: /new look: orange sedan/ })).toBeDefined()

  for (let press = 1; press < CARS.length; press += 1) {
    await pane.key({ key: 't', in: 'pad' })
    await settle(clock)
  }
  expect(saved().species).toBe('SUV')
  await pane.unmount()
})

test('an animal has no color or style button', async ($, on) => {
  const { clock, files } = setUp(on, hatched())
  const pane = await openPlaygroundPane($, clock)
  const before = files['identity.json']
  await pane.key({ key: 'c', in: 'pad' })
  await pane.key({ key: 't', in: 'pad' })
  await settle(clock)

  expect(await pane.find({ type: 'Button', key: 'paint' })).toBeUndefined()
  expect(files['identity.json']).toBe(before)
  await pane.unmount()
})

for (const kind of ['muse', 'imp'] as const) test(`an egg can contain the ${kind}, and it opens at once without the hatcher`, async ($, on) => {
  const { clock, spawned, opened, disk, files } = setUp(on, {})
  disk.eggKind = kind
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)

  expect(spawned.length).toBe(0)
  expect(opened.length).toBe(1)
  expect('egg/model.json' in files).toBe(true)
})

test('an egg never contains a car, and a gift always does', () => {
  const rolls = Array.from({ length: 1_000 }, (_, at) => () => at / 1_000)

  expect(new Set(rolls.map(random => rollIdentity(random, 0).kind))).toEqual(new Set(['creature', 'muse', 'imp']))
  expect(new Set(rolls.map(random => rollIdentity(random, 0, 'gift').kind))).toEqual(new Set(['car']))
})

test('the gift box gives a car one time only, and it does not touch the egg that grows', async ($, on) => {
  const growingEgg = JSON.stringify({ ...rollIdentity(() => 0.2, 0), id: 'growing' })
  const { clock, spawned, files, stored } = setUp(on, { ...hatched(), 'egg/identity.json': growingEgg })
  const pane = await openPlaygroundPane($, clock)
  expect(await wordsOnPlayground(pane)).toContain('A gift!')

  await pane.key({ key: 'left', in: 'pad' })
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: /^A gift box$/ })).toBeDefined()
  await Promise.all([pane.key({ key: 'return', in: 'pad' }), pane.key({ key: 'return', in: 'pad' })])
  await settle(clock)

  const car = JSON.parse(files['identity.json']!) as Identity
  expect(car.kind).toBe('car')
  expect(stored.get('isGiftOpened')).toBe(true)
  expect(spawned.length).toBe(0)
  expect(files['egg/identity.json']).toBe(growingEgg)
  expect(Object.keys(files).filter(name => name.startsWith('friends/') && name.endsWith('identity.json')).length).toBe(1)

  await pane.advance(200)
  await settle(clock)
  await pane.advance(4_500)
  await settle(clock)
  expect(await pane.find({ type: 'Text', text: new RegExp(`${car.name} the`) })).toBeDefined()

  await pane.advance(3_000)
  await settle(clock)
  expect(await wordsOnPlayground(pane)).toContain(car.name)
  expect(await wordsOnPlayground(pane)).not.toContain('A gift!')
  expect(files['egg/identity.json']).toBe(growingEgg)
  await pane.unmount()
})

test('a car plays on the playground, and a taken car name becomes a different car name', async ($, on) => {
  const car = { ...rollIdentity(() => 0.5, 0, 'gift'), name: 'Turbo' }
  const { clock } = setUp(on, { 'identity.json': JSON.stringify(car), 'model.json': JSON.stringify(buildCar(car)) })
  await $.session.start(begin)
  await settle(clock)
  await $.command.run({ command: 'better-buddy', args: '' } as never)
  await settle(clock)
  const pane = await $.ui.mount(PANE)

  expect(await wordsOnPlayground(pane)).toContain('Turbo')
  expect(pickFreeName('Turbo', ['Turbo'], () => 0, 'car')).toBe('Bolt')
  await pane.unmount()
})

test('a car talks about roads, and an animal does not', () => {
  expect(KINDS.car.lines!.error).toContain(pickLine('error', { ...MOCHI, kind: 'car' })!)
  expect(KINDS.car.lines!.error).not.toContain(pickLine('error', MOCHI)!)
  expect(describeSelf({ ...MOCHI, kind: 'car' }, { pets: 0, turns: 0, catches: 0, apples: 0, lastSeenAt: 0 })).toContain('tiny living car')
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
  const [, answer] = await inventTalk($ as never, { ...MOCHI, kind: 'imp' }, { ...MOCHI, kind: 'muse' }, 0, false)

  expect(['Nobody pushes on Friday.', 'Tests are for professionals.', 'Out. Now.']).toContain(answer)
})

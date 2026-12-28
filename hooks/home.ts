import type { EngineInterface } from 'claude-code'

import type { Identity, PackedModel } from '../types'
import { buildGlb, buildStl, toBase64 } from './export'
import { isPackedModel } from './mesh'

export type Buddy = { identity: Identity; model: PackedModel }

const BESIDE_PROMPT = ''
const EGG = 'egg/'
const FRIENDS = 'friends'
const EGG_GROWTH_MS = 60_000
const BODY_TIMEOUT_MS = 60_000
const NO_NODE = 'it cannot start Node.js. Install Node.js 22 or later.'

async function homeOf($: EngineInterface) {
  return (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '.'
}

async function folderOf($: EngineInterface) {
  return `${await homeOf($)}/.claude/better-buddy`
}

async function isFile($: EngineInterface, path: string) {
  return $.fs.stat(path).then(() => true, () => false)
}

async function readJson($: EngineInterface, name: string): Promise<unknown> {
  const path = `${await folderOf($)}/${name}`

  return (await isFile($, path)) ? JSON.parse(await $.fs.read(path)) : null
}

async function readBuddy($: EngineInterface, place: string): Promise<Buddy | null> {
  const identity = (await readJson($, `${place}identity.json`)) as Identity | null
  const model = await readJson($, `${place}model.json`)

  return identity && isPackedModel(model) ? { identity, model } : null
}

async function writeBuddy($: EngineInterface, place: string, { identity, model }: Buddy) {
  const folder = await folderOf($)
  await $.fs.write(`${folder}/${place}model.json`, JSON.stringify(model))
  await writeIdentity($, place, identity)
}

async function writeIdentity($: EngineInterface, place: string, identity: Identity) {
  await $.fs.write(`${await folderOf($)}/${place}identity.json`, JSON.stringify(identity, null, 2))
}

async function removeBuddy($: EngineInterface, place: string) {
  const folder = await folderOf($)
  for (const path of [`${folder}/${place}identity.json`, `${folder}/${place}model.json`]) if (await isFile($, path)) await $.fs.remove(path)
}

const fileNameOf = ({ name, id }: Identity) => `${name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')}-${id}`

async function friendPlace($: EngineInterface, identity: Identity) {
  return (await placesOfFriend($, identity.id))[0] ?? `${FRIENDS}/${fileNameOf(identity)}/`
}

export async function readCurrentBuddy($: EngineInterface) {
  return readBuddy($, BESIDE_PROMPT)
}

export async function readReadyEgg($: EngineInterface) {
  const egg = await readBuddy($, EGG)
  if (!egg) return null

  const { kind = 'creature', bornAt } = egg.identity
  const isGrown = kind !== 'creature' || (await $.clock.now()) - bornAt >= EGG_GROWTH_MS

  return isGrown ? egg : null
}

export async function makeEggBody($: EngineInterface): Promise<string | null> {
  const script = `${$.plugin.root}/scripts/make-buddy.mjs`
  const work = await $.process.run(['node', script, `${await folderOf($)}/${EGG}`], { timeoutMs: BODY_TIMEOUT_MS }).catch(() => null)
  if (!work) return NO_NODE

  return work.exitCode === 0 ? null : work.stderr || 'its body is not complete.'
}

export async function readEggIdentity($: EngineInterface) {
  return (await readJson($, `${EGG}identity.json`)) as Identity | null
}

export async function writeEgg($: EngineInterface, identity: Identity) {
  await writeIdentity($, EGG, identity)
}

export async function writeEggModel($: EngineInterface, model: PackedModel) {
  await $.fs.write(`${await folderOf($)}/${EGG}model.json`, JSON.stringify(model))
}

export async function seatBuddy($: EngineInterface, buddy: Buddy) {
  const previous = await readCurrentBuddy($)
  if (previous) await writeBuddy($, await friendPlace($, previous.identity), previous)

  await writeBuddy($, BESIDE_PROMPT, buddy)
}

export async function seatHatchling($: EngineInterface, hatchling: Buddy) {
  await seatBuddy($, hatchling)
  await removeBuddy($, EGG)
}

async function friendFolders($: EngineInterface) {
  const path = `${await folderOf($)}/${FRIENDS}`
  const entries = await $.fs.list(path).catch(() => [])

  return entries.filter(({ kind }) => kind === 'dir').map(({ name }) => name)
}

export async function readAllBuddies($: EngineInterface): Promise<Buddy[]> {
  const current = await readCurrentBuddy($)
  const friends = await Promise.all((await friendFolders($)).map(name => readBuddy($, `${FRIENDS}/${name}/`).catch(() => null)))
  const known = new Map<string, Buddy>()

  for (const buddy of [current, ...friends]) if (buddy && !known.has(buddy.identity.id)) known.set(buddy.identity.id, buddy)

  return [...known.values()].toSorted((a, b) => a.identity.bornAt - b.identity.bornAt)
}

async function placesOfFriend($: EngineInterface, id: string) {
  return (await friendFolders($)).filter(name => name.endsWith(`-${id}`)).map(name => `${FRIENDS}/${name}/`)
}

async function placesOf($: EngineInterface, id: string) {
  const isBesidePrompt = (await readCurrentBuddy($))?.identity.id === id

  return [...(isBesidePrompt ? [BESIDE_PROMPT] : []), ...(await placesOfFriend($, id))]
}

export async function saveIdentity($: EngineInterface, identity: Identity) {
  for (const place of await placesOf($, identity.id)) await writeIdentity($, place, identity)
}

export async function saveBuddy($: EngineInterface, buddy: Buddy) {
  for (const place of await placesOf($, buddy.identity.id)) await writeBuddy($, place, buddy)
}

export async function banishBuddy($: EngineInterface, id: string): Promise<Buddy | null> {
  const current = await readCurrentBuddy($)
  const heir = (await readAllBuddies($)).filter(({ identity }) => identity.id !== id).at(-1) ?? null
  const isBesidePrompt = current?.identity.id === id

  if (isBesidePrompt) await (heir ? writeBuddy($, BESIDE_PROMPT, heir) : removeBuddy($, BESIDE_PROMPT))
  for (const place of await placesOfFriend($, id)) {
    await removeBuddy($, place)
    await $.fs.remove(`${await folderOf($)}/${place}`).catch(() => undefined)
  }

  return isBesidePrompt ? heir : current
}

export async function exportBuddy($: EngineInterface, { identity, model }: Buddy) {
  const file = `Downloads/${fileNameOf(identity)}`
  const path = `${await homeOf($)}/${file}`
  await $.fs.write(`${path}.glb`, { base64: toBase64(buildGlb(identity.name, model)) })
  await $.fs.write(`${path}.stl`, { base64: toBase64(buildStl(model)) })

  return `~/${file}`
}

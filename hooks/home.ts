import type { EngineInterface } from 'claude-code'

import type { Identity, PackedModel } from '../types'
import { isPackedModel } from './mesh'

export type Buddy = { identity: Identity; model: PackedModel }

const BESIDE_PROMPT = ''
const EGG = 'egg/'
const FRIENDS = 'friends'

async function folderOf($: EngineInterface) {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '.'

  return `${home}/.claude/better-buddy`
}

async function readJson($: EngineInterface, name: string): Promise<unknown> {
  const path = `${await folderOf($)}/${name}`
  const isThere = await $.fs.stat(path).then(() => true, () => false)

  return isThere ? JSON.parse(await $.fs.read(path)) : null
}

async function readBuddy($: EngineInterface, place: string): Promise<Buddy | null> {
  const identity = (await readJson($, `${place}identity.json`)) as Identity | null
  const model = await readJson($, `${place}model.json`)

  return identity && isPackedModel(model) ? { identity, model } : null
}

async function writeBuddy($: EngineInterface, place: string, { identity, model }: Buddy) {
  const folder = await folderOf($)
  await $.fs.write(`${folder}/${place}model.json`, JSON.stringify(model))
  await $.fs.write(`${folder}/${place}identity.json`, JSON.stringify(identity, null, 2))
}

const friendPlace = ({ name, id }: Identity) => `${FRIENDS}/${name.toLowerCase()}-${id}/`

export async function readCurrentBuddy($: EngineInterface) {
  return readBuddy($, BESIDE_PROMPT)
}

export async function readReadyEgg($: EngineInterface) {
  return readBuddy($, EGG)
}

export async function readEggIdentity($: EngineInterface) {
  return (await readJson($, `${EGG}identity.json`)) as Identity | null
}

export async function writeEgg($: EngineInterface, identity: Identity) {
  await $.fs.write(`${await folderOf($)}/${EGG}identity.json`, JSON.stringify(identity, null, 2))
}

export async function writeEggModel($: EngineInterface, model: PackedModel) {
  await $.fs.write(`${await folderOf($)}/${EGG}model.json`, JSON.stringify(model))
}

async function removeEgg($: EngineInterface) {
  const folder = await folderOf($)
  await $.fs.remove(`${folder}/${EGG}identity.json`)
  await $.fs.remove(`${folder}/${EGG}model.json`)
}

export async function seatBuddy($: EngineInterface, buddy: Buddy) {
  const previous = await readCurrentBuddy($)
  if (previous) await writeBuddy($, friendPlace(previous.identity), previous)

  await writeBuddy($, BESIDE_PROMPT, buddy)
}

export async function seatHatchling($: EngineInterface, hatchling: Buddy) {
  await seatBuddy($, hatchling)
  await removeEgg($)
}

async function friendFolders($: EngineInterface) {
  const path = `${await folderOf($)}/${FRIENDS}`
  const entries = await $.fs.list(path).catch(() => [])

  return entries.filter(({ kind }) => kind === 'dir').map(({ name }) => name)
}

export async function readAllBuddies($: EngineInterface): Promise<Buddy[]> {
  const current = await readCurrentBuddy($)
  const friends = await Promise.all((await friendFolders($)).map(name => readBuddy($, `${FRIENDS}/${name}/`)))
  const known = new Map<string, Buddy>()

  for (const buddy of [current, ...friends]) if (buddy && !known.has(buddy.identity.id)) known.set(buddy.identity.id, buddy)

  return [...known.values()].toSorted((a, b) => a.identity.bornAt - b.identity.bornAt)
}

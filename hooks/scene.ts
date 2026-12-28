import { glyphsOf } from './behavior'
import type { Life, Situation } from './behavior'
import { buildCar } from './car'
import { buildGift, buildOpeningGift } from './gift'
import { hatchScene } from './hatching'
import { buildCrackingEgg, buildEgg, unpackModel } from './mesh'
import type { Part } from './mesh'
import type { PackedModel } from '../types'
import type { PetProps } from './pet'
import { placeWithSmoke } from './smoke'

type Wrapping = Pick<PetProps, 'kind' | 'element'>

const unpacked = new Map<string, Part[]>()

const unpackOnce = (key: string, build: () => PackedModel) => {
  const parts = unpacked.get(key) ?? unpackModel(build())
  unpacked.set(key, parts)

  return parts
}

const closedOf = ({ kind, element }: Wrapping) => (kind === 'car' ? unpackOnce('gift', buildGift) : unpackOnce(`${element} egg`, () => buildEgg(element)))
const openingOf = ({ kind, element }: Wrapping) => (kind === 'car' ? unpackOnce('opening gift', buildOpeningGift) : unpackOnce(`${element} cracking egg`, () => buildCrackingEgg(element)))

export const bodyPartsOf = ({ buddyId, model, isEgg, element, kind, car }: PetProps) => {
  if (isEgg) return closedOf({ kind, element })
  if (car) return unpackOnce(`${car.paint} ${car.species}`, () => buildCar({ id: buddyId, ...car }))

  return model ? unpackOnce(buddyId, () => model) : unpacked.get(buddyId)
}

export const sceneOf = (life: Life, situation: Situation, { isEgg, element, kind, rarity }: PetProps, parts: readonly Part[]) => {
  if (!isEgg && life.act === 'crack') return hatchScene(life, situation, element, rarity, openingOf({ kind, element }), parts)

  return { ...placeWithSmoke(parts, life, situation), glyphs: glyphsOf(life, element) }
}

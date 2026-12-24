import type { Identity, Kind, Rarity } from '../types'
import { CARS, PAINT_NAMES } from './car'
import { IMPS, MUSES } from './characters'
import { ELEMENT_NAMES, ELEMENTS } from './elements'

export const SPECIES = [
  ['baby dragon', 'a chubby baby dragon with tiny wings, two small horns and a round belly'],
  ['baby yeti', 'a small yeti with shaggy cheeks, tiny horns, long arms and large feet'],
  ['bear cub', 'a round bear cub with small round ears and a soft muzzle'],
  ['panda', 'a calm panda with dark eye patches, round ears and dark paws'],
  ['red panda', 'a round red panda with a ringed tail and white cheeks'],
  ['wolf pup', 'a small wolf pup with pointed ears, a fluffy chest and a bushy tail'],
  ['fox kit', 'a small fox with large pointed ears and a bushy tail with a light tip'],
  ['fennec fox', 'a small fennec fox with very large ears and a bushy tail'],
  ['tiger cub', 'a small tiger with stripes, round ears and a ringed tail'],
  ['lion cub', 'a small lion with a big soft mane and a tail with a tuft'],
  ['kitten', 'a small striped cat with pointed ears and a curled tail'],
  ['koala', 'a sleepy koala with very large fluffy ears and a big nose'],
  ['fawn', 'a shy fawn with small antlers, light spots and wide ears'],
  ['bunny', 'a round bunny with long, soft ears and a puffball tail'],
  ['puppy', 'a happy puppy with floppy ears and a patch around one eye'],
  ['otter', 'a small otter with a wide, light muzzle and a thick tail'],
  ['raccoon', 'a small raccoon with a dark mask and a ringed tail'],
  ['hedgehog', 'a round hedgehog with soft, blunt spines and a light face'],
  ['hamster', 'a very round hamster with full, light cheeks and tiny ears'],
  ['mouse', 'a small mouse with very large round ears and a thin tail'],
  ['squirrel', 'a small squirrel with a tall, bushy tail behind its back'],
  ['cloud lamb', 'a small lamb with a wool body like a cloud'],
  ['calf', 'a small calf with a patch around one eye, short horns and a wide muzzle'],
  ['piglet', 'a round piglet with a flat snout and folded ears'],
  ['elephant calf', 'a small elephant with big ears, a short trunk and tiny tusks'],
  ['monkey', 'a small monkey with a light face, round ears and long arms'],
  ['sloth', 'a slow, smiling sloth with dark eye stripes and long arms'],
  ['capybara', 'a calm, barrel-shaped capybara with tiny ears and a blunt nose'],
  ['penguin chick', 'a fluffy penguin chick with a big belly and small flippers'],
  ['owlet', 'a round baby owl with very large eyes, ear tufts and small wings'],
  ['duckling', 'a duckling with a wide bill and small wings'],
  ['parrot', 'a small parrot with a curved beak and a colorful tail'],
  ['frog', 'a chubby frog with high, round eyes and a pale belly'],
  ['axolotl', 'a chubby axolotl with a wide, sweet face and three soft gills on each side of the head'],
  ['turtle', 'a small turtle with a large round shell'],
  ['unicorn', 'a small unicorn with a short horn and a soft mane'],
  ['baby dinosaur', 'a small dinosaur with round plates on its back and a thick tail'],
  ['mushroom sprite', 'a tiny forest sprite with a spotted mushroom cap and stubby feet'],
  ['seal pup', 'a round seal pup with light brows, flippers and soft spots'],
  ['bat', 'a small bat with big ears, wide wings and two tiny fangs'],
  ['kappa', 'a small kappa with a dish of water on its head, a beak and a round shell'],
  ['eaglet', 'a proud eaglet with a light head, a curved beak and spread wings'],
  ['angel sprite', 'a tiny angel with a halo, curly hair and soft, feathered wings'],
] as const

const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nori', 'Pudding', 'Tofu', 'Waffle', 'Juniper', 'Bean', 'Miso', 'Clover', 'Pixel', 'Noodle', 'Olive', 'Sprout', 'Kiwi', 'Maple', 'Dumpling', 'Ziggy', 'Pebble',
  'Suki', 'Bao', 'Cocoa', 'Peanut', 'Pickle', 'Muffin', 'Ginger', 'Truffle', 'Toffee', 'Basil', 'Cookie', 'Figaro', 'Hazel', 'Kumo', 'Luna', 'Momo', 'Nugget', 'Oreo', 'Poppy', 'Quill',
  'Rumble', 'Sesame', 'Taro', 'Udon', 'Velvet', 'Wasabi', 'Yuzu', 'Zuzu', 'Acorn', 'Bubbles', 'Comet', 'Doodle', 'Echo', 'Fidget', 'Gizmo', 'Hopper', 'Inky', 'Jelly', 'Koko', 'Lychee']
const CAR_NAMES = ['Turbo', 'Bolt', 'Rusty', 'Nitro', 'Clutch', 'Diesel', 'Beep', 'Piston', 'Skid', 'Hubcap']
const MUSE_NAMES = ['Nova', 'Vega', 'Raven', 'Trinity', 'Lyra', 'Echo', 'Onyx', 'Zoe', 'Indigo', 'Storm']
const IMP_NAMES = ['Fizz', 'Scamp', 'Ember', 'Jinx', 'Rascal', 'Cinder', 'Whisper', 'Loki', 'Trick', 'Smirk']
const NAMES_OF: Record<Kind, readonly string[]> = { creature: NAMES, car: CAR_NAMES, muse: MUSE_NAMES, imp: IMP_NAMES }

type Origin = 'egg' | 'gift'
type Candidate = { species: string; look: string; kind: Kind }

const candidatesOf = (kind: Kind, list: readonly (readonly [string, string])[]) => list.map(([species, look]): Candidate => ({ species, look, kind }))
const CANDIDATES: Record<Origin, readonly Candidate[]> = {
  egg: [...candidatesOf('creature', SPECIES), ...candidatesOf('muse', MUSES), ...candidatesOf('imp', IMPS)],
  gift: candidatesOf('car', CARS),
}

const SHORTEST_NAME = 2
const LONGEST_NAME = 16
const TRAITS = ['playful', 'shy', 'proud', 'dreamy', 'nosy', 'brave', 'sleepy', 'dramatic', 'gentle', 'stubborn', 'cheerful', 'clever', 'clumsy', 'loyal', 'sarcastic', 'poetic']
const QUIRKS = ['counts semicolons before a nap', 'thinks each commit is a snack', 'gives a name to every bug', 'takes credit for green tests', 'whispers to the cursor', 'collects shiny variable names', 'hides when the logs are red', 'hums while Claude works', 'believes that the terminal is a window to the sea', 'keeps a secret list of good function names']
const LOVES = ['green tests', 'small diffs', 'warm laptops', 'clean stack traces', 'late-night commits', 'good names', 'deleted code', 'head scratches', 'long walks through logs', 'fresh branches']
const FEARS = ['force pushes', 'merge conflicts', 'the word "quick fix"', 'flaky tests', 'empty commit messages', 'Friday deploys', 'infinite loops', 'loud fans', 'untitled files', 'production']
const RARITIES: readonly (readonly [Rarity, number, number])[] = [
  ['common', 0.55, 0],
  ['uncommon', 0.85, 8],
  ['rare', 0.97, 16],
  ['legendary', 1, 26],
]

type Random = () => number

const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)] as T

const pickTwo = (items: readonly string[], random: Random): [string, string] => {
  const first = pick(items, random)

  return [first, pick(items.filter(item => item !== first), random)]
}

const rollStat = (bonus: number, random: Random) => Math.min(100, Math.round(10 + random() * 80 + bonus))

export const isNameTaken = (name: string, takenNames: readonly string[]) => takenNames.some(taken => taken.toLowerCase() === name.toLowerCase())

export const pickFreeName = (wanted: string, takenNames: readonly string[], random: Random, kind: Kind = 'creature') => {
  if (!isNameTaken(wanted, takenNames)) return wanted

  const freeNames = NAMES_OF[kind].filter(name => !isNameTaken(name, takenNames))
  if (freeNames.length > 0) return pick(freeNames, random)

  let number = 2
  while (isNameTaken(`${wanted} ${number}`, takenNames)) number += 1

  return `${wanted} ${number}`
}

export const cleanName = (text: string) => {
  const name = text.replace(/[^\p{L}\p{M}\p{N}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME).trim()

  return name.length >= SHORTEST_NAME && /[\p{L}\p{N}]{2}/u.test(name) ? name : null
}

export const rollIdentity = (random: Random, now: number, origin: Origin = 'egg'): Identity => {
  const { species, look, kind } = pick(CANDIDATES[origin], random)
  const element = pick(ELEMENT_NAMES, random)
  const gift = ELEMENTS[element].bonus
  const rarityRoll = random()
  const [rarity, , bonus] = RARITIES.find(([, limit]) => rarityRoll < limit) ?? RARITIES[0]!

  return {
    id: Math.floor(random() * 0xffffffff).toString(16).padStart(8, '0'),
    name: pick(NAMES_OF[kind], random),
    species,
    look,
    rarity,
    element,
    kind,
    ...(kind === 'car' ? { paint: pick(PAINT_NAMES, random) } : {}),
    traits: pickTwo(TRAITS, random),
    quirk: pick(QUIRKS, random),
    loves: pick(LOVES, random),
    fears: pick(FEARS, random),
    stats: {
      energy: rollStat(bonus + (gift.energy ?? 0), random),
      curiosity: rollStat(bonus + (gift.curiosity ?? 0), random),
      kindness: rollStat(bonus + (gift.kindness ?? 0), random),
      cheek: rollStat(bonus + (gift.cheek ?? 0), random),
      courage: rollStat(bonus + (gift.courage ?? 0), random),
    },
    bornAt: now,
  }
}

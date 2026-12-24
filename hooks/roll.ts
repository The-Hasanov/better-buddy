import type { Identity, Kind, Rarity } from '../types'
import { CARS } from './car'
import { IMPS, MUSES } from './characters'
import { ELEMENT_NAMES, ELEMENTS } from './elements'

const SPECIES = [
  ['red panda', 'a round red panda with a ringed tail and white cheeks'],
  ['axolotl', 'a chubby axolotl with a wide, sweet face and three short, soft gills close to each side of the head'],
  ['baby dragon', 'a chubby baby dragon with tiny wings, two small horns and a round belly'],
  ['penguin chick', 'a fluffy penguin chick with a big belly and small flippers'],
  ['otter', 'a small brown otter with a cream belly and a thick tail'],
  ['fennec fox', 'a small sand-colored fennec fox with very large ears and a bushy tail'],
  ['hedgehog', 'a round hedgehog with soft, blunt spines and a cream face'],
  ['bunny', 'a round bunny with long, soft ears and a puffball tail'],
  ['owlet', 'a round baby owl with very large eyes, ear tufts and small wings'],
  ['frog', 'a chubby green frog with high, round eyes and a pale belly'],
  ['capybara', 'a calm, barrel-shaped capybara with tiny ears and a blunt nose'],
  ['moon cat', 'a round midnight-blue cat with a pale crescent on its forehead and a curled tail'],
  ['mushroom sprite', 'a tiny forest sprite with a spotted mushroom cap and stubby feet'],
  ['cloud lamb', 'a small lamb with a wool body like a cloud and a dark, sweet face'],
  ['baby yeti', 'a small pale-blue yeti with shaggy cheeks, tiny horns and large feet'],
  ['duckling', 'a yellow duckling with a wide orange bill and small wings'],
] as const

const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nori', 'Pudding', 'Tofu', 'Waffle', 'Juniper', 'Bean', 'Miso', 'Clover', 'Pixel', 'Noodle', 'Olive', 'Sprout', 'Kiwi', 'Maple', 'Dumpling', 'Ziggy', 'Pebble']
const CAR_NAMES = ['Turbo', 'Bolt', 'Rusty', 'Nitro', 'Clutch', 'Diesel', 'Beep', 'Piston', 'Skid', 'Hubcap']
const WTF_NAMES = ['Grumble', 'Rant', 'Havoc', 'Snark', 'Gremlin', 'Fury', 'Bonkers', 'Mayhem', 'Crank', 'Spite']
const MUSE_NAMES = ['Nova', 'Vega', 'Raven', 'Trinity', 'Lyra', 'Echo', 'Onyx', 'Zoe', 'Indigo', 'Storm']
const IMP_NAMES = ['Fizz', 'Scamp', 'Ember', 'Jinx', 'Rascal', 'Cinder', 'Whisper', 'Loki', 'Trick', 'Smirk']
const NAMES_OF: Record<Kind, readonly string[]> = { creature: NAMES, car: CAR_NAMES, muse: MUSE_NAMES, imp: IMP_NAMES, wtf: WTF_NAMES }
const SPECIES_OF: Record<Kind, readonly (readonly [string, string])[]> = { creature: SPECIES, car: CARS, muse: MUSES, imp: IMPS, wtf: SPECIES }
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

export const rollIdentity = (random: Random, now: number, kind: Kind = 'creature'): Identity => {
  const [species, look] = pick(SPECIES_OF[kind], random)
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

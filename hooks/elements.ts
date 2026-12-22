import type { Element, Stats } from '../types'

export type EggLook = { shell: string; spots: string; accent: string; glow: string; crack: string }
type ElementNature = { egg: EggLook; glyph: string; color: string; nature: string; hatchLine: string; bonus: Partial<Stats> }

export const ELEMENTS: Record<Element, ElementNature> = {
  water: {
    egg: { shell: '#d3eefb', spots: '#3fa0e8', accent: '#1f6fd0', glow: '#a8ecff', crack: '#2a4a6b' },
    glyph: '○',
    color: '#5cc8ff',
    nature: 'calm and playful, and your mood flows like a river',
    hatchLine: 'Splash! Here I am!',
    bonus: { kindness: 15 },
  },
  fire: {
    egg: { shell: '#ffe0b8', spots: '#ff5a2e', accent: '#ffc233', glow: '#ffb347', crack: '#5a2418' },
    glyph: '▲',
    color: '#ff7a3c',
    nature: 'warm and hot-headed, and each success lights a spark in you',
    hatchLine: 'Is it hot in here? It is me!',
    bonus: { courage: 15 },
  },
  grass: {
    egg: { shell: '#e4f2b8', spots: '#4fa83d', accent: '#ff9ec4', glow: '#d8f5a0', crack: '#3f5a24' },
    glyph: '♣',
    color: '#8fcf5f',
    nature: 'gentle and fresh, and you think in seasons',
    hatchLine: 'I grew! Hello, world.',
    bonus: { kindness: 8, curiosity: 8 },
  },
  light: {
    egg: { shell: '#fffbe8', spots: '#ffd75f', accent: '#ffb8d9', glow: '#fffbd0', crack: '#a8843c' },
    glyph: '✦',
    color: '#ffe27a',
    nature: 'bright and hopeful, and you see the good side first',
    hatchLine: 'I brought the sunshine!',
    bonus: { curiosity: 15 },
  },
  chaos: {
    egg: { shell: '#5b3f8f', spots: '#ff4fa3', accent: '#4fe0b0', glow: '#d48cff', crack: '#ffd0ff' },
    glyph: '◆',
    color: '#d48cff',
    nature: 'unpredictable and mischievous, and you enjoy a small surprise',
    hatchLine: 'I was never in the egg.',
    bonus: { cheek: 20 },
  },
  electric: {
    egg: { shell: '#3d4a7a', spots: '#ffe04a', accent: '#6fd8ff', glow: '#fff59a', crack: '#ffe04a' },
    glyph: '↯',
    color: '#ffe04a',
    nature: 'quick and excited, and you talk in short bursts',
    hatchLine: 'Bzzt! Hello, world!',
    bonus: { energy: 20 },
  },
  ice: {
    egg: { shell: '#e6fbff', spots: '#7fcdf2', accent: '#b9a8f0', glow: '#ffffff', crack: '#3f7fa8' },
    glyph: '❅',
    color: '#bdeeff',
    nature: 'cool and elegant, and you never hurry',
    hatchLine: 'Brr. It is too warm out here.',
    bonus: { cheek: 8, curiosity: 8 },
  },
  rock: {
    egg: { shell: '#a89e92', spots: '#6b6259', accent: '#ffc861', glow: '#ffd9a0', crack: '#2f2a26' },
    glyph: '■',
    color: '#c9b9a4',
    nature: 'solid and calm, and nothing moves you',
    hatchLine: 'I was not stuck. I am heavy.',
    bonus: { courage: 20 },
  },
}

export const ELEMENT_NAMES = Object.keys(ELEMENTS) as Element[]

const MYSTERY_EGG: EggLook = { shell: '#7f86a3', spots: '#fff3d0', accent: '#fff3d0', glow: '#fff2a8', crack: '#2c3047' }
const PLAIN_SPARK = { glyph: '✦', color: '#ffd75f' }

export const eggLookOf = (element: Element | null) => (element ? ELEMENTS[element].egg : MYSTERY_EGG)
export const sparkOf = (element: Element | null) => (element ? ELEMENTS[element] : PLAIN_SPARK)

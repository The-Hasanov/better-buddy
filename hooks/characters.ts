import type { Identity, PackedModel, PackedPart } from '../types'
import { ELEMENTS } from './elements'
import type { Vector } from './matrix'
import { box, pivotAt, solid } from './solids'

export const MUSES = [['hacker', 'a confident adult hacker with a colorful bob, headphones, an oversized hoodie and sneakers']] as const
export const IMPS = [['shoulder imp', 'a tiny round imp with two horns, bat wings and an arrow tail']] as const

const INK = '#2b2145'
const WHITE = '#ffffff'
const DENIM = '#46557d'
const SKINS = ['#ffd9bd', '#eab68c', '#b97f56', '#80543a'] as const
const NECK: Vector = [0, 0, 0.64]
const MUSE_UNIT = 1_100
const BAND_BEADS = 11

const skinOf = (id: string) => SKINS[(parseInt(id.slice(-2), 16) || 0) % SKINS.length]!

const SIDES = [['left', 1], ['right', -1]] as const
const onBothSides = (build: (side: 'left' | 'right', sign: 1 | -1) => PackedPart[]) => SIDES.flatMap(([side, sign]) => build(side, sign))
const turningAt = (pivot: Vector, parts: readonly PackedPart[]) => parts.map(part => pivotAt(part, pivot))

const headband = (color: string) =>
  Array.from({ length: BAND_BEADS }, (_, bead) => {
    const turn = (bead / (BAND_BEADS - 1)) * Math.PI

    return solid('headphones_band', color, [Math.cos(turn) * 0.25, 0.03, 0.84 + Math.sin(turn) * 0.26], [0.045, 0.035, 0.035])
  })

export const buildMuse = ({ id, element = 'electric' }: Identity): PackedModel => {
  const { color: hair, egg } = ELEMENTS[element]
  const skin = skinOf(id)
  const hoodie = egg.accent

  return {
    version: 1,
    id,
    unit: MUSE_UNIT,
    parts: [
      solid('body', hoodie, [0, 0, 0.46], [0.2, 0.15, 0.19], { ...box(0.6), taper: 0.12 }),
      solid('body_pocket', egg.shell, [0, -0.145, 0.38], [0.1, 0.02, 0.05], box(0.5)),
      solid('body_hood', hoodie, [0, 0.05, 0.64], [0.17, 0.14, 0.06]),
      ...turningAt(NECK, [
        solid('head', skin, [0, 0, 0.82], [0.19, 0.17, 0.19]),
        solid('head_hair', hair, [0, 0.07, 0.86], [0.235, 0.19, 0.22]),
        solid('head_fringe', hair, [0.03, -0.09, 0.985], [0.18, 0.1, 0.06]),
        solid('head_smile', INK, [0.025, -0.168, 0.715], [0.045, 0.014, 0.014]),
        ...onBothSides((_, sign) => [solid('head_bob', hair, [0.195 * sign, 0, 0.78], [0.055, 0.12, 0.16], box(0.7))]),
      ]),
      ...turningAt(NECK, headband(WHITE)),
      ...onBothSides((side, sign) => [
        ...turningAt(NECK, [solid('headphones_cup', WHITE, [0.255 * sign, 0.01, 0.82], [0.05, 0.08, 0.09], box(0.7))]),
        ...turningAt([0.08 * sign, -0.16, 0.82], [
          solid(`eye_${side}`, WHITE, [0.08 * sign, -0.15, 0.82], [0.054, 0.03, 0.062]),
          solid(`eye_${side}_pupil`, INK, [0.075 * sign, -0.18, 0.815], [0.03, 0.015, 0.045]),
        ]),
        ...turningAt(NECK, [solid(`brow_${side}`, INK, [0.08 * sign, -0.165, 0.905], [0.042, 0.015, 0.011])]),
        ...turningAt([0.18 * sign, 0, 0.6], [
          solid(`arm_${side}`, hoodie, [0.235 * sign, -0.01, 0.48], [0.065, 0.075, 0.15], box(0.8)),
          solid(`arm_${side}_hand`, skin, [0.245 * sign, -0.02, 0.32], [0.045, 0.045, 0.045]),
        ]),
        solid(`leg_${side}`, DENIM, [0.095 * sign, 0, 0.2], [0.07, 0.08, 0.15], box(0.7)),
        solid(`leg_${side}_shoe`, hair, [0.1 * sign, -0.04, 0.06], [0.08, 0.13, 0.06], box(0.7)),
        solid(`leg_${side}_sole`, WHITE, [0.1 * sign, -0.04, 0.018], [0.085, 0.135, 0.02], box(0.6)),
      ]),
    ],
  }
}

export const buildImp = ({ id, element = 'fire' }: Identity): PackedModel => {
  const { color: skin, egg } = ELEMENTS[element]
  const neck: Vector = [0, 0, 0.4]

  return {
    version: 1,
    id,
    unit: 1000,
    parts: [
      solid('body', skin, [0, 0, 0.27], [0.2, 0.17, 0.2]),
      solid('body_belly', egg.shell, [0, -0.09, 0.26], [0.14, 0.1, 0.14]),
      ...turningAt(neck, [
        solid('head', skin, [0, 0, 0.62], [0.31, 0.26, 0.25]),
        solid('head_grin', INK, [0.02, -0.245, 0.52], [0.09, 0.03, 0.022]),
        solid('head_fang', WHITE, [0.07, -0.27, 0.51], [0.016, 0.014, 0.026], { taper: -0.6 }),
      ]),
      ...onBothSides((side, sign) => [
        ...turningAt(neck, [
          solid('head_horn', egg.crack, [0.17 * sign, 0, 0.87], [0.055, 0.055, 0.12], { taper: 0.6 }),
          solid('head_horn_tip', egg.accent, [0.18 * sign, 0, 0.965], [0.028, 0.028, 0.05], { taper: 0.5 }),
          solid(`brow_${side}`, INK, [0.12 * sign, -0.235, 0.755], [0.07, 0.02, 0.015]),
        ]),
        ...turningAt([0.12 * sign, -0.23, 0.63], [
          solid(`eye_${side}`, '#fff3a8', [0.12 * sign, -0.215, 0.63], [0.065, 0.04, 0.08]),
          solid(`eye_${side}_pupil`, INK, [0.115 * sign, -0.255, 0.625], [0.027, 0.02, 0.052]),
        ]),
        ...turningAt([0.14 * sign, 0.13, 0.36], [
          solid(`wing_${side}`, egg.crack, [0.33 * sign, 0.15, 0.44], [0.17, 0.02, 0.08], box(0.8)),
          solid(`wing_${side}_tip`, egg.crack, [0.44 * sign, 0.15, 0.52], [0.06, 0.02, 0.1], { taper: 0.6 }),
        ]),
        ...turningAt([0.17 * sign, 0, 0.36], [solid(`arm_${side}`, skin, [0.22 * sign, -0.04, 0.27], [0.055, 0.06, 0.11])]),
        solid(`leg_${side}`, skin, [0.1 * sign, -0.05, 0.06], [0.085, 0.12, 0.06]),
      ]),
      ...turningAt([0, 0.15, 0.15], [
        solid('tail', skin, [0.17, 0.2, 0.13], [0.2, 0.03, 0.03]),
        solid('tail_up', skin, [0.36, 0.2, 0.2], [0.03, 0.03, 0.1]),
        solid('tail_tip', egg.accent, [0.36, 0.2, 0.33], [0.075, 0.035, 0.07], { taper: 0.8 }),
      ]),
    ],
  }
}

import type { Identity, PackedModel, PackedPart } from '../types'
import { ELEMENTS } from './elements'
import type { Vector } from './matrix'
import { box, pivotAt, solid } from './solids'

type CarStyle = { look: string; roundness: number; cabin: { y: number; length: number; height: number }; extras: 'spoiler' | 'bed' | 'rack' | 'siren' | 'sign' }

const CAR_STYLES: Readonly<Record<string, CarStyle>> = {
  'drift coupe': { look: 'a low coupe with a large spoiler', roundness: 0.5, cabin: { y: 0.06, length: 0.25, height: 0.15 }, extras: 'spoiler' },
  'pickup truck': { look: 'a tall pickup truck with an open bed', roundness: 0.35, cabin: { y: -0.06, length: 0.19, height: 0.2 }, extras: 'bed' },
  'retro bubble car': { look: 'a round retro car with luggage on the roof', roundness: 0.85, cabin: { y: 0.03, length: 0.29, height: 0.21 }, extras: 'rack' },
  'police car': { look: 'a small police car with a siren', roundness: 0.45, cabin: { y: 0.05, length: 0.25, height: 0.18 }, extras: 'siren' },
  'city taxi': { look: 'a boxy taxi with a roof sign', roundness: 0.4, cabin: { y: 0.05, length: 0.27, height: 0.19 }, extras: 'sign' },
}

export const CARS = Object.entries(CAR_STYLES).map(([species, { look }]) => [species, look] as const)

const TIRE = '#5c5c6b'
const GLASS = '#3a4a66'
const PUPIL = '#2b2145'
const WHITE = '#ffffff'
const CABIN_BASE = 0.42
const ROUNDEST_CABIN = 0.5

const wheel = (corner: string, x: number, y: number, hub: string) => {
  const center: Vector = [x, y, 0.13]
  const outside = x + Math.sign(x) * 0.055

  return [
    solid(`wheel_${corner}`, TIRE, center, [0.06, 0.13, 0.13], { rise: 0.35, isLyingAcross: true }),
    solid(`wheel_${corner}_spoke`, hub, [outside, y, 0.13], [0.012, 0.07, 0.025], box(0.4)),
    solid(`wheel_${corner}_bar`, hub, [outside, y, 0.13], [0.012, 0.025, 0.07], box(0.4)),
  ].map(part => pivotAt(part, center))
}

const eye = (side: 'left' | 'right', x: number) => {
  const center: Vector = [x, -0.45, 0.33]

  return [
    solid(`eye_${side}`, WHITE, center, [0.1, 0.05, 0.11]),
    solid(`eye_${side}_pupil`, PUPIL, [x, -0.49, 0.32], [0.055, 0.03, 0.07]),
    solid(`eye_${side}_shine`, WHITE, [x - 0.02, -0.525, 0.35], [0.026, 0.02, 0.03]),
  ].map(part => pivotAt(part, center))
}

const extrasOf = ({ extras, cabin }: CarStyle, paint: string, accent: string): PackedPart[] => {
  const roof = CABIN_BASE + cabin.height * 2

  switch (extras) {
    case 'spoiler':
      return [
        solid('body_wing', accent, [0, 0.43, 0.6], [0.31, 0.07, 0.025], box(0.4)),
        ...[-0.2, 0.2].map(x => solid('body_strut', paint, [x, 0.42, 0.52], [0.025, 0.03, 0.09], box(0.4))),
      ]
    case 'bed':
      return [
        ...[-0.28, 0.28].map(x => solid('body_side', paint, [x, 0.29, 0.47], [0.03, 0.17, 0.07], box(0.4))),
        solid('body_gate', accent, [0, 0.45, 0.47], [0.29, 0.03, 0.07], box(0.4)),
      ]
    case 'rack':
      return [solid('body_case', accent, [0, cabin.y, roof + 0.04], [0.15, 0.12, 0.06], box(0.4)), solid('body_belt', TIRE, [0, cabin.y, roof + 0.04], [0.025, 0.125, 0.065], box(0.4))]
    case 'siren':
      return [
        solid('body_red', '#ff4a4a', [-0.08, cabin.y, roof + 0.03], [0.08, 0.05, 0.045], box(0.5)),
        solid('body_blue', '#4a86ff', [0.08, cabin.y, roof + 0.03], [0.08, 0.05, 0.045], box(0.5)),
      ]
    case 'sign':
      return [solid('body_sign', '#ffd84f', [0, cabin.y, roof + 0.04], [0.13, 0.05, 0.055], box(0.4))]
  }
}

export const buildCar = ({ id, species, element = 'fire' }: Identity): PackedModel => {
  const style = CAR_STYLES[species] ?? CAR_STYLES['drift coupe']!
  const { color: paint, egg } = ELEMENTS[element]
  const { roundness, cabin } = style
  const middle = CABIN_BASE + cabin.height

  return {
    version: 1,
    id,
    unit: 1000,
    parts: [
      solid('body', paint, [0, 0, 0.3], [0.32, 0.48, 0.17], box(roundness)),
      solid('body_glass', GLASS, [0, cabin.y, middle - 0.02], [0.26, cabin.length, cabin.height], box(Math.min(roundness, ROUNDEST_CABIN), 0.14)),
      solid('body_roof', paint, [0, cabin.y, CABIN_BASE + cabin.height * 1.75], [0.23, cabin.length * 0.86, cabin.height * 0.28], box(roundness)),
      solid('body_bumper', egg.shell, [0, -0.46, 0.17], [0.28, 0.05, 0.045], box(0.5)),
      solid('body_tail', '#ff4a4a', [0, 0.45, 0.32], [0.2, 0.035, 0.035], box(0.5)),
      ...extrasOf(style, paint, egg.accent),
      ...eye('left', 0.17),
      ...eye('right', -0.17),
      ...wheel('fl', 0.3, -0.28, egg.shell),
      ...wheel('fr', -0.3, -0.28, egg.shell),
      ...wheel('bl', 0.3, 0.28, egg.shell),
      ...wheel('br', -0.3, 0.28, egg.shell),
    ],
  }
}

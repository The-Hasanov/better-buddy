import type { CarPaint, Identity, PackedModel, PackedPart } from '../types'
import type { Vector } from './matrix'
import { box, hull, patch, pivotAt, smile, solid } from './solids'
import type { Station } from './solids'

type Cabin = { base: number; top: number; front: number; roofFront: number; roofBack: number; back: number; baseHalf: number; roofHalf: number }
type Wheels = { front: number; back: number; across: number; radius: number; halfWidth: number }
type Mouth = { y: number; z: number; halfWidth: number; wrap: number }
type Coat = { paint: string; shade: string; accent: string }
type CarStyle = {
  look: string
  unit: number
  roundness: number
  hull: readonly Station[]
  cabin: Cabin
  wheels: Wheels
  mouth: Mouth
  lamps: { x: number; y: number; z: number; size: number } | null
  extras: (coat: Coat) => PackedPart[]
}

const TIRE = '#33333d'
const RIM = '#d5dae3'
const GLASS = '#26324a'
const INK = '#14141c'
const WHITE = '#ffffff'
const LAMP = '#fff4c2'
const TAIL_LAMP = '#ff3b3b'
const TONGUE = '#e0566f'

export const PAINTS: Readonly<Record<CarPaint, Coat & { iris: string }>> = {
  red: { paint: '#e3262e', shade: '#a3161f', accent: '#ffd23f', iris: '#3f8fe0' },
  orange: { paint: '#ff7f1f', shade: '#c4560c', accent: '#2b3350', iris: '#3aa864' },
  yellow: { paint: '#ffc91f', shade: '#cf930a', accent: '#20202a', iris: '#8a5a2c' },
  green: { paint: '#2fa84f', shade: '#1d7335', accent: '#fff0b8', iris: '#b5762a' },
  blue: { paint: '#2577e0', shade: '#174f9e', accent: '#ffffff', iris: '#46b26b' },
  purple: { paint: '#8a45d6', shade: '#5f2a9c', accent: '#59f0c2', iris: '#3aa6d8' },
  white: { paint: '#e9edf2', shade: '#aab3c0', accent: '#e3262e', iris: '#3f8fe0' },
  black: { paint: '#3b3f4c', shade: '#23252e', accent: '#ff7f1f', iris: '#e0a52f' },
}
export const PAINT_NAMES = Object.keys(PAINTS) as CarPaint[]

const onBothSides = (build: (sign: 1 | -1) => PackedPart[]) => ([1, -1] as const).flatMap(build)

const stripes = (color: string, stations: readonly Station[]) =>
  onBothSides(sign => stations.slice(1).map(([y, , , top], at) => {
    const [fromY, , , fromTop] = stations[at]!

    return patch('body_stripe', color, { center: [0.075 * sign, (fromY + y) / 2, (fromTop + top) / 2 + 0.012], right: [0.042, 0, 0], up: [0, (y - fromY) / 2 + 0.01, (top - fromTop) / 2], roundness: 0.3 })
  }))

const wing = (color: string, post: string, y: number, z: number, halfWidth: number, postBase: number) => [
  solid('body_wing', color, [0, y, z], [halfWidth, 0.075, 0.025], box(0.4)),
  ...onBothSides(sign => [
    solid('body_post', post, [halfWidth * 0.6 * sign, y - 0.02, (z + postBase) / 2], [0.022, 0.035, (z - postBase) / 2], box(0.4)),
    solid('body_plate', color, [halfWidth * sign, y, z], [0.02, 0.085, 0.055], box(0.4)),
  ]),
]

const MUSCLE_HOOD: readonly Station[] = [[-0.6, 0.3, 0.12, 0.37], [-0.53, 0.35, 0.09, 0.43], [-0.35, 0.36, 0.09, 0.47], [-0.08, 0.36, 0.09, 0.48], [0.25, 0.38, 0.09, 0.5], [0.48, 0.36, 0.1, 0.5], [0.56, 0.31, 0.14, 0.46]]

const CAR_STYLES: Readonly<Record<string, CarStyle>> = {
  SUV: {
    look: 'a tall, friendly SUV with large wheels and a roof rack',
    unit: 1_050,
    roundness: 0.42,
    hull: [[-0.52, 0.29, 0.17, 0.46], [-0.46, 0.35, 0.14, 0.53], [-0.25, 0.37, 0.14, 0.56], [0.1, 0.37, 0.14, 0.57], [0.42, 0.37, 0.14, 0.57], [0.52, 0.33, 0.18, 0.54]],
    cabin: { base: 0.5, top: 0.96, front: -0.24, roofFront: -0.13, roofBack: 0.42, back: 0.5, baseHalf: 0.34, roofHalf: 0.29 },
    wheels: { front: -0.31, back: 0.31, across: 0.33, radius: 0.17, halfWidth: 0.075 },
    mouth: { y: -0.535, z: 0.34, halfWidth: 0.23, wrap: 0.03 },
    lamps: { x: 0.25, y: -0.5, z: 0.43, size: 0.055 },
    extras: ({ shade, accent }) => [
      ...onBothSides(sign => [solid('body_rail', shade, [0.2 * sign, 0.15, 0.98], [0.02, 0.25, 0.02], box(0.4))]),
      solid('body_case', accent, [0, 0.2, 1], [0.15, 0.15, 0.045], box(0.45)),
    ],
  },
  sedan: {
    look: 'a polite, round family sedan',
    unit: 980,
    roundness: 0.55,
    hull: [[-0.58, 0.27, 0.13, 0.36], [-0.51, 0.33, 0.09, 0.42], [-0.3, 0.35, 0.09, 0.47], [0, 0.36, 0.09, 0.49], [0.35, 0.35, 0.09, 0.48], [0.51, 0.33, 0.1, 0.45], [0.58, 0.27, 0.15, 0.38]],
    cabin: { base: 0.43, top: 0.84, front: -0.27, roofFront: -0.09, roofBack: 0.2, back: 0.42, baseHalf: 0.32, roofHalf: 0.26 },
    wheels: { front: -0.34, back: 0.34, across: 0.31, radius: 0.14, halfWidth: 0.065 },
    mouth: { y: -0.6, z: 0.28, halfWidth: 0.22, wrap: 0.035 },
    lamps: { x: 0.24, y: -0.545, z: 0.34, size: 0.05 },
    extras: () => [],
  },
  'muscle car': {
    look: 'a wide muscle car with a long hood, an air scoop and two stripes',
    unit: 1_000,
    roundness: 0.4,
    hull: MUSCLE_HOOD,
    cabin: { base: 0.45, top: 0.8, front: -0.17, roofFront: -0.01, roofBack: 0.2, back: 0.46, baseHalf: 0.33, roofHalf: 0.26 },
    wheels: { front: -0.38, back: 0.34, across: 0.33, radius: 0.15, halfWidth: 0.085 },
    mouth: { y: -0.62, z: 0.29, halfWidth: 0.24, wrap: 0.03 },
    lamps: { x: 0.27, y: -0.575, z: 0.35, size: 0.045 },
    extras: ({ shade, accent }) => [
      ...stripes(accent, MUSCLE_HOOD.slice(1, 4)),
      solid('body_scoop', shade, [0, -0.32, 0.49], [0.08, 0.11, 0.05], box(0.45)),
      solid('body_tailwing', shade, [0, 0.54, 0.53], [0.33, 0.05, 0.025], box(0.4)),
    ],
  },
  'sports car': {
    look: 'a low, fast sports car with a large rear wing',
    unit: 1_000,
    roundness: 0.55,
    hull: [[-0.62, 0.27, 0.1, 0.27], [-0.54, 0.34, 0.07, 0.32], [-0.35, 0.37, 0.07, 0.4], [-0.05, 0.35, 0.07, 0.43], [0.3, 0.38, 0.07, 0.47], [0.5, 0.36, 0.09, 0.46], [0.58, 0.3, 0.14, 0.42]],
    cabin: { base: 0.36, top: 0.74, front: -0.34, roofFront: -0.08, roofBack: 0.14, back: 0.48, baseHalf: 0.31, roofHalf: 0.23 },
    wheels: { front: -0.38, back: 0.36, across: 0.33, radius: 0.15, halfWidth: 0.075 },
    mouth: { y: -0.64, z: 0.23, halfWidth: 0.22, wrap: 0.04 },
    lamps: { x: 0.26, y: -0.57, z: 0.275, size: 0.045 },
    extras: ({ paint, shade, accent }) => [...wing(paint, shade, 0.52, 0.66, 0.34, 0.44), ...onBothSides(sign => [solid('body_flash', accent, [0.37 * sign, 0, 0.27], [0.012, 0.2, 0.035], box(0.6))])],
  },
  'Formula 1 car': {
    look: 'a Formula 1 race car with open wheels and two wings',
    unit: 1_080,
    roundness: 0.6,
    hull: [[-0.66, 0.13, 0.13, 0.27], [-0.58, 0.17, 0.1, 0.31], [-0.35, 0.2, 0.08, 0.37], [-0.05, 0.28, 0.08, 0.42], [0.25, 0.27, 0.08, 0.43], [0.5, 0.15, 0.1, 0.38], [0.6, 0.1, 0.16, 0.33]],
    cabin: { base: 0.34, top: 0.7, front: -0.32, roofFront: -0.12, roofBack: 0.02, back: 0.4, baseHalf: 0.23, roofHalf: 0.19 },
    wheels: { front: -0.42, back: 0.38, across: 0.37, radius: 0.16, halfWidth: 0.09 },
    mouth: { y: -0.675, z: 0.27, halfWidth: 0.13, wrap: 0.03 },
    lamps: null,
    extras: ({ paint, shade, accent }) => [
      ...wing(accent, shade, 0.58, 0.68, 0.32, 0.34),
      solid('body_nosewing', accent, [0, -0.66, 0.1], [0.27, 0.07, 0.024], box(0.4)),
      ...onBothSides(sign => [
        solid('body_noseplate', paint, [0.27 * sign, -0.66, 0.13], [0.02, 0.08, 0.055], box(0.4)),
        ...[-0.42, 0.38].map(y => solid('body_axle', TIRE, [0.24 * sign, y, 0.17], [0.13, 0.018, 0.018], box(0.5))),
      ]),
      solid('body_airbox', paint, [0, 0.12, 0.75], [0.07, 0.14, 0.07], box(0.6)),
    ],
  },
}

export const CARS = Object.entries(CAR_STYLES).map(([species, { look }]) => [species, look] as const)

const SPOKES = [[0.55, 0.12], [0.12, 0.55]] as const

const wheelsOf = ({ front, back, across, radius, halfWidth }: Wheels) =>
  ([['fl', 1, front], ['fr', -1, front], ['bl', 1, back], ['br', -1, back]] as const).flatMap(([corner, sign, y]) => {
    const center: Vector = [across * sign, y, radius]
    const outside = across * sign + halfWidth * sign

    return [
      solid(`wheel_${corner}`, TIRE, center, [halfWidth, radius, radius], { rise: 0.35, isLyingAcross: true }),
      patch(`wheel_${corner}_rim`, RIM, { center: [outside + 0.006 * sign, y, radius], right: [0, radius * 0.62 * sign, 0], up: [0, 0, radius * 0.62] }),
      ...SPOKES.map(([along, high]) => patch(`wheel_${corner}_spoke`, TIRE, { center: [outside + 0.014 * sign, y, radius], right: [0, radius * along * sign, 0], up: [0, 0, radius * high], roundness: 0.4 })),
    ].map(part => pivotAt(part, center))
  })

const cabinOf = ({ base, top, front, roofFront, roofBack, back, baseHalf, roofHalf }: Cabin, { paint }: Coat) => {
  const eaves = top - 0.09
  const eavesFront = front + (roofFront - front) * ((eaves - base) / (top - base))
  const eavesBack = back + (roofBack - back) * ((eaves - base) / (top - base))
  const eavesHalf = baseHalf + (roofHalf - baseHalf) * ((eaves - base) / (top - base))

  return [
    hull('body_glass', GLASS, [[front, baseHalf * 0.94, base - 0.04, base + 0.02], [eavesFront, eavesHalf, base - 0.04, eaves], [eavesBack, eavesHalf, base - 0.04, eaves], [back, baseHalf * 0.94, base - 0.04, base + 0.02]], 0.35),
    hull('body_roof', paint, [[eavesFront - 0.03, eavesHalf * 0.98, eaves - 0.035, eaves + 0.015], [roofFront, roofHalf, eaves - 0.03, top], [roofBack, roofHalf, eaves - 0.03, top], [eavesBack + 0.03, eavesHalf * 0.98, eaves - 0.035, eaves + 0.015]], 0.5),
  ]
}

const faceOf = ({ base, top, front, roofFront, baseHalf, roofHalf }: Cabin, { shade, iris }: Coat & { iris: string }) => {
  const slope: Vector = [0, roofFront - front, top - base]
  const length = Math.hypot(...slope)
  const out: Vector = [0, -slope[2] / length, slope[1] / length]
  const onScreen = (x: number, share: number, lift: number): Vector => [x, front + slope[1] * share + out[1] * lift, base + slope[2] * share + out[2] * lift]
  const upBy = (reach: number): Vector => [0, slope[1] * reach, slope[2] * reach]
  const halfWidth = (baseHalf + roofHalf) / 2
  const [apart, irisSize] = [halfWidth * 0.42, Math.min(length * 0.27, halfWidth * 0.34)]
  const roundUp: Vector = [0, (slope[1] / length) * irisSize, (slope[2] / length) * irisSize]
  const scaled = (vector: Vector, by: number): Vector => [vector[0] * by, vector[1] * by, vector[2] * by]
  const lidLine = onScreen(0, 0.1, 0.02)

  return [
    patch('body_lid', shade, { center: onScreen(0, 0.47, 0.012), right: [halfWidth * 0.98, 0, 0], up: upBy(0.44), bulge: 0.02, roundness: 0.5 }),
    pivotAt(patch('eye', WHITE, { center: onScreen(0, 0.43, 0.026), right: [halfWidth * 0.9, 0, 0], up: upBy(0.37), bulge: 0.025, roundness: 0.55 }), lidLine),
    ...onBothSides(sign => [
      patch('pupil_iris', iris, { center: onScreen(apart * sign, 0.4, 0.054), right: [irisSize, 0, 0], up: roundUp }),
      patch('pupil_ink', INK, { center: onScreen(apart * sign, 0.4, 0.06), right: [irisSize * 0.6, 0, 0], up: scaled(roundUp, 0.6) }),
      patch('pupil_shine', WHITE, { center: onScreen(apart * sign - irisSize * 0.35, 0.52, 0.066), right: [irisSize * 0.26, 0, 0], up: scaled(roundUp, 0.26) }),
    ]).map(part => pivotAt(part, lidLine)),
  ]
}

const mouthOf = ({ y, z, halfWidth, wrap }: Mouth) => [
  smile('body_mouth', INK, { center: [0, y, z], halfWidth, opening: 0.13, curve: halfWidth * 0.27, wrap }),
  smile('body_tongue', TONGUE, { center: [0, y - 0.006, z - 0.078], halfWidth: halfWidth * 0.55, opening: 0.046, curve: 0.02, wrap: wrap * 0.3 }),
  smile('body_teeth', WHITE, { center: [0, y - 0.006, z - 0.004], halfWidth: halfWidth * 0.84, opening: 0.05, curve: halfWidth * 0.19, wrap: wrap * 0.7 }),
]

const lampsOf = ({ lamps, hull: stations }: CarStyle) => {
  if (!lamps) return []

  const [backY, backHalf, bottom, top] = stations.at(-1)!

  return onBothSides(sign => [
    solid('body_lamp', LAMP, [lamps.x * sign, lamps.y, lamps.z], [lamps.size * 1.2, 0.03, lamps.size]),
    solid('body_taillamp', TAIL_LAMP, [backHalf * 0.75 * sign, backY - 0.01, (top + bottom) / 2 + 0.05], [0.07, 0.025, 0.035], box(0.6)),
  ])
}

export const buildCar = ({ id, species, paint = 'red' }: Pick<Identity, 'id' | 'species' | 'paint'>): PackedModel => {
  const style = CAR_STYLES[species] ?? CAR_STYLES['sedan']!
  const coat = PAINTS[paint]

  return {
    version: 1,
    id,
    unit: style.unit,
    parts: [
      hull('body', coat.paint, style.hull, style.roundness),
      ...cabinOf(style.cabin, coat),
      ...faceOf(style.cabin, coat),
      ...mouthOf(style.mouth),
      ...lampsOf(style),
      ...wheelsOf(style.wheels),
      ...style.extras(coat),
    ],
  }
}

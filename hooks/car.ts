import type { CarPaint, Identity, PackedModel, PackedPart } from '../types'
import type { Vector } from './matrix'
import { box, hull, patch, pivotAt, smile, smoothStations, solid } from './solids'
import type { Station } from './solids'

type Cabin = { base: number; top: number; front: number; roofFront: number; roofBack: number; back: number; baseHalf: number; roofHalf: number }
type Wheels = { front: number; back: number; across: number; radius: number; halfWidth: number; hasWhitewalls?: boolean }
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
  fenders: 'none' | 'paint' | 'shade'
  lamps: { x: number; y: number; z: number; size: number } | null
  extras: (coat: Coat) => PackedPart[]
}

const TIRE = '#33333d'
const RIM = '#d5dae3'
const GLASS = '#8fd0ee'
const GLARE = '#e6f7ff'
const CHROME = '#dfe5ee'
const STEEL = '#454b5a'
const NEON = '#3df2ff'
const NEON_RED = '#ff3d6e'
const INK = '#14141c'
const WHITE = '#ffffff'
const LAMP = '#ffeaa0'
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
    fenders: 'paint',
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
    fenders: 'paint',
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
    fenders: 'paint',
    lamps: { x: 0.27, y: -0.575, z: 0.35, size: 0.045 },
    extras: ({ shade, accent }) => [
      ...stripes(accent, MUSCLE_HOOD.slice(1, 4)),
      solid('body_scoop', shade, [0, -0.38, 0.475], [0.08, 0.1, 0.04], box(0.45)),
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
    mouth: { y: -0.64, z: 0.225, halfWidth: 0.18, wrap: 0.04 },
    fenders: 'paint',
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
    mouth: { y: -0.675, z: 0.225, halfWidth: 0.13, wrap: 0.03 },
    fenders: 'none',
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
  'retro car': {
    look: 'a round retro car with large fenders, whitewall tires and a lot of chrome',
    unit: 1_000,
    roundness: 0.62,
    hull: [[-0.57, 0.16, 0.2, 0.46], [-0.5, 0.21, 0.14, 0.53], [-0.25, 0.26, 0.12, 0.56], [0.05, 0.31, 0.12, 0.56], [0.35, 0.31, 0.12, 0.55], [0.52, 0.25, 0.16, 0.47], [0.6, 0.15, 0.2, 0.36]],
    cabin: { base: 0.49, top: 0.95, front: -0.2, roofFront: -0.08, roofBack: 0.2, back: 0.46, baseHalf: 0.29, roofHalf: 0.23 },
    wheels: { front: -0.37, back: 0.36, across: 0.31, radius: 0.155, halfWidth: 0.06, hasWhitewalls: true },
    mouth: { y: -0.6, z: 0.37, halfWidth: 0.16, wrap: 0.05 },
    fenders: 'shade',
    lamps: { x: 0.27, y: -0.5, z: 0.43, size: 0.062 },
    extras: ({ shade }) => [
      solid('body_bumper', CHROME, [0, -0.63, 0.16], [0.3, 0.025, 0.026], box(0.5)),
      solid('body_backbumper', CHROME, [0, 0.63, 0.18], [0.28, 0.025, 0.026], box(0.5)),
      solid('body_ornament', CHROME, [0, -0.44, 0.565], [0.018, 0.07, 0.022]),
      solid('body_spare', TIRE, [0, 0.6, 0.36], [0.12, 0.04, 0.12]),
      patch('body_sparecap', CHROME, { center: [0, 0.642, 0.36], right: [-0.07, 0, 0], up: [0, 0, 0.07], bulge: 0.01 }),
      ...onBothSides(sign => [solid('body_step', shade, [0.32 * sign, 0, 0.12], [0.055, 0.2, 0.02], box(0.4))]),
    ],
  },
  'cyber car': {
    look: 'a sharp, wedge-shaped cyber car with neon light bars',
    unit: 1_000,
    roundness: 0.2,
    hull: [[-0.6, 0.3, 0.14, 0.36], [-0.56, 0.34, 0.1, 0.4], [-0.2, 0.36, 0.1, 0.47], [0.2, 0.36, 0.1, 0.52], [0.52, 0.35, 0.12, 0.54], [0.58, 0.31, 0.18, 0.5]],
    cabin: { base: 0.42, top: 0.84, front: -0.36, roofFront: -0.06, roofBack: 0.06, back: 0.52, baseHalf: 0.32, roofHalf: 0.25 },
    wheels: { front: -0.36, back: 0.36, across: 0.33, radius: 0.155, halfWidth: 0.075 },
    mouth: { y: -0.625, z: 0.265, halfWidth: 0.2, wrap: 0.02 },
    fenders: 'shade',
    lamps: null,
    extras: ({ shade }) => [
      solid('body_front_glow', NEON, [0, -0.6, 0.355], [0.29, 0.03, 0.014], box(0.4)),
      solid('body_back_glow', NEON_RED, [0, 0.585, 0.46], [0.28, 0.02, 0.014], box(0.4)),
      solid('body_blade', shade, [0, -0.6, 0.095], [0.33, 0.06, 0.02], box(0.3)),
      ...onBothSides(sign => [solid('body_side_glow', NEON, [0.36 * sign, 0, 0.13], [0.014, 0.18, 0.012], box(0.4))]),
    ],
  },
  forklift: {
    look: 'a tiny, round forklift with a bubble cabin, small wheels and two forks like hands',
    unit: 1_120,
    roundness: 0.66,
    hull: [[-0.36, 0.18, 0.16, 0.38], [-0.3, 0.25, 0.1, 0.44], [-0.08, 0.29, 0.08, 0.48], [0.18, 0.29, 0.08, 0.49], [0.32, 0.25, 0.11, 0.46], [0.39, 0.17, 0.17, 0.38]],
    cabin: { base: 0.42, top: 0.96, front: -0.25, roofFront: -0.13, roofBack: 0.12, back: 0.29, baseHalf: 0.27, roofHalf: 0.2 },
    wheels: { front: -0.17, back: 0.22, across: 0.26, radius: 0.105, halfWidth: 0.05 },
    mouth: { y: -0.385, z: 0.32, halfWidth: 0.14, wrap: 0.05 },
    fenders: 'shade',
    lamps: { x: 0.2, y: -0.3, z: 0.375, size: 0.034 },
    extras: ({ paint }) => [
      solid('body_dome', paint, [0, -0.005, 0.93], [0.21, 0.15, 0.085]),
      solid('body_carriage', STEEL, [0, -0.39, 0.13], [0.27, 0.025, 0.03], box(0.4)),
      ...onBothSides(sign => [
        solid('body_mast', STEEL, [0.25 * sign, -0.38, 0.2], [0.024, 0.028, 0.13], box(0.4)),
        solid('body_forkback', CHROME, [0.23 * sign, -0.43, 0.16], [0.05, 0.018, 0.08], box(0.4)),
        solid('body_fork', CHROME, [0.23 * sign, -0.56, 0.09], [0.05, 0.15, 0.018], box(0.4)),
      ]),
    ],
  },
}

export const CARS = Object.entries(CAR_STYLES).map(([species, { look }]) => [species, look] as const)

const RIM_WINDOWS = Array.from({ length: 5 }, (_, at) => (at / 5) * 2 * Math.PI)

const wheelsOf = ({ front, back, across, radius, halfWidth, hasWhitewalls }: Wheels, { paint }: Coat) =>
  ([['fl', 1, front], ['fr', -1, front], ['bl', 1, back], ['br', -1, back]] as const).flatMap(([corner, sign, y]) => {
    const center: Vector = [across * sign, y, radius]
    const disc = (part: string, color: string, lift: number, size: number, bulge = 0) =>
      patch(`wheel_${corner}_${part}`, color, { center: [(across + halfWidth + lift) * sign, y, radius], right: [0, radius * size * sign, 0], up: [0, 0, radius * size], bulge })

    return [
      solid(`wheel_${corner}`, TIRE, center, [halfWidth, radius, radius], { rise: 0.35, isLyingAcross: true }),
      ...(hasWhitewalls ? [disc('wall', WHITE, 0.004, 0.8)] : []),
      disc('rim', RIM, 0.008, 0.62),
      ...RIM_WINDOWS.map(turn =>
        patch(`wheel_${corner}_window`, TIRE, {
          center: [(across + halfWidth + 0.013) * sign, y + Math.sin(turn) * radius * 0.4, radius + Math.cos(turn) * radius * 0.4],
          right: [0, radius * 0.13 * sign, 0], up: [0, 0, radius * 0.13],
        })),
      disc('hub', paint, 0.016, 0.17, 0.012),
    ].map(part => pivotAt(part, center))
  })

const sideWindowsOf = ({ paint }: Coat, { base, eaves, half, from, to }: { base: number; eaves: number; half: number; from: number; to: number }) => {
  const [middle, high] = [(base + eaves) / 2, (eaves - base) / 2]
  const length = to - from

  return onBothSides(sign => [
    patch('body_pillar', paint, { center: [(half + 0.008) * sign, from + length * 0.55, middle], right: [0, 0.026 * sign, 0], up: [0, 0, high], roundness: 0.3 }),
    ...[[0.24, 0.026], [0.4, 0.012]].map(([share, width]) =>
      patch('body_glare', GLARE, { center: [(half + 0.006) * sign, from + length * share!, middle], right: [0, width! * sign, 0], up: [0, high * 0.45, high * 0.62], roundness: 0.4 })),
  ])
}

const cabinOf = ({ base, top, front, roofFront, roofBack, back, baseHalf, roofHalf }: Cabin, coat: Coat) => {
  const eaves = top - Math.min(0.09, (top - base) * 0.19)
  const eavesFront = front + (roofFront - front) * ((eaves - base) / (top - base))
  const eavesBack = back + (roofBack - back) * ((eaves - base) / (top - base))
  const eavesHalf = baseHalf + (roofHalf - baseHalf) * ((eaves - base) / (top - base))

  return [
    hull('body_glass', GLASS, [[front, baseHalf * 0.94, base - 0.04, base + 0.02], [eavesFront, eavesHalf, base - 0.04, eaves], [eavesBack, eavesHalf, base - 0.04, eaves], [back, baseHalf * 0.94, base - 0.04, base + 0.02]], 0.35),
    hull('body_roof', coat.paint, [[eavesFront - 0.03, eavesHalf * 0.98, eaves - 0.035, eaves + 0.015], [roofFront, roofHalf, eaves - 0.03, top], [roofBack, roofHalf, eaves - 0.03, top], [eavesBack + 0.03, eavesHalf * 0.98, eaves - 0.035, eaves + 0.015]], 0.5),
    ...sideWindowsOf(coat, { base, eaves, half: eavesHalf, from: eavesFront, to: eavesBack }),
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
      patch('pupil_shine', WHITE, { center: onScreen(apart * sign - irisSize * 0.35, 0.4 + (irisSize * 0.42) / length, 0.066), right: [irisSize * 0.26, 0, 0], up: scaled(roundUp, 0.26) }),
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
    solid('body_lampring', CHROME, [lamps.x * sign, lamps.y, lamps.z], [lamps.size * 1.25, 0.05, lamps.size * 1.25], { rise: 0.8 }),
    patch('body_lamp', LAMP, { center: [lamps.x * sign, lamps.y - 0.036, lamps.z], right: [lamps.size, 0, 0], up: [0, 0, lamps.size], bulge: 0.028 }),
    solid('body_taillamp', TAIL_LAMP, [backHalf * 0.75 * sign, backY - 0.01, (top + bottom) / 2 + 0.05], [0.07, 0.025, 0.035], box(0.6)),
  ])
}

const SHARP_ROUNDNESS = 0.3
const FENDER_REACH = 1.15
const FENDER_RISE = 1.32

const fendersOf = ({ fenders, wheels: { front, back, across, radius, halfWidth } }: CarStyle, coat: Coat) => {
  if (fenders === 'none') return []

  return onBothSides(sign => [front, back].map(y => solid('body_fender', coat[fenders], [(across - 0.012) * sign, y, radius * FENDER_RISE], [halfWidth, radius * FENDER_REACH, radius * FENDER_REACH], { rise: 0.45, isLyingAcross: true })))
}

const halfWidthAt = (stations: readonly Station[], y: number) => {
  const at = Math.max(1, stations.findIndex(([end]) => end >= y))
  const [[fromY, fromHalf], [toY, toHalf]] = [stations[at - 1]!, stations[at]!]

  return fromHalf + ((toHalf - fromHalf) * (y - fromY)) / (toY - fromY)
}

const trimOf = ({ hull: stations, cabin, fenders }: CarStyle, { paint, shade }: Coat) => {
  if (fenders === 'none') return []

  const [backY, , backBottom, backTop] = stations.at(-1)!
  const [, , bottom, top] = stations[Math.floor(stations.length / 2)]!
  const onDoor = (color: string, name: string, y: number, share: number, halfLength: number, halfHeight: number) =>
    onBothSides(sign => [patch(name, color, { center: [(halfWidthAt(stations, y) + 0.004) * sign, y, bottom + (top - bottom) * share], right: [0, halfLength * sign, 0], up: [0, 0, halfHeight], roundness: 0.4 })])

  return [
    ...onDoor(shade, 'body_doorline', -0.13, 0.46, 0.006, (top - bottom) * 0.26),
    ...onDoor(shade, 'body_doorline', 0.13, 0.46, 0.006, (top - bottom) * 0.26),
    ...onDoor(CHROME, 'body_handle', 0.08, 0.62, 0.032, 0.011),
    ...onBothSides(sign => [solid('body_mirror', paint, [(cabin.baseHalf + 0.055) * sign, cabin.front + 0.07, cabin.base + 0.075], [0.045, 0.026, 0.034], box(0.7))]),
    patch('body_plate', WHITE, { center: [0, backY + 0.012, (backBottom + backTop) / 2 - 0.03], right: [-0.09, 0, 0], up: [0, 0, 0.034], roundness: 0.35 }),
  ]
}

export const buildCar = ({ id, species, paint = 'red' }: Pick<Identity, 'id' | 'species' | 'paint'>): PackedModel => {
  const style = CAR_STYLES[species] ?? CAR_STYLES['sedan']!
  const coat = PAINTS[paint]

  return {
    version: 1,
    id,
    unit: style.unit,
    parts: [
      hull('body', coat.paint, style.roundness < SHARP_ROUNDNESS ? style.hull : smoothStations(style.hull), style.roundness),
      ...cabinOf(style.cabin, coat),
      ...faceOf(style.cabin, coat),
      ...mouthOf(style.mouth),
      ...lampsOf(style),
      ...wheelsOf(style.wheels, coat),
      ...fendersOf(style, coat),
      ...trimOf(style, coat),
      ...style.extras(coat),
    ],
  }
}

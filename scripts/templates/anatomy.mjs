import { ball, limb, mirror, pointOn, shift } from './shapes.mjs'

export const HEAD = { at: [0, 0, 42], d: [46, 35, 31] }
export const BODY = { at: [0, 1, 13.5], d: [34, 29, 26] }
export const TOP = [0, -4, 54.6]
export const BELLY = [0, -15.4, 11]
export const onHead = pointOn(HEAD.at, HEAD.d)
export const onBody = pointOn(BODY.at, BODY.d)

const SNOUTS = {
  short: { at: [0, -14.5, 35], d: [25, 15, 13], nose: [0, -21.4, 39] },
  muzzle: { at: [0, -14.5, 35], d: [27, 15.5, 13.5], nose: [0, -21.6, 39.2] },
  long: { at: [0, -16, 35], d: [23, 19, 13], nose: [0, -25, 38.8] },
  wide: { at: [0, -14.5, 35], d: [31, 17, 15], nose: null },
}
const NOSE = [10.5, 6.4, 7.2]

export const addSmile = ({ add, between, chance }, { at, d }, { reach = 58, dip = 34, rise = 4 } = {}) => {
  const lip = pointOn(at, d)
  const [width, depth, smirk] = [reach * between(0.8, 1.06), dip * between(0.85, 1.15), between(-5, 5)]
  const curve = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map(share => lip(width * share, rise + smirk * share - (depth + rise) * (1 - share ** 2), 0.1))
  add('head_mouth', 'eye', [limb(curve, 1.5)], { detail: 0.35 })

  const toothSide = chance(0.5) ? 1 : -1
  if (chance(0.4)) add('head_tooth', 'shine', [limb([curve[3 + toothSide * 2], shift(curve[3 + toothSide * 2], [0, -0.3, 2.6])], [3, 1.6])], { detail: 0.35 })
}

export const addNose = ({ add }, at, d = NOSE) => add('head_nose', 'eye', [ball(at, d)], { detail: 0.4 })

export const addSnout = (kit, kind, role = 'light', name = 'head_snout') => {
  const { at, d: [wide, deep, high], nose } = SNOUTS[kind]
  const d = [wide * kit.between(0.92, 1.1), deep, high * kit.between(0.95, 1.06)]
  kit.add(name, role, [ball(at, d)], { detail: 0.5 })
  addSmile(kit, { at, d })
  if (nose) addNose(kit, nose)
}

const JAW = { at: [0, -10.4, 36], d: [29, 17, 15] }

export const addFace = (kit, { role = 'light', wide = 20, high = 23, hasSmile = true } = {}) => {
  kit.add('head_face', role, [ball([9.4, -9.4, 42.6], [wide, 16, high], { pair: true }), ball(JAW.at, JAW.d, { blend: 5 })], { detail: 0.6 })
  if (hasSmile) addSmile(kit, JAW, { reach: 48, dip: 26 })
}

export const addBase = (kit, options = {}) => {
  const { body = {}, head = {}, belly = 'light', eyes = {}, blush = true, sockets = true, armRole = 'main', legRole = 'main', arms = 'arm', legs = 'leg', cheeks = 22 } = options
  const { add, both } = kit
  const chubby = kit.between(0.88, 1.12)
  const eyeLean = kit.between(8, 20)
  const eyeSize = kit.between(0.9, 1.08)
  const [bodyWide, bodyDeep, bodyHigh] = body.d ?? BODY.d
  const { x = 11.8, y = -14.2, z = 44, d: usualEye = [10.8, 7, 14] } = eyes
  const d = usualEye.map(value => value * eyeSize)

  add('body', 'main', [ball(BODY.at, [bodyWide * chubby, bodyDeep, bodyHigh]), ball([0, 2, 24], [21, 19, 18], { blend: 8 })])
  if (belly) add('body_belly', belly, [ball([0, -5.2, 13], [25 * chubby, 21.6, 22]), ball([0, -2.5, 22], [15, 16, 15], { blend: 6 })])
  add('head', 'main', [ball(HEAD.at, head.d ?? HEAD.d), ball([12.5, -4.5, 36], [cheeks, 21, 18], { pair: true, blend: 7 })])
  if (sockets) both('head_socket', 'soft', side => [ball([(x + 0.6) * side, y + 4, z + 0.2], [d[0] * 1.72, 9.4, d[2] * 1.6], { turn: [0, eyeLean * side, 0] })], { detail: 0.5 })
  both('eye', 'eye', side => [ball([x * side, y, z], d, { turn: [0, eyeLean * side, 0] })], { detail: 0.4 })
  both('eye_iris', 'iris', side => [ball([(x - 0.5) * side, y - 0.75, z - 3], [d[0] * 0.74, 6, d[2] * 0.5], { turn: [0, eyeLean * side, 0] })], { detail: 0.3 })
  both('eye_shine', 'shine', side => [ball([x * side + 1.8, y - 2.4, z + 3.2], [4.4, 3.4, 5]), ball([x * side - 2, y - 2.8, z - 3], [1.9, 2.4, 2.1], { blend: 0 })], { detail: 0.3 })
  if (blush) both('head_blush', 'blush', side => [ball([18 * side, -11, 35.6], [8.4, 6, 5.4])], { detail: 0.5 })
  if (blush && kit.chance(0.4)) both('head_freckles', 'second', side => [[14.4, 39.4], [17.4, 40], [16, 37.4]].map(([away, high]) => ball([away * side, -14.6 + (away - 14.4) * 0.6, high - 6], [1.9, 2.6, 1.9], { blend: 0 })), { detail: 0.4, blend: 0 })
  if (arms) ARMS[arms](kit, armRole)
  if (legs) LEGS[legs](kit, legRole)
}

const digits = (side, x, y, z, apart, d) => [-1, 0, 1].map(at => ball([(x + at * apart) * side, y + Math.abs(at) * 1.2, z], d, { blend: 1.2 }))

const ARMS = {
  arm: ({ both }, role) => both('arm', role, side => [limb(mirror([[9.5, 0, 24.5], [17.5, -4.5, 19.5], [18, -11, 15]], side), [8, 10.4, 11.6]), ...digits(side, 17.6, -16.4, 13.4, 3.5, [4.6, 4.8, 5])]),
  long: ({ both }, role) => both('arm', role, side => [limb(mirror([[9.5, 0, 25], [19.5, -3, 18.5], [21, -8, 10.5]], side), [8, 9.6, 11.4]), ...digits(side, 20.8, -12.8, 7.8, 3.5, [4.6, 4.8, 5])]),
  flipper: ({ both }, role) => both('arm', role, side => [limb(mirror([[11, 1, 25], [18, -1, 18], [21, -3, 10]], side), [[7, 9, 9], [6, 11, 10], [4.5, 7, 6]])]),
  wing: ({ both }, role) => both('wing', role, side => [limb(mirror([[11, 1, 25], [17.5, 0, 18], [18.5, 1, 10]], side), [[7, 11, 9], [7, 15, 12], [4.5, 8, 6]])]),
}

const LEGS = {
  leg: ({ both }, role) => both('leg', role, side => [ball([11.5 * side, -3, 8], [16, 17, 15]), ball([13 * side, -10, 4.9], [15, 17, 9.6], { blend: 4 }), ...digits(side, 13, -17.2, 3.6, 4.5, [5.6, 6, 6.2])]),
  big: ({ both }, role) => both('leg', role, side => [ball([11.5 * side, -3, 8], [17, 17, 15.4]), ball([14 * side, -11, 5.2], [17, 21, 10.4], { blend: 4 }), ...digits(side, 14, -20.2, 3.8, 5, [6.2, 6.4, 6.6])]),
  bird: ({ both }, role) => both('leg', role, side => [ball([8.5 * side, -11, 2.6], [12, 15, 5.2]), ball([12.5 * side, -14.5, 2.4], [6, 9, 4.6], { blend: 2 }), ball([5 * side, -14.5, 2.4], [6, 9, 4.6], { blend: 2 })], { detail: 0.5 }),
}

export const addEars = (kit, kind, { role = 'main', inner = 'light', x, z, size = 1 } = {}) => {
  const scale = size * kit.between(0.94, 1.25)
  EARS[kind](kit, { role, inner, x, z, scale })
}

const EARS = {
  round: ({ both }, { role, inner, x = 15, z = 54.5, scale }) => {
    both('ear', role, side => [ball([x * side, 1.5, z], [13 * scale, 7.5, 13 * scale])])
    if (inner) both('ear_inner', inner, side => [ball([x * side, -1.4, z - 0.2], [7.8 * scale, 4.4, 7.8 * scale])], { detail: 0.5 })
  },
  pointy: ({ both }, { role, inner, x = 12, z = 52, scale }) => {
    both('ear', role, side => [limb(mirror([[x, 2, z], [x + 2.5, 2, z + 9 * scale], [x + 4.2, 2, z + 17 * scale]], side), [[14, 8, 12], [10.5, 6.5, 9], [3.4, 3.4, 3.4]])], { detail: 0.6 })
    if (inner) both('ear_inner', inner, side => [limb(mirror([[x + 0.6, -1.4, z + 3], [x + 2.6, -0.9, z + 8.5 * scale], [x + 3.8, 0, z + 13.5 * scale]], side), [[8, 4.4, 7], [6, 3.6, 6], [2.6, 2.6, 2.6]])], { detail: 0.5 })
  },
  long: ({ both }, { role, inner, scale }) => {
    both('ear', role, side => [limb(mirror([[7.5, 2.5, 53], [10.5, 3, 53 + 10 * scale], [12.5, 2.5, 53 + 18.6 * scale]], side), [[10, 7.5, 10], [11, 6.5, 12], [7, 5, 7]])])
    if (inner) both('ear_inner', inner, side => [limb(mirror([[8.6, -0.6, 58], [10.8, -0.2, 53 + 11 * scale], [12.2, -0.1, 53 + 16.8 * scale]], side), [[5, 3.4, 5], [6, 3.4, 7], [3.6, 3, 3.6]])], { detail: 0.5 })
  },
  side: ({ both }, { role, inner, x = 19, z = 47, scale }) => {
    both('ear', role, side => [limb(mirror([[x - 4, 2, z], [x + 3, 1, z + 2.5], [x + 8.5 * scale, 0.5, z + 1]], side), [[8, 7, 8], [9, 6.5, 9.5], [3.4, 3.4, 3.4]])], { detail: 0.6 })
    if (inner) both('ear_inner', inner, side => [limb(mirror([[x - 0.5, -1.8, z + 1.2], [x + 3.4, -2, z + 2.2], [x + 6.2 * scale, -1.2, z + 1.4]], side), [[4, 3.4, 4], [5, 3.6, 5.4], [2.4, 2.4, 2.4]])], { detail: 0.4 })
  },
  floppy: ({ both }, { role, scale }) =>
    both('ear', role, side => [limb(mirror([[13, 1, 54], [20.5, -1, 50], [22.5, -3, 42], [21.5, -4, 36.5 - 3 * (scale - 1)]], side), [[9, 8, 8], [8, 11, 9], [6.5, 13 * scale, 11], [5, 9, 7]])]),
}

export const addTail = (kit, kind, { role = 'main', tip, rings } = {}) => {
  const side = kit.chance(0.5) ? 1 : -1
  TAILS[kind](kit, { side, role, tip, rings })
}

const TAIL_PATHS = {
  bushy: { points: [[0, 10, 9], [13, 14, 9], [24, 10, 15], [27, 7, 25]], d: [9, 14, 17, 8] },
  thick: { points: [[0, 9, 10], [13, 15, 7.3], [24, 11, 7.8], [29, 4, 13]], d: [17, 14, 11, 7.5] },
  slim: { points: [[0, 11, 8], [14, 15, 7], [25, 11, 12], [26, 9, 22], [21, 9, 27]], d: [7, 6.5, 6.5, 6.5, 6.5] },
  tall: { points: [[0, 10, 8], [15, 14, 10], [24, 12, 22], [23, 10, 36], [28, 9, 42]], d: [10, 14, 17, 17, 9] },
}

const alongPath = ({ points, d }, share) => {
  const place = share * (points.length - 1)
  const at = Math.min(points.length - 2, Math.floor(place))
  const rest = place - at

  return { at: points[at].map((value, axis) => value + (points[at + 1][axis] - value) * rest), d: d[at] + (d[at + 1] - d[at]) * rest }
}

const drawPath = path => ({ add }, { side, role, tip, rings }) => {
  const { points, d } = TAIL_PATHS[path]
  add('tail', role, [limb(mirror(points, side), d)])
  if (tip) {
    const last = alongPath(TAIL_PATHS[path], 0.9)
    const end = alongPath(TAIL_PATHS[path], 1)
    add('tail_tip', tip, [limb(mirror([last.at, end.at, end.at.map((value, axis) => value + (end.at[axis] - last.at[axis]) * 0.8)], side), [last.d + 1.4, end.d + 1.2, 3.4])], { detail: 0.5 })
  }
  if (rings) {
    const shapes = [0.42, 0.62, 0.82].map(share => {
      const [from, to] = [alongPath(TAIL_PATHS[path], share - 0.03), alongPath(TAIL_PATHS[path], share + 0.03)]

      return limb(mirror([from.at, to.at], side), [from.d * 0.98 + 0.8, to.d * 0.98 + 0.8], { blend: 0 })
    })
    add('tail_rings', rings, shapes, { detail: 0.5, blend: 0 })
  }
}

const TAILS = {
  ...Object.fromEntries(Object.keys(TAIL_PATHS).map(path => [path, drawPath(path)])),
  puff: ({ add }, { side, role }) => add('tail', role, [ball([13 * side, 11, 10], [13, 12, 13]), ball([17 * side, 9, 13], [8, 8, 8], { blend: 2 }), ball([17.5 * side, 9.5, 7.5], [8, 8, 8], { blend: 2 })]),
  stub: ({ add }, { side, role }) => add('tail', role, [limb([[6 * side, 12, 10], [15 * side, 13, 13]], [9, 7])]),
}

export const addHorns = ({ both }, role, { x = 9.5, height = 9.5 } = {}) =>
  both('head_horn', role, side => [limb(mirror([[x, 3, 53], [x + 3, 3.5, 53 + height * 0.55], [x + 3.7, 1.8, 53 + height]], side), [8.5, 6.5, 4])], { detail: 0.6 })

export const addStripes = ({ add }, role, { isOnBody = true } = {}) => {
  const forehead = [[-34, 38], [0, 32], [34, 38]].map(([around, end]) => limb([onHead(around, 68, 0), onHead(around, 52, 0.3), onHead(around, end, 0.1)], [3.4, 4.4, 2.6]))
  const cheeks = [1, -1].flatMap(side => [[6, 0.1], [-14, 1.4]].map(([up, lift]) => limb([onHead(100 * side, up, lift), onHead(74 * side, up, lift + 0.3), onHead(52 * side, up - 2, lift + 0.2)], [4, 4.4, 2.8])))
  add('head_stripes', role, [...forehead, ...cheeks], { detail: 0.45, blend: 0 })
  if (isOnBody) add('body_stripes', role, [1, -1].flatMap(side => [26, 2].map(up => limb([onBody(112 * side, up, 0.8), onBody(86 * side, up, 1), onBody(62 * side, up - 3, 0.6)], [4.8, 5, 3]))), { detail: 0.45, blend: 0 })
}

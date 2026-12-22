import { ball, limb, mirror, pointOn } from './shapes.mjs'

export const HEAD = { at: [0, 0, 42], d: [41, 34, 31] }
export const BODY = { at: [0, 1, 14.5], d: [31, 27, 27] }
export const TOP = [0, -4, 54.6]
export const BELLY = [0, -15.4, 11]
export const onHead = pointOn(HEAD.at, HEAD.d)
export const onBody = pointOn(BODY.at, BODY.d)

const SNOUTS = {
  short: { shapes: [ball([0, -15, 35.3], [19, 14, 11.5])], nose: [0, -21.4, 38.2] },
  muzzle: { shapes: [ball([4.2, -15.5, 34.8], [11.5, 12, 10], { pair: true }), ball([0, -15.5, 37], [12, 12, 9], { blend: 4 })], nose: [0, -21.2, 38.6] },
  long: { shapes: [ball([0, -14.5, 35.6], [19, 14, 12]), ball([0, -20.5, 36], [11, 11, 8.6], { blend: 5 })], nose: [0, -25.6, 38] },
  wide: { shapes: [ball([5, -15.5, 35], [17, 14, 13], { pair: true }), ball([0, -15.5, 35.4], [18, 14, 13])], nose: null },
}

export const addSnout = ({ add }, kind, role = 'light', name = 'head_snout') => {
  const { shapes, nose } = SNOUTS[kind]
  add(name, role, shapes, { detail: 0.5 })
  if (nose) add('head_nose', 'eye', [ball(nose, [5.6, 4, 3.9])], { detail: 0.4 })
}

export const addFace = ({ add }, { role = 'light', wide = 17, high = 21 } = {}) =>
  add('head_face', role, [ball([7.6, -9.6, 42.6], [wide, 15.6, high], { pair: true }), ball([0, -10.4, 36.5], [24, 15, 14], { blend: 5 })], { detail: 0.6 })

export const addBase = (kit, options = {}) => {
  const { body = {}, head = {}, belly = 'light', eyes = {}, blush = true, armRole = 'main', legRole = 'main', arms = 'arm', legs = 'leg', cheeks = 19 } = options
  const { add, both } = kit
  const chubby = kit.between(0.96, 1.06)
  const [bodyWide, bodyDeep, bodyHigh] = body.d ?? BODY.d
  const { x = 10, y = -14.6, z = 43.6, d = [9.5, 7, 11.5] } = eyes

  add('body', 'main', [ball(BODY.at, [bodyWide * chubby, bodyDeep, bodyHigh]), ball([0, 2, 24], [22, 20, 20], { blend: 8 })])
  if (belly) add('body_belly', belly, [ball([0, -4.6, 14.5], [23 * chubby, 21, 23]), ball([0, -2.5, 22], [15, 16, 15], { blend: 6 })])
  add('head', 'main', [ball(HEAD.at, head.d ?? HEAD.d), ball([11, -5, 36.5], [cheeks, 20, 17], { pair: true, blend: 7 })])
  both('eye', 'eye', side => [ball([x * side, y, z], d)], { detail: 0.4 })
  both('eye_shine', 'shine', side => [ball([x * side + 1.7, y - 2.6, z + 2.6], [4.2, 3.4, 4.8])], { detail: 0.3 })
  if (blush) both('head_blush', 'blush', side => [ball([15 * side, -11.8, 36], [8, 6, 5.5])], { detail: 0.5 })
  if (arms) ARMS[arms](kit, armRole)
  if (legs) LEGS[legs](kit, legRole)
}

const ARMS = {
  arm: ({ both }, role) => both('arm', role, side => [limb(mirror([[9.5, 0, 24], [15.5, -7, 19.5], [15, -13, 17.5]], side), [9, 8.5, 7.5])]),
  long: ({ both }, role) => both('arm', role, side => [limb(mirror([[9.5, 0, 25], [18, -4, 18], [18.5, -9, 10]], side), [9, 8.5, 8])]),
  flipper: ({ both }, role) => both('arm', role, side => [limb(mirror([[11, 1, 25], [18, -1, 18], [21, -3, 10]], side), [[7, 9, 9], [6, 11, 10], [4.5, 7, 6]])]),
  wing: ({ both }, role) => both('wing', role, side => [limb(mirror([[11, 1, 25], [17.5, 0, 18], [18.5, 1, 10]], side), [[7, 11, 9], [7, 15, 12], [4.5, 8, 6]])]),
}

const LEGS = {
  leg: ({ both }, role) => both('leg', role, side => [ball([11 * side, -4, 8.2], [14, 16, 15]), ball([12 * side, -10, 4.9], [12.5, 15, 8.4], { blend: 4 })]),
  big: ({ both }, role) => both('leg', role, side => [ball([11 * side, -4, 8.2], [15, 16, 15]), ball([13 * side, -11, 5.4], [16, 19, 10], { blend: 4 })]),
  bird: ({ both }, role) => both('leg', role, side => [ball([8.5 * side, -11, 2.6], [12, 15, 5.2]), ball([12.5 * side, -14.5, 2.4], [6, 9, 4.6], { blend: 2 }), ball([5 * side, -14.5, 2.4], [6, 9, 4.6], { blend: 2 })], { detail: 0.5 }),
}

export const addEars = (kit, kind, { role = 'main', inner = 'light', x, z, size = 1 } = {}) => {
  const scale = size * kit.between(0.95, 1.06)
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

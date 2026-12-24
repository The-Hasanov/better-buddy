import { addBase, addEars, addFace, addHorns, addSnout, addStripes, addTail, onBody, onHead, TOP } from './anatomy.mjs'
import { ball, limb, mirror } from './shapes.mjs'

const socksFor = kit => (kit.chance(0.5) ? { legRole: 'second' } : { armRole: 'second', legRole: 'second' })
const addBeak = ({ add }, role = 'accent') => add('head_beak', role, [limb([[0, -17, 39], [0, -21.5, 37.6], [0, -23.6, 35.4]], [[9, 7, 7], [6.4, 6, 5.4], [3, 3, 3]])], { detail: 0.4 })
const addBrows = ({ both }, role = 'light') => both('head_brow', role, side => [ball(onHead(30 * side, 40, 0.2), [8.6, 5.4, 5.6])], { detail: 0.45 })
const addCheeks = ({ both }, role = 'light', d = [15, 13, 15]) => both('head_cheek', role, side => [ball([14 * side, -8.4, 36.4], d)], { detail: 0.5 })
const addSpots = ({ add }, name, role, spots) => add(name, role, spots.map(([at, size]) => ball(at, size, { blend: 0 })), { detail: 0.45, blend: 0 })
const addTuft = ({ add }, role, [x, y, z] = TOP) =>
  add('head_tuft', role, [[-4, 5], [0, 8], [4, 5]].map(([away, height]) => limb([[x + away * 0.5, y, z], [x + away, y, z + height * 0.6], [x + away * 1.5, y - 1, z + height]], [5.6, 4.6, 2.8], { blend: 2 })), { detail: 0.45 })
const addShell = ({ add }) => {
  add('body_shell', 'second', [ball([0, 8.4, 17], [50, 21, 38])])
  add('body_rim', 'light', [limb([[-19, 1.6, 17], [-13, 1.6, 29], [13, 1.6, 29], [19, 1.6, 17], [13, 1.6, 4.4], [-13, 1.6, 4.4], [-19, 1.6, 17]], 5)], { detail: 0.6 })
}
const addSpreadWings = ({ both }, role, tipRole) => {
  both('wing', role, side => [limb(mirror([[9, 7, 21], [18, 8.4, 31], [29, 8, 36.4]], side), [[10, 7, 11], [11, 6.6, 13], [8, 5.4, 9]]), limb(mirror([[15, 8.4, 25], [21, 8.4, 18]], side), [[10, 5.6, 11], [5, 4, 6]], { blend: 2 })], { detail: 0.6 })
  both('wing_feathers', tipRole, side => [[[25, 32], [34, 33.4]], [[23, 27.6], [32, 26.4]], [[20, 23], [27.6, 20]]].map(([from, to]) => limb(mirror([[from[0], 8, from[1]], [to[0], 7.6, to[1]]], side), [[8.4, 5.4, 7], [4.4, 3.8, 4.4]], { blend: 1 })), { detail: 0.5, blend: 1 })
}
const addNostrils = ({ both }, y = -22.4, z = 38, x = 4) => both('head_nostril', 'eye', side => [ball([x * side, y, z], [2.8, 2.6, 3])], { detail: 0.4 })

export const SPECIES = {
  'baby dragon': kit => {
    addBase(kit)
    addSnout(kit, 'short')
    addHorns(kit, 'light')
    kit.both('wing', 'second', side => [limb(mirror([[8, 9, 22], [18, 10.5, 32], [33, 10, 39]], side), [6, 5, 3.6]), limb(mirror([[10, 10, 21], [20, 10.5, 28], [29.5, 10, 33]], side), [[6, 4.6, 8], [8, 4.6, 11], [4, 3.6, 7]], { blend: 3 })], { detail: 0.6 })
    addTail(kit, 'thick', { tip: 'second' })
  },
  'baby yeti': kit => {
    addBase(kit, { legs: 'big', legRole: 'second', armRole: 'main', arms: 'long' })
    addFace(kit)
    kit.add('head_nose', 'eye', [ball([0, -18.6, 38], [5, 3.6, 3.6])], { detail: 0.4 })
    addHorns(kit, 'second', { x: 13, height: 8 })
    kit.both('head_fur', 'main', side => [[15, 30], [17.5, 36], [16, 24.8 + 5]].map(([x, z], at) => limb(mirror([[x, -3, z + 6], [x + 5.5, -3.5, z + 1 - at]], side), [9, 3.6], { blend: 2 })))
  },
  'bear cub': kit => {
    addBase(kit, socksFor(kit))
    addSnout(kit, 'muzzle')
    addEars(kit, 'round')
    addTail(kit, 'stub')
  },
  panda: kit => {
    addBase(kit, { armRole: 'second', legRole: 'second', blush: false })
    kit.both('head_patch', 'second', side => [ball([11.4 * side, -11.6, 41.6], [18.4, 9.6, 21], { turn: [0, 20 * side, 0] })], { detail: 0.5 })
    addSnout(kit, 'muzzle')
    addEars(kit, 'round', { role: 'second', inner: null })
    addTail(kit, 'stub', { role: 'light' })
  },
  'red panda': kit => {
    addBase(kit, { armRole: 'second', legRole: 'second' })
    addCheeks(kit)
    addSnout(kit, 'muzzle')
    addBrows(kit)
    addEars(kit, 'pointy', { size: 0.72, x: 13 })
    addTail(kit, 'bushy', { rings: 'second' })
  },
  'wolf pup': kit => {
    addBase(kit, socksFor(kit))
    addCheeks(kit)
    addSnout(kit, 'long')
    addEars(kit, 'pointy')
    kit.add('body_chest', 'light', [[-5, 25], [0, 21.5], [5, 25]].map(([x, z]) => limb([[x, -7.5, z + 3], [x * 1.1, -13.6, z - 4]], [9, 4], { blend: 2 })), { detail: 0.5 })
    addTail(kit, 'bushy', { tip: 'light' })
  },
  'fox kit': kit => {
    addBase(kit, { armRole: 'second', legRole: 'second' })
    addCheeks(kit, 'light', [17, 14, 14])
    addSnout(kit, 'long')
    addEars(kit, 'pointy', { size: 1.05, inner: 'second' })
    addTail(kit, 'bushy', { tip: 'light' })
  },
  'fennec fox': kit => {
    addBase(kit, { legRole: 'second' })
    addSnout(kit, 'long')
    kit.both('ear', 'main', side => [limb(mirror([[11, 2, 51], [17, 2, 62], [23, 2, 73]], side), [[16, 8, 13], [15, 7, 14], [4, 4, 4]])])
    kit.both('ear_inner', 'light', side => [limb(mirror([[13, -1.6, 56], [17.4, -1.4, 63], [21.4, -0.4, 70]], side), [[8, 4.4, 8], [8.6, 4.2, 9], [3, 3, 3]])], { detail: 0.5 })
    addTail(kit, 'bushy', { tip: 'second' })
  },
  'tiger cub': kit => {
    addBase(kit)
    addSnout(kit, 'muzzle')
    addEars(kit, 'round', { size: 0.95 })
    addStripes(kit, 'second')
    addTail(kit, 'slim', { rings: 'second' })
  },
  'lion cub': kit => {
    addBase(kit)
    kit.add('head_mane', 'second', Array.from({ length: 13 }, (_, at) => {
      const turn = (at / 13) * 2 * Math.PI

      return ball([Math.sin(turn) * 20.5, 4, 42 + Math.cos(turn) * 16], [14, 15, 14], { blend: 3 })
    }))
    addSnout(kit, 'muzzle')
    addEars(kit, 'round', { x: 14, z: 57, size: 0.85 })
    addTail(kit, 'slim', { tip: 'second' })
  },
  kitten: kit => {
    addBase(kit, socksFor(kit))
    addSnout(kit, 'muzzle')
    addEars(kit, 'pointy', { size: 0.8, inner: 'blush', x: 12.5 })
    addStripes(kit, 'second', { isOnBody: false })
    addTail(kit, 'slim', { tip: 'light' })
  },
  koala: kit => {
    addBase(kit)
    kit.add('head_face', 'light', [ball([0, -11.6, 34], [21, 12, 10])], { detail: 0.5 })
    kit.add('head_nose', 'eye', [ball([0, -17.6, 38.4], [8.4, 6.6, 11])], { detail: 0.4 })
    addEars(kit, 'round', { x: 19.6, z: 49.5, size: 1.24 })
    addTail(kit, 'stub')
  },
  fawn: kit => {
    addBase(kit, { legRole: 'second' })
    addSnout(kit, 'long')
    addEars(kit, 'side', { z: 48, inner: 'blush' })
    kit.both('head_antler', 'second', side => [limb(mirror([[7, 2, 53], [9.5, 2, 60], [12.5, 1.5, 65]], side), [4.6, 4, 3]), limb(mirror([[9, 2, 58.5], [6, 0, 63.5]], side), [3.6, 2.8], { blend: 1 })], { detail: 0.4 })
    addSpots(kit, 'body_spots', 'light', [1, -1].flatMap(side => [[70, 32], [92, 14], [64, 2]].map(([around, up]) => [onBody(around * side, up, 0.4), [5.4, 5.4, 5.4]])))
    addSpots(kit, 'head_spots', 'light', [[-20, 48], [20, 48], [0, 40]].map(([around, up]) => [onHead(around, up, 0.2), [5, 5, 4.6]]))
    addTail(kit, 'stub', { role: 'light' })
  },
  bunny: kit => {
    addBase(kit, kit.chance(0.5) ? { legs: 'big' } : { legs: 'big', legRole: 'second' })
    addSnout(kit, 'muzzle')
    addEars(kit, 'long', { inner: 'blush' })
    addTail(kit, 'puff', { role: 'light' })
  },
  puppy: kit => {
    addBase(kit, socksFor(kit))
    kit.add('head_patch', 'second', [ball([10.4, -12, 43.8], [15.5, 9, 18])], { detail: 0.5 })
    addSnout(kit, 'long')
    addEars(kit, 'floppy', { role: 'second' })
    addTail(kit, 'slim', { tip: 'light' })
  },
  otter: kit => {
    addBase(kit)
    kit.add('head_muzzle', 'light', [ball([5, -14.5, 34.8], [18, 14, 14], { pair: true }), ball([0, -14, 37], [16, 14, 12])], { detail: 0.5 })
    kit.add('head_nose', 'eye', [ball([0, -21, 39.4], [7.4, 4.4, 5])], { detail: 0.4 })
    addEars(kit, 'round', { x: 19, z: 48, size: 0.62, inner: null, role: 'second' })
    addTail(kit, 'thick', { role: 'second' })
  },
  raccoon: kit => {
    addBase(kit, { armRole: 'second', blush: false })
    kit.both('head_mask', 'second', side => [limb(mirror([[5, -13.4, 41], [12, -11.6, 40.4], [20, -6, 36.6]], side), [[12, 8.4, 15], [14, 9.6, 18], [7, 8, 9]])], { detail: 0.5 })
    addBrows(kit)
    addSnout(kit, 'long')
    addEars(kit, 'round', { size: 0.95 })
    addTail(kit, 'bushy', { rings: 'second' })
  },
  hedgehog: kit => {
    addBase(kit)
    addFace(kit)
    kit.add('head_nose', 'eye', [ball([0, -19.4, 37.6], [5.4, 5, 4.6])], { detail: 0.4 })
    const quills = (point, rows, length) => rows.flatMap(([up, count, spread]) => Array.from({ length: count }, (_, at) => {
      const around = 180 - spread / 2 + (count === 1 ? spread / 2 : (at / (count - 1)) * spread)

      return limb([point(around, up, -2), point(around, up, length * 0.5), point(around, up, length)], [8.4, 6.4, 3], { blend: 1.5 })
    }))
    kit.add('head_quills', 'second', quills(onHead, [[72, 5, 250], [46, 9, 236], [18, 9, 200], [-10, 7, 176]], 6), { detail: 0.6 })
    kit.add('body_quills', 'second', quills(onBody, [[34, 6, 170], [8, 7, 176], [-18, 6, 160]], 5.4), { detail: 0.6 })
  },
  hamster: kit => {
    addBase(kit, { body: { d: [35, 28, 27] }, cheeks: 24 })
    addCheeks(kit, 'light', [19, 16, 17])
    addSnout(kit, 'muzzle')
    addEars(kit, 'round', { x: 16, z: 54, size: 0.82, inner: 'blush', role: 'second' })
    addTail(kit, 'stub', { role: 'light' })
  },
  mouse: kit => {
    addBase(kit)
    addSnout(kit, 'long')
    addEars(kit, 'round', { x: 17.5, z: 55, size: 1.42, inner: 'blush' })
    addTail(kit, 'slim', { role: 'second' })
  },
  squirrel: kit => {
    addBase(kit)
    addCheeks(kit)
    addSnout(kit, 'muzzle')
    addEars(kit, 'pointy', { size: 0.78, role: 'second', inner: null, x: 11 })
    addTail(kit, 'tall', { role: 'second' })
  },
  'cloud lamb': kit => {
    addBase(kit, { belly: null, legRole: 'second', armRole: 'second' })
    addSnout(kit, 'short')
    addEars(kit, 'side', { z: 44, role: 'second', inner: 'blush' })
    kit.add('head_wool', 'light', [[-11, 53], [11, 53], [-5, 58], [5, 58], [0, 54]].map(([x, z]) => ball([x, -1, z], [13, 15, 11.5], { blend: 1.5 })).concat([ball([0, 9, 48], [30, 18, 22], { blend: 3 })]))
    kit.add('body_wool', 'light', [-1, 1].flatMap(side => [[4, 12], [4, 22], [12, 8], [13, 17], [10, 24]].map(([x, z]) => ball([x * side, x > 8 ? 0 : -5, z], [14, x > 8 ? 25 : 19, 13], { blend: 1.5 }))).concat([ball([0, 9, 16], [26, 18, 26], { blend: 3 }), ball([0, -7, 15], [18, 18, 22], { blend: 2 })]))
  },
  calf: kit => {
    addBase(kit, { legRole: 'second' })
    kit.add('head_patch', 'second', [ball([10.6, -11.4, 45], [17, 10, 20])], { detail: 0.5 })
    addSnout(kit, 'wide')
    addNostrils(kit)
    addEars(kit, 'side', { z: 47, inner: 'blush' })
    addHorns(kit, 'light', { x: 8.5, height: 8 })
    addSpots(kit, 'body_patches', 'second', [[onBody(78, 20, -2.4), [9, 12, 11]], [onBody(-84, 2, -2.4), [9, 13, 12]]])
    addTail(kit, 'slim', { tip: 'second' })
  },
  piglet: kit => {
    addBase(kit, socksFor(kit))
    kit.add('head_snout', 'light', [ball([0, -16.4, 37], [16, 12, 12.4])], { detail: 0.45 })
    addNostrils(kit, -22, 37.6, 3)
    kit.both('ear', 'second', side => [limb(mirror([[12, 1, 53], [16.5, -1.6, 58.5], [19.5, -6.6, 56]], side), [[11, 6.6, 8], [9.4, 5.6, 7], [3.4, 3.4, 3.4]])], { detail: 0.5 })
    addTail(kit, 'stub', { role: 'second' })
  },
  'elephant calf': kit => {
    addBase(kit)
    kit.add('head_snout', 'main', [limb([[0, -14, 38.6], [0, -21.4, 35], [0, -24.4, 28.4], [0, -29, 25]], [13, 10.4, 8.4, 7.4])], { detail: 0.5 })
    kit.both('head_tusk', 'light', side => [limb(mirror([[6.6, -15, 34.6], [8, -19.6, 31.6], [8.2, -22.6, 32]], side), [4.6, 4, 2.8])], { detail: 0.4 })
    kit.both('ear', 'main', side => [ball([20.4 * side, 2.6, 43], [15.6, 6.6, 26]), ball([22 * side, 2.6, 50], [12, 6, 12], { blend: 4 })])
    kit.both('ear_inner', 'blush', side => [ball([20.8 * side, 0.2, 43.4], [9.6, 4.6, 18])], { detail: 0.5 })
    kit.both('leg_nails', 'light', side => [8.2, 12.4, 16.4].map(x => ball([x * side, -16.6, 3], [4, 3.6, 3.8], { blend: 0 })), { detail: 0.45, blend: 0 })
    addTail(kit, 'slim', { tip: 'second' })
  },
  monkey: kit => {
    addBase(kit, { arms: 'long' })
    addFace(kit)
    kit.both('head_nostril', 'eye', side => [ball([1.8 * side, -18.2, 38], [2.6, 2.4, 2.6])], { detail: 0.4 })
    addEars(kit, 'round', { x: 20.4, z: 43, size: 1.02 })
    addTuft(kit, 'main', [0, 1, 56])
    addTail(kit, 'slim', { role: 'second' })
  },
  sloth: kit => {
    addBase(kit, { arms: 'long', blush: false })
    addFace(kit, { wide: 18, high: 22 })
    kit.both('head_stripe', 'second', side => [limb(mirror([[9, -13, 43], [14.6, -11.4, 39], [20, -7, 34.4]], side), [[15, 8.4, 16.6], [11, 9, 12], [5, 6, 6]])], { detail: 0.5 })
    kit.add('head_nose', 'eye', [ball([0, -18.8, 38], [6.4, 4.4, 4.4])], { detail: 0.4 })
    kit.both('arm_claws', 'light', side => [-3.4, 0, 3.4].map(away => limb(mirror([[18.6 + away * 0.8, -11.6, 7.4], [18.8 + away, -14.8, 4.4]], side), [3.4, 2.6], { blend: 0 })), { detail: 0.4, blend: 0 })
    addTuft(kit, 'main', [0, -4, 56])
  },
  capybara: kit => {
    addBase(kit, { body: { d: [34, 29, 27] }, legRole: 'second' })
    kit.add('head_snout', 'light', [ball([4.4, -15.6, 36.4], [18, 17, 16], { pair: true }), ball([0, -16, 37], [18, 17, 16])], { detail: 0.5 })
    addNostrils(kit, -24, 40, 4.4)
    addEars(kit, 'round', { x: 14, z: 55.5, size: 0.62, inner: null, role: 'second' })
  },
  'penguin chick': kit => {
    addBase(kit, { arms: 'flipper', legs: 'bird', legRole: 'accent', armRole: 'second' })
    addFace(kit)
    addBeak(kit)
    addTuft(kit, 'main', [0, 1, 56])
  },
  owlet: kit => {
    addBase(kit, { arms: 'wing', armRole: 'second', legs: 'bird', legRole: 'accent', blush: false, eyes: { x: 9.4, y: -15.4, d: [10.6, 7, 12.4] } })
    addFace(kit, { wide: 19, high: 24 })
    addBeak(kit)
    kit.both('ear', 'second', side => [limb(mirror([[11, 0, 53], [15, -1, 59], [18.4, -1, 64.6]], side), [[12, 8, 9], [8, 6, 7], [3, 3, 3]])], { detail: 0.5 })
    addSpots(kit, 'body_feathers', 'second', [[-6, 20], [0, 20], [6, 20], [-3, 14.6], [3, 14.6]].map(([x, z]) => [[x, (z > 18 ? -14 : -15.2) + Math.abs(x) * 0.22, z], [4, 3.4, 3.6]]))
    addTail(kit, 'stub', { role: 'second' })
  },
  duckling: kit => {
    addBase(kit, { arms: 'wing', legs: 'bird', legRole: 'accent' })
    kit.add('head_bill', 'accent', [ball([0, -17.6, 36.6], [15, 13, 6.4]), ball([0, -21.6, 36.4], [17, 9, 5], { blend: 3 })], { detail: 0.45 })
    addTuft(kit, 'main', [0, 1, 56])
    addTail(kit, 'stub')
  },
  parrot: kit => {
    addBase(kit, { arms: 'wing', armRole: 'second', legs: 'bird', legRole: 'accent' })
    addFace(kit, { wide: 15, high: 18 })
    kit.add('head_beak', 'accent', [limb([[0, -15.6, 40.4], [0, -21.6, 39.4], [0, -23.2, 35.2]], [[11, 9, 9], [8.4, 7.4, 8], [3.4, 3.4, 3.4]])], { detail: 0.4 })
    addTuft(kit, 'second', [0, 3, 56])
    kit.both('wing_tip', 'accent', side => [limb(mirror([[19, 0.6, 13], [19.4, 1.4, 7]], side), [[7.4, 11, 7], [4, 6, 4]])], { detail: 0.5 })
    addTail(kit, 'thick', { role: 'second', tip: 'accent' })
  },
  frog: kit => {
    addBase(kit, { eyes: { x: 12, y: -8.6, z: 56, d: [9.4, 7, 10.4] }, legs: 'big', legRole: 'second' })
    kit.add('head_bumps', 'main', [ball([12, -3, 54.6], [15, 14.6, 16], { pair: true })])
    kit.add('head_face', 'light', [ball([0, -9.4, 35.4], [32, 18, 13])], { detail: 0.6 })
    kit.both('head_nostril', 'eye', side => [ball([2.8 * side, -17.6, 41], [2.6, 2.4, 2.6])], { detail: 0.4 })
  },
  axolotl: kit => {
    addBase(kit)
    kit.add('head_face', 'light', [ball([0, -10.4, 35.6], [30, 15, 11])], { detail: 0.6 })
    kit.both('head_nostril', 'eye', side => [ball([2.4 * side, -17.4, 39.6], [2.6, 2.4, 2.6])], { detail: 0.4 })
    kit.both('ear', 'second', side => [[53, 60, 22], [46, 48.6, 26], [38, 37.4, 24.6]].map(([from, to, reach]) => limb(mirror([[14, 3, from], [reach - 3, 2.4, (from + to) / 2 + 1], [reach, 2, to]], side), [8.4, 8.6, 7], { blend: 0 })), { detail: 0.6, blend: 0 })
    addTail(kit, 'thick', { tip: 'second' })
  },
  turtle: kit => {
    addBase(kit)
    addSnout(kit, 'short')
    kit.both('head_nostril', 'eye', side => [ball([2.4 * side, -21.4, 37.8], [2.4, 2.4, 2.4])], { detail: 0.4 })
    addShell(kit)
    addTail(kit, 'stub')
  },
  unicorn: kit => {
    addBase(kit, { legRole: 'second' })
    addSnout(kit, 'long')
    addEars(kit, 'pointy', { size: 0.66, inner: 'blush', x: 13.5 })
    kit.add('head_horn', 'light', [limb([[0, -10, 53], [0, -12.6, 58.6], [0, -14.4, 63]], [7.8, 5.6, 2.8])], { detail: 0.4 })
    kit.add('head_mane', 'second', [[-2, -6, 57, 12], [6, -8, 54.6, 11], [-5, 4, 57.6, 13], [-14, 6, 51, 14], [-19, 6, 42, 13], [-19, 5, 33, 11]].map(([x, y, z, d]) => ball([x, y, z], [d, d, d], { blend: 2.5 })))
    addTail(kit, 'bushy', { role: 'second' })
  },
  'baby dinosaur': kit => {
    addBase(kit, socksFor(kit))
    addSnout(kit, 'wide')
    addNostrils(kit)
    kit.add('head_plates', 'second', [[-2, 57.4, 8], [7, 56.6, 9.6], [15, 50, 10]].map(([y, z, d]) => ball([0, y, z], [5.4, d, d + 3], { blend: 0 })), { detail: 0.5, blend: 0 })
    kit.add('body_plates', 'second', [[14, 28, 9], [15.6, 19, 10]].map(([y, z, d]) => ball([0, y, z], [5.4, d, d + 2], { blend: 0 })), { detail: 0.5, blend: 0 })
    addSpots(kit, 'body_spots', 'second', [1, -1].flatMap(side => [[74, 26], [88, 4]].map(([around, up]) => [onBody(around * side, up, 0.4), [6.4, 6.4, 6.4]])))
    addTail(kit, 'thick', { rings: 'second' })
  },
  'mushroom sprite': kit => {
    addBase(kit, { belly: null })
    addFace(kit, { wide: 15, high: 17 })
    kit.add('head_cap', 'second', [ball([0, 0, 54.4], [55, 47, 19]), ball([0, 1, 57.6], [34, 30, 13], { blend: 6 })])
    addSpots(kit, 'head_spots', 'light', [[-14, -14, 59.4, 10], [2.4, -18.4, 58.6, 9], [17, -11.4, 59, 10.6], [-22.4, 0, 57.4, 9]].map(([x, y, z, d]) => [[x, y, z], [d, d, d * 0.7]]))
    kit.both('head_nostril', 'eye', side => [ball([1.6 * side, -18, 38.4], [2.2, 2.2, 2.2])], { detail: 0.35 })
  },
  'seal pup': kit => {
    addBase(kit, { arms: 'flipper', legs: null })
    addSnout(kit, 'muzzle')
    addBrows(kit)
    addSpots(kit, 'body_spots', 'second', [1, -1].flatMap(side => [[70, 30], [94, 12], [72, 2]].map(([around, up]) => [onBody(around * side, up, 0.4), [6, 6, 6]])))
    kit.add('tail', 'second', [1, -1].map(side => limb([[0, 12, 5], [9 * side, 14, 4.4], [21 * side, 8, 4.4]], [[10, 10, 7], [9, 10, 6], [11, 8, 5]], { blend: 2 })))
  },
  bat: kit => {
    addBase(kit)
    addFace(kit, { wide: 15, high: 18 })
    kit.add('head_nose', 'eye', [ball([0, -18.4, 38.4], [4.6, 3.6, 3.4])], { detail: 0.4 })
    kit.both('head_fang', 'shine', side => [limb(mirror([[3, -17.4, 34.4], [3, -18, 31.4]], side), [2.8, 2.4])], { detail: 0.35 })
    addEars(kit, 'pointy', { size: 1.08, inner: 'blush', x: 12 })
    kit.both('wing', 'second', side => [limb(mirror([[8, 8, 22], [19, 9.6, 35], [35, 9, 41]], side), [6.4, 5.4, 3.6]), limb(mirror([[17, 9, 32], [18.6, 9, 24], [18, 9, 16.6]], side), [[12, 4.6, 8], [11, 4.6, 10], [3.4, 3.4, 3.4]], { blend: 2 }), limb(mirror([[25, 9, 35.6], [27, 9, 29], [27, 9, 21.6]], side), [[12, 4.6, 7], [11, 4.6, 9], [3.4, 3.4, 3.4]], { blend: 2 }), limb(mirror([[32, 9, 39], [34, 9, 34], [35, 9, 28]], side), [[7, 4, 6], [6, 4, 7], [3, 3, 3]], { blend: 2 })], { detail: 0.6 })
  },
  kappa: kit => {
    addBase(kit, { legs: 'big', legRole: 'second' })
    kit.add('head_beak', 'light', [ball([0, -15.6, 36.4], [18, 14, 8.4]), ball([0, -20.6, 35.6], [10, 8, 5.6], { blend: 4 })], { detail: 0.45 })
    addNostrils(kit, -21.6, 38.6, 2.4)
    kit.add('head_hair', 'second', Array.from({ length: 12 }, (_, at) => {
      const around = (at / 12) * 360 + 15

      return limb([onHead(around, 62, -0.6), onHead(around, 48, 0.8), onHead(around, Math.abs(180 - around) > 120 ? 40 : 26, 0.6)], [7.4, 7.6, 3.4], { blend: 1 })
    }), { detail: 0.5, blend: 1 })
    kit.add('head_dish', 'light', [ball([0, -5.6, 55.8], [27, 25, 6.4], { turn: [30, 0, 0] })], { detail: 0.5 })
    kit.add('head_water', 'accent', [ball([0, -6.8, 57.6], [19.4, 17.4, 5], { turn: [30, 0, 0] })], { detail: 0.45 })
    addShell(kit)
    addTail(kit, 'stub')
  },
  eaglet: kit => {
    addBase(kit, { legs: 'bird', legRole: 'accent', arms: null, blush: false })
    kit.add('head_hood', 'light', [ball([0, -0.4, 43.4], [42.4, 35.4, 30.6])])
    kit.both('head_brow', 'second', side => [limb(mirror([[4, -17.4, 48.6], [10.4, -15.6, 51.4], [17, -10.4, 52.6]], side), [3.4, 4.6, 3])], { detail: 0.4 })
    kit.add('head_beak', 'accent', [limb([[0, -15, 40], [0, -22.6, 39.4], [0, -26, 36.2], [0, -25.4, 33.4]], [[12, 10, 10], [9, 8, 8.4], [6, 5.4, 6], [2.8, 2.8, 2.8]])], { detail: 0.4 })
    addSpreadWings(kit, 'second', 'main')
    addTail(kit, 'stub', { role: 'light' })
  },
  'angel sprite': kit => {
    addBase(kit, { legRole: 'light' })
    kit.add('head_face', 'light', [ball([0, -4.6, 41], [38, 27, 27]), ball([9, -7, 36.8], [18, 17, 14], { pair: true, blend: 5 })])
    kit.add('head_nose', 'blush', [ball([0, -18.8, 37.6], [5, 4.4, 4])], { detail: 0.4 })
    kit.add('head_hair', 'second', [ball([0, 4, 45.4], [44, 33, 25.6]), ...[[-14, -11, 51.6, 11], [-5, -13.4, 52.8, 11.4], [5.4, -13.4, 52.6, 11], [14, -10.6, 51.2, 11], [-19.6, -4, 45, 11], [19.6, -4, 45, 11], [-19, -2, 37, 9.4], [19, -2, 37, 9.4]].map(([x, y, z, d]) => ball([x, y, z], [d, d, d], { blend: 2 }))])
    kit.add('head_halo', 'accent', [limb(Array.from({ length: 13 }, (_, at) => [Math.sin((at / 6) * Math.PI) * 15, Math.cos((at / 6) * Math.PI) * 10, 61.6 + Math.cos((at / 6) * Math.PI) * 2.2]), 4.2)], { detail: 0.4 })
    addSpreadWings(kit, 'light', 'light')
  },
}

export const MARK_TOPS = {
  'cloud lamb': [0, -12, 54.8],
  'baby dinosaur': [0, -11, 52.6],
}

export const BELLY_MARKED = ['lion cub', 'mushroom sprite', 'unicorn', 'hedgehog', 'kappa', 'angel sprite']

const TUFTED = ['monkey', 'sloth', 'penguin chick', 'duckling', 'parrot']
export const hasTuft = species => TUFTED.includes(species)
export const ALIASES = { 'moon cat': 'kitten' }

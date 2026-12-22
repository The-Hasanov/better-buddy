import { onHead } from './anatomy.mjs'
import { ball, limb, shift, slab } from './shapes.mjs'

const star = radius => Array.from({ length: 10 }, (_, corner) => {
  const turn = (corner / 10) * 2 * Math.PI
  const reach = corner % 2 === 0 ? radius : radius * 0.52

  return [Math.sin(turn) * reach, Math.cos(turn) * reach]
})
const BOLT = [[1.6, 11], [-5, 4], [-0.6, 4], [-2.6, -2], [5.4, 5.8], [1.4, 5.8], [5.2, 11]]

const MARKS = {
  water: ({ add }, top) => add('head_mark', 'accent', [limb([shift(top, [0, 0, 2]), shift(top, [0.4, 0.4, 5.5]), shift(top, [1.6, 0.8, 9.4])], [9, 6.4, 2.8])], { detail: 0.4 }),
  fire: ({ add }, top) =>
    add('head_mark', 'accent', [
      limb([shift(top, [0, 0, 1]), shift(top, [0.8, 0, 5.4]), shift(top, [-0.6, 0, 9.8])], [9, 7, 2.8]),
      limb([shift(top, [-4.6, 0, 0.5]), shift(top, [-6, 0, 6])], [6, 2.8], { blend: 2 }),
      limb([shift(top, [4.6, 0, 0.5]), shift(top, [6.4, 0, 5])], [6, 2.8], { blend: 2 }),
    ], { detail: 0.4 }),
  grass: ({ add }, top) =>
    add('head_mark', 'second', [
      limb([shift(top, [0, 0, 0]), shift(top, [0, 0, 4])], [3.2, 3]),
      limb([shift(top, [0, 0, 3.6]), shift(top, [4.4, -0.5, 7]), shift(top, [7.4, -0.5, 10])], [[3, 3, 3], [6.4, 4.6, 5.6], [2.4, 2.4, 2.4]], { blend: 1.5 }),
      limb([shift(top, [0, 0, 3.6]), shift(top, [-4.4, -0.5, 6.4]), shift(top, [-7.8, -0.5, 8.4])], [[3, 3, 3], [6.4, 4.6, 5.6], [2.4, 2.4, 2.4]], { blend: 1.5 }),
    ], { detail: 0.4 }),
  light: ({ add }, top) => add('head_mark', 'accent', [slab(star(6.4), 4.4, shift(top, [0, 0, 4.4]))], { detail: 0.35 }),
  chaos: ({ add }, _top, forehead) => add('head_mark', 'accent', [limb([forehead(-15, 60, 0.4), forehead(-10, 45, 0.7), forehead(4, 38, 0.8), forehead(16, 45, 0.5)], [2.6, 4.2, 4.2, 2.4])], { detail: 0.4 }),
  electric: ({ add }, top) => add('head_mark', 'second', [slab(BOLT, 4.6, shift(top, [0, 0, -0.6]), { round: 1.8 })], { detail: 0.35 }),
  ice: ({ add }, top) =>
    add('head_mark', 'accent', [
      limb([shift(top, [0, 0, 0]), shift(top, [0, 0, 6]), shift(top, [0, 0, 9.4])], [6.4, 5.6, 2.8], { blend: 0 }),
      limb([shift(top, [-4, 0, -0.5]), shift(top, [-6, 0, 3.6]), shift(top, [-7, 0, 6])], [5.6, 4.8, 2.6], { blend: 0 }),
      limb([shift(top, [4, 0, -0.5]), shift(top, [6, 0, 3.6]), shift(top, [7, 0, 6])], [5.6, 4.8, 2.6], { blend: 0 }),
    ], { detail: 0.4, blend: 0 }),
  rock: ({ add }, top) =>
    add('head_mark', 'accent', [ball(shift(top, [-6, 0, 1.2]), [8, 8, 6.4]), ball(shift(top, [0.4, 0, 2.6]), [9, 9, 8], { blend: 0 }), ball(shift(top, [6.6, 0, 1]), [7, 7.4, 5.6], { blend: 0 })], { detail: 0.45, blend: 0 }),
}

export const addMark = (kit, element, { top, isOnBelly }) => {
  const add = (name, ...rest) => kit.add(isOnBelly ? name.replace('head', 'body') : name, ...rest)

  MARKS[element]({ ...kit, add }, top, onHead)
}

const sizeOf = d => (Array.isArray(d) ? d : [d, d, d])

export const ball = (at, d, options) => ({ kind: 'ball', at, d: sizeOf(d), ...options })
export const limb = (points, d, options) => ({ kind: 'limb', points, sizes: points.map((_, index) => sizeOf(Array.isArray(d) ? d[index] : d)), ...options })
export const slab = (outline, thickness, at, { round = 2.4, ...options } = {}) => ({ kind: 'slab', outline, thickness, at, round, ...options })

const radians = degrees => (degrees * Math.PI) / 180

export const pointOn = ([x, y, z], [dx, dy, dz]) => (around, up, lift = 0) => [
  x + (dx / 2 + lift) * Math.sin(radians(around)) * Math.cos(radians(up)),
  y - (dy / 2 + lift) * Math.cos(radians(around)) * Math.cos(radians(up)),
  z + (dz / 2 + lift) * Math.sin(radians(up)),
]

export const shift = ([x, y, z], [dx, dy, dz]) => [x + dx, y + dy, z + dz]
export const mirror = (points, side) => points.map(([x, y, z]) => [x * side, y, z])

export const createKit = seed => {
  const parts = []
  let state = parseInt(seed, 16) || 1
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0

    return state / 2 ** 32
  }
  const add = (name, role, shapes, { detail = 0.7, blend = 4 } = {}) => {
    parts.push({ name, role, shapes, detail, blend })
  }
  const nameOf = (name, side) => {
    const [root, ...rest] = name.split('_')
    const word = side === 1 ? 'left' : 'right'

    return root === 'head' || root === 'body' ? `${name}_${word}` : [root, word, ...rest].join('_')
  }
  const both = (name, role, draw, options) => {
    for (const side of [1, -1]) add(nameOf(name, side), role, draw(side), options)
  }

  return { parts, add, both, random, between: (low, high) => low + random() * (high - low), chance: share => random() < share }
}

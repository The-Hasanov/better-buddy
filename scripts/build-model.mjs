import { readFileSync } from 'node:fs'

import { sculpt } from './sculpt.mjs'
import { createSimplifier } from './simplify.mjs'
import { designBuddy } from './templates/index.mjs'

const UNIT = 1000
const MAX_JSON_CHARACTERS = 80_000
const TRIANGLE_LIMITS = [6400, 6300, 6200, 6100, 6000, 5600, 5000, 4000]
const FACE_PARTS = /^(eye|head_(nose|nostril|mouth|blush))/
const EYE_DETAILS = /^eye_.*_(iris|shine)$/
const weightOf = name => (EYE_DETAILS.test(name) ? 60 : FACE_PARTS.test(name) ? 12 : 1)
const PARENT = { head: 'body', tail: 'body', wing: 'body', arm: 'body', leg: 'body', ear: 'head' }

export const STYLE = JSON.parse(readFileSync(new URL('style.json', import.meta.url), 'utf8'))

export const boundsOf = points =>
  points.reduce(
    ([low, high], point) => [low.map((value, axis) => Math.min(value, point[axis])), high.map((value, axis) => Math.max(value, point[axis]))],
    [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]],
  )

const meanOf = points => [0, 1, 2].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const jointPivot = (name, parts) => {
  const own = parts.find(part => part.name === name)
  const parentName = PARENT[name.split('_')[0]]
  const parent = parts.find(part => part.name === parentName)

  if (!own) return [0, 0, 0]
  if (name === 'body') return [0, 0, 0]
  if (!parent) return meanOf(boundsOf(own.vertices))

  const target = meanOf(boundsOf(parent.vertices))
  const nearest = own.vertices.toSorted((a, b) => distance(a, target) - distance(b, target))

  return meanOf(nearest.slice(0, Math.max(3, Math.ceil(nearest.length * 0.12))))
}

const jointNameOf = name => name.match(/^(eye|ear|wing|arm|leg)_(left|right)/)?.[0] ?? name.split('_')[0]

const packNumbers = values => Buffer.from(Int16Array.from(values).buffer).toString('base64')

const round = point => point.map(value => Math.round(value * UNIT))

const pack = (parts, meshes) =>
  meshes.map(({ vertices, triangles }, at) => {
    const { name, color, pivot } = parts[at]

    return { name, color, pivot: round(pivot), vertices: packNumbers(vertices.flatMap(round)), triangles: packNumbers(triangles) }
  })

const standUpright = parts => {
  const [low, high] = boundsOf(parts.flatMap(({ vertices }) => boundsOf(vertices)))
  const size = Math.max(high[2] - low[2], (high[0] - low[0]) * 0.9)
  const middle = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]]

  return parts.map(part => ({ ...part, vertices: part.vertices.map(point => point.map((value, axis) => (value - middle[axis]) / size)) }))
}

export const sculptBuddy = identity => designBuddy(identity, STYLE)?.map(part => ({ name: part.name, color: part.color, ...sculpt(part) })) ?? null

export const packModel = (sculpted, id) => {
  const upright = standUpright(sculpted)
  const posed = upright.map(part => ({ ...part, pivot: jointPivot(jointNameOf(part.name), upright) }))
  const simplify = createSimplifier(posed.map(({ name, vertices, triangles }) => ({ mesh: { vertices, triangles }, weight: weightOf(name) })))

  for (const limit of TRIANGLE_LIMITS) {
    const model = { version: 1, id, unit: UNIT, parts: pack(posed, simplify(limit)) }
    if (JSON.stringify(model).length <= MAX_JSON_CHARACTERS) return model
  }

  throw new Error('the body has too much detail')
}

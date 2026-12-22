#!/usr/bin/env node
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const UNIT = 1000
const MAX_JSON_CHARACTERS = 80_000
const GRID_STEPS = [44, 38, 32, 27, 22, 18]
const FINE_JOINTS = /^(eye|head_nostril|head_mouth)/
const REQUIRED = ['body', 'head', 'eye_left', 'eye_right']
const PARENT = { head: 'body', tail: 'body', wing: 'body', arm: 'body', leg: 'body', ear: 'head' }

const fail = message => {
  console.error(`better-buddy: ${message}`)
  process.exit(1)
}

const readStl = file => {
  const bytes = readFileSync(file)
  const count = bytes.length >= 84 ? bytes.readUInt32LE(80) : 0

  if (bytes.length === 84 + count * 50) {
    return Array.from({ length: count * 3 }, (_, index) => {
      const at = 84 + Math.floor(index / 3) * 50 + 12 + (index % 3) * 12

      return [bytes.readFloatLE(at), bytes.readFloatLE(at + 4), bytes.readFloatLE(at + 8)]
    })
  }

  return [...bytes.toString('utf8').matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map(match => match.slice(1, 4).map(Number))
}

const boundsOf = points =>
  points.reduce(
    ([low, high], point) => [low.map((value, axis) => Math.min(value, point[axis])), high.map((value, axis) => Math.max(value, point[axis]))],
    [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]],
  )

const meanOf = points => [0, 1, 2].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const simplify = (corners, cellSize) => {
  const cells = new Map()
  const cellOf = point => {
    const key = point.map(value => Math.floor(value / cellSize)).join()
    const cell = cells.get(key) ?? { index: cells.size, points: [] }
    cell.points.push(point)
    cells.set(key, cell)

    return cell.index
  }
  const indices = corners.map(cellOf)
  const seen = new Set()
  const triangles = []

  for (let at = 0; at < indices.length; at += 3) {
    const [a, b, c] = indices.slice(at, at + 3)
    const key = [a, b, c].sort((x, y) => x - y).join()

    if (a !== b && b !== c && a !== c && !seen.has(key)) {
      seen.add(key)
      triangles.push(a, b, c)
    }
  }

  return { vertices: [...cells.values()].map(cell => meanOf(cell.points)), triangles }
}

const jointPivot = (name, parts) => {
  const own = parts.find(part => part.name === name)
  const parentName = PARENT[name.split('_')[0]]
  const parent = parts.find(part => part.name === parentName)

  if (!own) return [0, 0, 0]
  if (name === 'body') return [0, 0, 0]
  if (!parent) return meanOf(boundsOf(own.corners))

  const target = meanOf(boundsOf(parent.corners))
  const nearest = own.corners.toSorted((a, b) => distance(a, target) - distance(b, target))

  return meanOf(nearest.slice(0, Math.max(3, Math.ceil(nearest.length * 0.12))))
}

const jointNameOf = name => name.match(/^(eye|ear|wing|arm|leg)_(left|right)/)?.[0] ?? name.split('_')[0]

const packNumbers = values => Buffer.from(Int16Array.from(values).buffer).toString('base64')

const pack = (parts, steps) =>
  parts.map(({ name, color, corners, pivot }) => {
    const { vertices, triangles } = simplify(corners, 1 / (FINE_JOINTS.test(name) ? steps * 2 : steps))
    const round = point => point.map(value => Math.round(value * UNIT))

    return { name, color, pivot: round(pivot), vertices: packNumbers(vertices.flatMap(round)), triangles: packNumbers(triangles), count: triangles.length / 3 }
  })

const [source, target = join(homedir(), '.claude/better-buddy/model.json')] = process.argv.slice(2)
if (!source) fail('usage: import-model.mjs <folder with parts.json and STL files> [model.json]')

const folder = resolve(source)
const listed = JSON.parse(readFileSync(join(folder, 'parts.json'), 'utf8'))
const missing = REQUIRED.filter(name => !listed.some(part => part.name === name))
if (missing.length > 0) fail(`these parts are missing: ${missing.join(', ')}`)

const loaded = listed.map(({ name, file, color }) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) fail(`${name} needs a color such as #ff8800`)
  const corners = readStl(resolve(folder, file))
  if (corners.length === 0) fail(`${file} has no triangles`)

  return { name, color, corners }
})

const [low, high] = boundsOf(loaded.flatMap(part => boundsOf(part.corners)))
const size = Math.max(high[2] - low[2], (high[0] - low[0]) * 0.9)
const middle = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]]
const scaled = loaded.map(part => ({ ...part, corners: part.corners.map(point => point.map((value, axis) => (value - middle[axis]) / size)) }))
const posed = scaled.map(part => ({ ...part, pivot: jointPivot(jointNameOf(part.name), scaled) }))

const id = String(Date.now())
const models = GRID_STEPS.map(steps => ({ version: 1, id, unit: UNIT, parts: pack(posed, steps) }))
const model = models.find(candidate => JSON.stringify(candidate).length <= MAX_JSON_CHARACTERS)
if (!model) fail('the model has too much detail: remove small parts')

const counted = model.parts.map(({ count }) => ({ count }))
for (const part of model.parts) delete part.count

mkdirSync(dirname(target), { recursive: true })
writeFileSync(`${target}.new`, JSON.stringify(model))
renameSync(`${target}.new`, target)

const triangles = counted.reduce((sum, part) => sum + part.count, 0)
console.log(`better-buddy: ${model.parts.length} parts, ${triangles} triangles, ${JSON.stringify(model).length} characters -> ${target}`)

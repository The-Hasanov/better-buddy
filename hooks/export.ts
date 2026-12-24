import type { PackedModel } from '../types'
import type { Vector } from './matrix'
import { unpackModel } from './mesh'
import type { Part } from './mesh'

const PRINT_HEIGHT_MM = 60
const STL_HEADER_BYTES = 80
const STL_TRIANGLE_BYTES = 50
const GLB_MAGIC = 0x46546c67
const JSON_CHUNK = 0x4e4f534a
const BINARY_CHUNK = 0x004e4942
const FLOAT = 5126
const UNSIGNED_SHORT = 5123
const VERTEX_BUFFER = 34962
const INDEX_BUFFER = 34963
const SPACE = 0x20

type Base64Source = Uint8Array & { toBase64: () => string }
export const toBase64 = (bytes: Uint8Array) => (bytes as Base64Source).toBase64()

const vectorAt = (values: Float32Array, index: number): Vector => [values[index * 3]!, values[index * 3 + 1]!, values[index * 3 + 2]!]
const normalize = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z)

  return length > 0 ? [x / length, y / length, z / length] : [0, 0, 1]
}
const standUpright = ([x, y, z]: Vector): Vector => [x, z, -y]
const toLinear = (channel: number) => (channel / 255 <= 0.04045 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4)
const mapVectors = (values: Float32Array, change: (vector: Vector) => Vector) =>
  Float32Array.from(Array.from({ length: values.length / 3 }, (_, index) => change(vectorAt(values, index))).flat())

const padTo4 = (bytes: Uint8Array, filler = 0) => {
  const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4).fill(filler)
  padded.set(bytes)

  return padded
}

const joinBytes = (pieces: readonly Uint8Array[]) => {
  const joined = new Uint8Array(pieces.reduce((sum, { length }) => sum + length, 0))
  let at = 0
  for (const piece of pieces) {
    joined.set(piece, at)
    at += piece.length
  }

  return joined
}

const words = (...values: readonly number[]) => new Uint8Array(Uint32Array.from(values).buffer)
const bytesOf = ({ buffer }: Float32Array | Uint16Array) => padTo4(new Uint8Array(buffer as ArrayBuffer))
const boundsOf = (positions: Float32Array, pick: (...values: number[]) => number) =>
  [0, 1, 2].map(axis => positions.reduce((bound, value, at) => (at % 3 === axis ? pick(bound, value) : bound), positions[axis]!))

const describeMesh = ({ positions, normals, triangles }: Part) => {
  const upright = mapVectors(positions, standUpright)

  return [
    { bytes: bytesOf(upright), target: VERTEX_BUFFER, accessor: { componentType: FLOAT, type: 'VEC3', count: upright.length / 3, min: boundsOf(upright, Math.min), max: boundsOf(upright, Math.max) } },
    { bytes: bytesOf(mapVectors(normals, normal => standUpright(normalize(normal)))), target: VERTEX_BUFFER, accessor: { componentType: FLOAT, type: 'VEC3', count: normals.length / 3 } },
    { bytes: bytesOf(triangles), target: INDEX_BUFFER, accessor: { componentType: UNSIGNED_SHORT, type: 'SCALAR', count: triangles.length } },
  ]
}

export const buildGlb = (name: string, model: PackedModel): Uint8Array => {
  const parts = unpackModel(model)
  const blocks = parts.flatMap(describeMesh)
  const binary = joinBytes(blocks.map(({ bytes }) => bytes))
  let offset = 0
  const bufferViews = blocks.map(({ bytes, target }) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length, target }
    offset += bytes.length

    return view
  })
  const scene = {
    asset: { version: '2.0', generator: 'Better Buddy' },
    scene: 0,
    scenes: [{ name, nodes: [0] }],
    nodes: [{ name, children: parts.map((_, at) => at + 1) }, ...model.parts.map((part, at) => ({ name: part.name, mesh: at }))],
    meshes: model.parts.map((part, at) => ({ name: part.name, primitives: [{ attributes: { POSITION: at * 3, NORMAL: at * 3 + 1 }, indices: at * 3 + 2, material: at }] })),
    materials: parts.map(({ color }, at) => ({
      name: model.parts[at]!.name,
      doubleSided: true,
      pbrMetallicRoughness: { baseColorFactor: [...color.map(toLinear), 1], metallicFactor: 0, roughnessFactor: 0.6 },
    })),
    accessors: blocks.map(({ accessor }, at) => ({ bufferView: at, ...accessor })),
    bufferViews,
    buffers: [{ byteLength: binary.length }],
  }
  const json = padTo4(new TextEncoder().encode(JSON.stringify(scene)), SPACE)
  const chunks = [words(json.length, JSON_CHUNK), json, words(binary.length, BINARY_CHUNK), binary]
  const chunkBytes = chunks.reduce((sum, { length }) => sum + length, 0)

  return joinBytes([words(GLB_MAGIC, 2, 12 + chunkBytes), ...chunks])
}

const facingOf = ([a, b, c]: readonly [Vector, Vector, Vector]): Vector => {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]

  return normalize([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx])
}

export const buildStl = (model: PackedModel): Uint8Array => {
  const corners = unpackModel(model).flatMap(({ positions, triangles }) =>
    Array.from({ length: triangles.length / 3 }, (_, at) => [0, 1, 2].map(corner => vectorAt(positions, triangles[at * 3 + corner]!)) as unknown as readonly [Vector, Vector, Vector]),
  )
  const file = new DataView(new ArrayBuffer(STL_HEADER_BYTES + 4 + corners.length * STL_TRIANGLE_BYTES))
  file.setUint32(STL_HEADER_BYTES, corners.length, true)
  corners.forEach((triangle, index) => {
    const start = STL_HEADER_BYTES + 4 + index * STL_TRIANGLE_BYTES
    const values = [...facingOf(triangle), ...triangle.flat().map(value => value * PRINT_HEIGHT_MM)]
    values.forEach((value, at) => file.setFloat32(start + at * 4, value, true))
  })

  return new Uint8Array(file.buffer)
}

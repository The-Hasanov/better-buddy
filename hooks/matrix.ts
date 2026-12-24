export type Vector = readonly [number, number, number]
export type Matrix = readonly [number, number, number, number, number, number, number, number, number, number, number, number]

export const IDENTITY: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]

export const multiply = (a: Matrix, b: Matrix): Matrix => {
  const cell = (row: 0 | 4 | 8, column: 0 | 1 | 2 | 3) =>
    a[row]! * b[column]! + a[row + 1]! * b[column + 4]! + a[row + 2]! * b[column + 8]! + (column === 3 ? a[row + 3]! : 0)

  return [
    cell(0, 0), cell(0, 1), cell(0, 2), cell(0, 3),
    cell(4, 0), cell(4, 1), cell(4, 2), cell(4, 3),
    cell(8, 0), cell(8, 1), cell(8, 2), cell(8, 3),
  ]
}

export const chain = (...steps: readonly Matrix[]) => steps.reduce(multiply, IDENTITY)
export const move = (x: number, y: number, z: number): Matrix => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]
export const stretch = (x: number, y: number, z: number): Matrix => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]
export const pitchBy = (angle: number): Matrix => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]

  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]
}
export const rollBy = (angle: number): Matrix => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]

  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]
}
export const yawBy = (angle: number): Matrix => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)]

  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]
}
export const around = ([x, y, z]: Vector, turn: Matrix) => chain(move(x, y, z), turn, move(-x, -y, -z))

const crossOf = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dotOf = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const unitOf = (vector: Vector): Vector => {
  const length = Math.hypot(...vector) || 1

  return [vector[0] / length, vector[1] / length, vector[2] / length]
}

export const pointAlong = (from: Vector, to: Vector, reach: number): Matrix => {
  const axis = crossOf(from, to)
  const lean = 1 / (1 + Math.max(-0.99, dotOf(from, to)))
  const turned = ([x, y, z]: Vector): Vector => {
    const once = crossOf(axis, [x, y, z])
    const twice = crossOf(axis, once)

    return [x + once[0] + twice[0] * lean, y + once[1] + twice[1] * lean, z + once[2] + twice[2] * lean]
  }
  const columnOf = (side: Vector) => {
    const along = dotOf(side, from) * (reach - 1)

    return turned([side[0] + from[0] * along, side[1] + from[1] * along, side[2] + from[2] * along])
  }
  const [x, y, z] = [columnOf([1, 0, 0]), columnOf([0, 1, 0]), columnOf([0, 0, 1])]

  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0]
}

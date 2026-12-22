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

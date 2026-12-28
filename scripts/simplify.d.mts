type Point = readonly number[]
type SourceMesh = { vertices: Point[]; triangles: number[][] }
export type SimpleMesh = { vertices: Point[]; triangles: number[] }

export const weld: (corners: Point[]) => SourceMesh
export const createSimplifier: (parts: { mesh: SourceMesh; weight: number }[]) => (most: number) => SimpleMesh[]

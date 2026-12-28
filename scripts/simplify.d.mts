type Point = readonly number[]
export type SourceMesh = { vertices: Point[]; triangles: number[][] }
export type SimpleMesh = { vertices: Point[]; triangles: number[] }

export const createSimplifier: (parts: { mesh: SourceMesh; weight: number }[]) => (most: number) => SimpleMesh[]

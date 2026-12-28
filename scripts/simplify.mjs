const HIDDEN_WEIGHT = 0.03
const LENGTH_PENALTY = 1e-4
const LEAST_TURN = 0.25
const LEAST_DETERMINANT = 1e-3
const BUCKETS = 48

const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const normalOf = (a, b, c) => cross(subtract(b, a), subtract(c, a))

export const weld = corners => {
  const known = new Map()
  const vertices = []
  const indices = corners.map(point => {
    const key = point.join()
    if (!known.has(key)) known.set(key, vertices.push(point) - 1)

    return known.get(key)
  })
  const triangles = []
  for (let at = 0; at < indices.length; at += 3) {
    const [a, b, c] = indices.slice(at, at + 3)
    if (a !== b && b !== c && a !== c) triangles.push([a, b, c])
  }

  return { vertices, triangles }
}

const createInsideTest = ({ vertices, triangles }) => {
  const low = [0, 1, 2].map(axis => vertices.reduce((least, point) => Math.min(least, point[axis]), Infinity))
  const high = [0, 1, 2].map(axis => vertices.reduce((most, point) => Math.max(most, point[axis]), -Infinity))
  const bucketOf = (value, axis) => Math.min(BUCKETS - 1, Math.floor(((value - low[axis]) / (high[axis] - low[axis] || 1)) * BUCKETS))
  const buckets = Array.from({ length: BUCKETS ** 2 }, () => [])
  for (const corners of triangles.map(triangle => triangle.map(index => vertices[index]))) {
    const [fromY, toY, fromZ, toZ] = [1, 2].flatMap(axis => {
      const values = corners.map(point => bucketOf(point[axis], axis))

      return [Math.min(...values), Math.max(...values)]
    })
    for (let y = fromY; y <= toY; y += 1) for (let z = fromZ; z <= toZ; z += 1) buckets[y * BUCKETS + z].push(corners)
  }

  return point => {
    if (point.some((value, axis) => value <= low[axis] || value >= high[axis])) return false

    let crossings = 0
    for (const [a, b, c] of buckets[bucketOf(point[1], 1) * BUCKETS + bucketOf(point[2], 2)]) {
      const area = (b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2])
      const shareB = ((point[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (point[2] - a[2])) / area
      const shareC = ((b[1] - a[1]) * (point[2] - a[2]) - (point[1] - a[1]) * (b[2] - a[2])) / area
      const isHit = shareB >= 0 && shareC >= 0 && shareB + shareC <= 1
      if (isHit && a[0] + shareB * (b[0] - a[0]) + shareC * (c[0] - a[0]) > point[0]) crossings += 1
    }

    return crossings % 2 === 1
  }
}

const planeQuadric = ([a, b, c], weight) => {
  const normal = normalOf(a, b, c)
  const length = Math.hypot(...normal)
  if (length === 0) return new Float64Array(10)

  const [x, y, z] = normal.map(value => value / length)
  const w = -dot([x, y, z], a)

  return Float64Array.of(x * x, x * y, x * z, x * w, y * y, y * z, y * w, z * z, z * w, w * w).map(value => (value * weight * length) / 2)
}

const errorAt = (q, [x, y, z]) =>
  q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]

const flattestPoint = q => {
  const rows = [[q[0], q[1], q[2]], [q[1], q[4], q[5]], [q[2], q[5], q[7]]]
  const determinant = dot(rows[0], cross(rows[1], rows[2]))
  if (Math.abs(determinant) < LEAST_DETERMINANT * ((q[0] + q[4] + q[7]) / 3) ** 3) return []

  const goal = [-q[3], -q[6], -q[8]]
  const solved = [0, 1, 2].map(axis => {
    const [a, b, c] = rows.map((row, at) => row.with(axis, goal[at]))

    return dot(a, cross(b, c)) / determinant
  })

  return [solved]
}

const createHeap = () => {
  const items = []
  const swap = (a, b) => ([items[a], items[b]] = [items[b], items[a]])
  const push = item => {
    let at = items.push(item) - 1
    while (at > 0 && items[(at - 1) >> 1].cost > items[at].cost) {
      swap(at, (at - 1) >> 1)
      at = (at - 1) >> 1
    }
  }
  const pop = () => {
    const first = items[0]
    const last = items.pop()
    if (items.length === 0) return first

    items[0] = last
    for (let at = 0; ; ) {
      const least = [at * 2 + 1, at * 2 + 2].reduce((best, child) => (child < items.length && items[child].cost < items[best].cost ? child : best), at)
      if (least === at) return first
      swap(at, least)
      at = least
    }
  }

  return { push, pop, isEmpty: () => items.length === 0 }
}

const joinMeshes = parts => {
  const vertices = []
  const triangles = []
  const quadrics = []
  const insideTests = parts.map(({ mesh }) => createInsideTest(mesh))
  parts.forEach(({ mesh, weight }, owner) => {
    const isInsideOthers = insideTests.filter((_, at) => at !== owner)
    const isHidden = mesh.vertices.map(point => isInsideOthers.some(isInside => isInside(point)))
    const offset = vertices.length
    for (const point of mesh.vertices) {
      vertices.push(point)
      quadrics.push(new Float64Array(10))
    }
    for (const triangle of mesh.triangles) {
      const quadric = planeQuadric(triangle.map(index => mesh.vertices[index]), triangle.every(index => isHidden[index]) ? weight * HIDDEN_WEIGHT : weight)
      for (const index of triangle) quadric.forEach((value, at) => (quadrics[offset + index][at] += value))
      triangles.push({ owner, corners: triangle.map(index => index + offset) })
    }
  })

  return { vertices, triangles, quadrics }
}

export const createSimplifier = parts => {
  const { vertices, triangles, quadrics } = joinMeshes(parts)
  const trianglesAt = vertices.map(() => new Set())
  for (const triangle of triangles) for (const index of triangle.corners) trianglesAt[index].add(triangle)
  const versions = new Uint32Array(vertices.length)
  const heap = createHeap()
  let count = triangles.length

  const neighborsOf = index => new Set([...trianglesAt[index]].flatMap(({ corners }) => corners).filter(other => other !== index))
  const propose = (from, to) => {
    const quadric = quadrics[from].map((value, at) => value + quadrics[to][at])
    const [a, b] = [vertices[from], vertices[to]]
    const length = Math.hypot(...subtract(a, b))
    const middle = a.map((value, axis) => (value + b[axis]) / 2)
    const candidates = [middle, a, b, ...flattestPoint(quadric).filter(point => Math.hypot(...subtract(point, middle)) < length * 2)]
    const errors = candidates.map(point => errorAt(quadric, point))
    const error = Math.min(...errors)
    const areaWeight = quadric[0] + quadric[4] + quadric[7]

    heap.push({ cost: Math.max(0, error) + LENGTH_PENALTY * areaWeight * length ** 2, from, to, point: candidates[errors.indexOf(error)], quadric, stamp: versions[from] + versions[to] })
  }
  const keepsShape = (moved, gone, point) =>
    [...trianglesAt[moved]].every(({ corners }) => {
      if (corners.includes(gone)) return true

      const before = normalOf(...corners.map(index => vertices[index]))
      const after = normalOf(...corners.map(index => (index === moved ? point : vertices[index])))

      return dot(before, after) > LEAST_TURN * Math.hypot(...before) * Math.hypot(...after)
    })
  const collapse = ({ from, to, point, quadric }) => {
    const shared = [...neighborsOf(from)].filter(index => neighborsOf(to).has(index))
    if (shared.length !== 2 || !keepsShape(from, to, point) || !keepsShape(to, from, point)) return

    for (const triangle of [...trianglesAt[to]]) {
      if (triangle.corners.includes(from)) {
        for (const index of triangle.corners) trianglesAt[index].delete(triangle)
        count -= 1
      } else {
        triangle.corners = triangle.corners.map(index => (index === to ? from : index))
        trianglesAt[from].add(triangle)
      }
    }
    trianglesAt[to].clear()
    vertices[from] = point
    quadrics[from] = quadric
    versions[from] += 1
    versions[to] += 1
    for (const index of neighborsOf(from)) propose(from, index)
  }

  for (const { corners } of triangles) corners.forEach((from, at) => from < corners[(at + 1) % 3] && propose(from, corners[(at + 1) % 3]))

  return most => {
    while (count > most && !heap.isEmpty()) {
      const next = heap.pop()
      const isCurrent = next.stamp === versions[next.from] + versions[next.to] && trianglesAt[next.from].size > 0 && trianglesAt[next.to].size > 0
      if (isCurrent) collapse(next)
    }

    return parts.map((_, owner) => {
      const own = triangles.filter(triangle => triangle.owner === owner && trianglesAt[triangle.corners[0]].has(triangle))
      const places = new Map()
      for (const index of own.flatMap(({ corners }) => corners)) if (!places.has(index)) places.set(index, places.size)

      return { vertices: [...places.keys()].map(index => vertices[index]), triangles: own.flatMap(({ corners }) => corners.map(index => places.get(index))) }
    })
  }
}

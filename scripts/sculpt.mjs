import createManifold from './vendor/manifold-3d/manifold.js'

const GRID_STEP = 1.6
const EMPTY_DISTANCE = 1000
const BOUNDS_MARGIN = 1.5
const THINNEST_RADIUS = 0.3
const LIMB_STEP_SHARE = 0.12
const AXES = [0, 1, 2]

const wasm = await createManifold()
wasm.setup()

const mix = (from, to, share) => from + (to - from) * share
const lengthBetween = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]))
const boundsOf = (points, radii) => ({
  low: AXES.map(axis => Math.min(...points.map((point, at) => point[axis] - radii[at][axis]))),
  high: AXES.map(axis => Math.max(...points.map((point, at) => point[axis] + radii[at][axis]))),
})

const distanceToEllipsoid = (x, y, z, [radiusX, radiusY, radiusZ]) => {
  const [a, b, c] = [x / radiusX, y / radiusY, z / radiusZ]
  const reach = Math.sqrt(a * a + b * b + c * c)
  const slope = Math.sqrt((a / radiusX) ** 2 + (b / radiusY) ** 2 + (c / radiusZ) ** 2)

  return slope === 0 ? -Math.min(radiusX, radiusY, radiusZ) : (reach * (reach - 1)) / slope
}

const turnBack = angles => {
  const [[cosX, sinX], [cosY, sinY], [cosZ, sinZ]] = angles.map(degrees => (degrees * Math.PI) / 180).map(angle => [Math.cos(angle), Math.sin(angle)])

  return (x, y, z) => {
    const [x1, y1] = [x * cosZ + y * sinZ, y * cosZ - x * sinZ]
    const [x2, z2] = [x1 * cosY - z * sinY, x1 * sinY + z * cosY]

    return [x2, y1 * cosX + z2 * sinX, z2 * cosX - y1 * sinX]
  }
}

const ballField = ({ at, d, turn }) => {
  const radii = d.map(size => size / 2)
  const [centerX, centerY, centerZ] = at
  if (!turn) return { ...boundsOf([at], [radii]), distance: (x, y, z) => distanceToEllipsoid(x - centerX, y - centerY, z - centerZ, radii) }

  const straighten = turnBack(turn)
  const longest = Math.max(...radii)

  return {
    ...boundsOf([at], [[longest, longest, longest]]),
    distance: (x, y, z) => distanceToEllipsoid(...straighten(x - centerX, y - centerY, z - centerZ), radii),
  }
}

const curveThrough = (before, from, to, after, share) =>
  from + 0.5 * share * (to - before + share * (2 * before - 5 * from + 4 * to - after + share * (3 * (from - to) + after - before)))

const beadsAlong = ({ points, sizes }) => {
  const last = points.length - 1
  const isClosed = last > 1 && lengthBetween(points[0], points[last]) === 0
  const beyond = (end, inner) => end.map((value, axis) => 2 * value - inner[axis])
  const pointAt = index => {
    if (isClosed) return points[(index + last) % last]
    if (index < 0) return beyond(points[0], points[1])

    return index > last ? beyond(points[last], points[last - 1]) : points[index]
  }

  return points.slice(1).flatMap((to, at) => {
    const thinnest = Math.min(...sizes[at], ...sizes[at + 1])
    const steps = Math.max(2, Math.ceil(lengthBetween(points[at], to) / Math.max(0.5, thinnest * LIMB_STEP_SHARE)))
    const [before, from, next, after] = [-1, 0, 1, 2].map(offset => pointAt(at + offset))

    return Array.from({ length: steps + 1 }, (_, step) => ({
      center: AXES.map(axis => curveThrough(before[axis], from[axis], next[axis], after[axis], step / steps)),
      radii: AXES.map(axis => Math.max(THINNEST_RADIUS, mix(sizes[at][axis], sizes[at + 1][axis], step / steps) / 2)),
    }))
  })
}

const limbField = shape => {
  const beads = beadsAlong(shape)

  return {
    ...boundsOf(beads.map(({ center }) => center), beads.map(({ radii }) => radii)),
    distance: (x, y, z) => {
      let nearest = EMPTY_DISTANCE
      for (const { center, radii } of beads) nearest = Math.min(nearest, distanceToEllipsoid(x - center[0], y - center[1], z - center[2], radii))

      return nearest
    },
  }
}

const distanceToOutline = (outline, x, z) => {
  let nearest = Infinity
  let isInside = false
  outline.forEach(([toX, toZ], at) => {
    const [fromX, fromZ] = outline.at(at - 1)
    const [edgeX, edgeZ] = [toX - fromX, toZ - fromZ]
    const share = Math.max(0, Math.min(1, ((x - fromX) * edgeX + (z - fromZ) * edgeZ) / (edgeX ** 2 + edgeZ ** 2)))
    nearest = Math.min(nearest, Math.hypot(x - fromX - edgeX * share, z - fromZ - edgeZ * share))
    if (toZ > z !== fromZ > z && x < (edgeX * (z - fromZ)) / edgeZ + fromX) isInside = !isInside
  })

  return isInside ? -nearest : nearest
}

const slabField = ({ outline, thickness, round, at: [centerX, centerY, centerZ] }) => {
  const half = thickness / 2
  const edge = Math.min(round / 2, half * 0.95)
  const corners = outline.map(([x, z]) => [centerX + x, centerY, centerZ + z])

  return {
    ...boundsOf(corners, corners.map(() => [0, half, 0])),
    distance: (x, y, z) => {
      const across = distanceToOutline(outline, x - centerX, z - centerZ) + edge
      const along = Math.abs(y - centerY) - half + edge

      return Math.min(Math.max(across, along), 0) + Math.hypot(Math.max(across, 0), Math.max(along, 0)) - edge
    },
  }
}

const FIELDS = { ball: ballField, limb: limbField, slab: slabField }

const reflect = ({ low, high, distance }) => ({
  low: [-high[0], low[1], low[2]],
  high: [-low[0], high[1], high[2]],
  distance: (x, y, z) => distance(-x, y, z),
})

const fieldsOf = (shape, usualBlend) => {
  const field = FIELDS[shape.kind](shape)
  const blend = shape.blend ?? usualBlend

  return (shape.pair ? [field, reflect(field)] : [field]).map(side => ({ ...side, blend }))
}

const isNear = ({ low, high }, reach, point) => AXES.every(axis => point[axis] > low[axis] - reach && point[axis] < high[axis] + reach)

const melt = (a, b, blend) => {
  if (blend === 0) return Math.min(a, b)

  const overlap = Math.max(blend - Math.abs(a - b), 0) / blend

  return Math.min(a, b) - (overlap ** 2 * blend) / 4
}

export const sculpt = ({ shapes, blend, detail }) => {
  const fields = shapes.flatMap(shape => fieldsOf(shape, blend))
  const step = detail * GRID_STEP
  const bounds = {
    min: AXES.map(axis => Math.min(...fields.map(({ low }) => low[axis])) - step * 2),
    max: AXES.map(axis => Math.max(...fields.map(({ high }) => high[axis])) + step * 2),
  }
  const depthAt = point => {
    let distance = EMPTY_DISTANCE
    for (const field of fields) if (isNear(field, field.blend + BOUNDS_MARGIN, point)) distance = melt(distance, field.distance(...point), field.blend)

    return -distance
  }
  const solid = wasm.Manifold.levelSet(depthAt, bounds, step)
  const { vertProperties, triVerts, numProp } = solid.getMesh()
  solid.delete()

  return {
    vertices: Array.from({ length: vertProperties.length / numProp }, (_, at) => [...vertProperties.slice(at * numProp, at * numProp + 3)]),
    triangles: Array.from({ length: triVerts.length / 3 }, (_, at) => [...triVerts.slice(at * 3, at * 3 + 3)]),
  }
}

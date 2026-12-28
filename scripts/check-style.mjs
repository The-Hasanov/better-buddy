#!/usr/bin/env node
import { boundsOf, sculptBuddy, STYLE } from './build-model.mjs'
import { coatPaletteOf, SPECIES_NAMES } from './templates/index.mjs'

const LIGHT_FACE = /^head_(snout|face|muzzle|bill|beak)/
const RARITIES = ['common', 'uncommon', 'rare', 'legendary']
const ELEMENTS = Object.keys(STYLE.palettes)
const ID_STEP = 2654435761

const sizeOf = ([from, to]) => to.map((value, axis) => value - from[axis])
const joinBounds = bounds => boundsOf(bounds.flat())
const percent = value => `${Math.round(value * 100)}%`

const findStyleFaults = (parts, identity) => {
  const markPalette = STYLE.palettes[identity.element]
  const { element } = identity
  const palette = coatPaletteOf(identity, STYLE)

  const { limits, shared } = STYLE
  const bounds = new Map(parts.map(({ name, vertices }) => [name, boundsOf(vertices)]))
  const colorOf = new Map(parts.map(({ name, color }) => [name, color.toLowerCase()]))
  const pick = pattern => [...bounds].filter(([name]) => pattern.test(name)).map(([, box]) => box)
  const [headLow, headHigh] = bounds.get('head')
  const [headWidth, , headHeight] = sizeOf(bounds.get('head'))
  const floor = joinBounds([...bounds.values()])[0][2]
  const standing = headHigh[2] - floor
  const riseOf = pattern => Math.max(0, ...pick(pattern).map(([, to]) => (to[2] - headHigh[2]) / headHeight))
  const allowed = [...palette.main, ...palette.soft, palette.second, palette.accent, palette.light, markPalette.second, markPalette.accent, ...Object.values(shared), ...STYLE.irises]
  const main = colorOf.get('body')
  const faults = []
  const check = (isRight, fault) => {
    if (!isRight) faults.push(fault)
  }

  for (const [name, color] of colorOf) check(allowed.includes(color), `${name} has the color ${color}. The palette permits only ${allowed.join(', ')}`)
  check(palette.main.includes(main), `body must have a main color: ${palette.main.join(' or ')}`)
  check(colorOf.get('head') === main, `head must have the same color as the body, ${main}`)
  check(pick(LIGHT_FACE).length > 0, 'the face needs a light patch: add head_snout, head_face, head_muzzle, head_bill or head_beak')

  const headShare = headHeight / standing
  check(headShare >= limits.headShare[0] && headShare <= limits.headShare[1], `the head is ${percent(headShare)} of the standing height. Keep it from ${limits.headShare.map(percent).join(' to ')}`)

  for (const eye of ['eye_left', 'eye_right']) {
    const share = sizeOf(bounds.get(eye))[0] / headWidth
    check(share >= limits.eyeWidthShare[0] && share <= limits.eyeWidthShare[1], `${eye} is ${percent(share)} of the head width. Keep it from ${limits.eyeWidthShare.map(percent).join(' to ')}`)
  }

  const headSpan = sizeOf(joinBounds(pick(/^(head|ear)/)))[0] / headWidth
  check(headSpan <= limits.headSpan, `the head with its ears and details is ${headSpan.toFixed(2)} times as wide as the head. Keep them closer: ${limits.headSpan} at most`)
  check(riseOf(/^head_/) <= limits.headPartRise, `a head detail stands ${percent(riseOf(/^head_/))} of the head height above the head. Keep it below ${percent(limits.headPartRise)}`)
  check(riseOf(/^ear/) <= limits.earRise, `an ear stands ${percent(riseOf(/^ear/))} of the head height above the head. Keep it below ${percent(limits.earRise)}`)

  for (const mouth of pick(/^head_mouth/)) {
    const share = sizeOf(mouth)[0] / headWidth
    check(share <= limits.mouthWidthShare, `the mouth is ${percent(share)} of the head width. Keep it below ${percent(limits.mouthWidthShare)}, or remove it`)
  }

  const middle = (headLow[0] + headHigh[0]) / 2
  const tailReach = Math.max(0, ...pick(/^tail/).flatMap(([from, to]) => [middle - from[0], to[0] - middle])) / headWidth
  check(tailReach <= limits.tailReach, `the tail reaches ${tailReach.toFixed(2)} head widths to the side. Keep it below ${limits.tailReach}`)

  for (const [name, color] of colorOf) {
    const twin = colorOf.get(name.replace('_left', '_right'))
    const isChaosEar = element === 'chaos' && name.startsWith('ear')
    check(twin === undefined || twin === color || isChaosEar, `${name} and its right twin must have the same color`)
  }

  return faults
}

const [first = 1, count = 4] = process.argv.slice(2).map(Number)
let faulty = 0

for (const species of SPECIES_NAMES) {
  for (let number = first; number < first + count; number += 1) {
    const identity = { id: ((number * ID_STEP) >>> 0).toString(16), species, element: ELEMENTS[number % ELEMENTS.length], rarity: RARITIES[number % RARITIES.length] }
    const faults = findStyleFaults(sculptBuddy(identity), identity)
    if (faults.length > 0) {
      faulty += 1
      console.error(`${species} ${identity.id}:\n- ${faults.join('\n- ')}`)
    }
  }
}
console.log(`${SPECIES_NAMES.length * count} buddies checked, ${faulty} with faults`)
process.exitCode = faulty > 0 ? 1 : 0

import { addMark } from './marks.mjs'
import { BELLY, TOP } from './anatomy.mjs'
import { createKit } from './shapes.mjs'
import { ALIASES, BELLY_MARKED, hasTuft, MARK_TOPS, SPECIES } from './species.mjs'

export const SPECIES_NAMES = Object.keys(SPECIES)

export const designBuddy = ({ id, species, element }, { palettes, shared }) => {
  const template = ALIASES[species] ?? species
  const draw = SPECIES[template]
  const palette = palettes[element]
  if (!draw || !palette) return null

  const kit = createKit(id)
  const isOnBelly = BELLY_MARKED.includes(template) && element !== 'chaos'
  const main = palette.main[kit.chance(0.5) ? 0 : 1]
  draw(kit)
  const parts = hasTuft(template) ? kit.parts.filter(({ name }) => name !== 'head_tuft') : kit.parts
  addMark({ ...kit, add: (name, role, shapes, options) => parts.push({ name, role, shapes, detail: 0.5, blend: 4, ...options }) }, element, { top: isOnBelly ? BELLY : (MARK_TOPS[template] ?? TOP), isOnBelly })
  const colors = { ...palette, ...shared, main }

  return parts.map(({ role, ...part }) => ({ ...part, color: colors[role] }))
}

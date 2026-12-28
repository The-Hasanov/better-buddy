import { addMark } from './marks.mjs'
import { BELLY, TOP } from './anatomy.mjs'
import { createKit } from './shapes.mjs'
import { ALIASES, BELLY_MARKED, hasTuft, MARK_TOPS, SPECIES } from './species.mjs'

export const SPECIES_NAMES = Object.keys(SPECIES)

const templateOf = species => ALIASES[species] ?? species

export const coatPaletteOf = ({ species, element, rarity }, { palettes, naturalPalettes, legendaryGold }) => {
  const elemental = palettes[element]
  const natural = naturalPalettes[templateOf(species)]
  if (rarity === 'common') return natural
  if (rarity === 'uncommon') return { ...natural, soft: elemental.soft, second: elemental.second }

  return rarity === 'legendary' ? { ...elemental, second: legendaryGold } : elemental
}

export const designBuddy = (identity, style) => {
  const { id, species, element } = identity
  const { palettes, shared, irises } = style
  const template = templateOf(species)
  const draw = SPECIES[template]
  const markPalette = palettes[element]
  if (!draw || !markPalette) return null

  const palette = coatPaletteOf(identity, style)
  const kit = createKit(id)
  const isOnBelly = BELLY_MARKED.includes(template) && element !== 'chaos'
  const coat = kit.chance(0.5) ? 0 : 1
  const iris = irises[Math.floor(kit.random() * irises.length)]
  draw(kit)
  const parts = hasTuft(template) ? kit.parts.filter(({ name }) => name !== 'head_tuft') : kit.parts
  const coatCount = parts.length
  addMark({ ...kit, add: (name, role, shapes, options) => parts.push({ name, role, shapes, detail: 0.5, blend: 4, ...options }) }, element, { top: isOnBelly ? BELLY : (MARK_TOPS[template] ?? TOP), isOnBelly })
  const colors = { ...palette, ...shared, iris, main: palette.main[coat], soft: palette.soft[coat] }

  return parts.map(({ role, ...part }, at) => ({ ...part, color: at < coatCount ? colors[role] : markPalette[role] }))
}

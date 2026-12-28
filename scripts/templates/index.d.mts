type Buddy = { id: string; species: string; element: string; rarity?: string }
type Palette = { main: string[]; soft: string[]; second: string; accent: string; light: string }
type Style = { palettes: Record<string, Palette>; naturalPalettes: Record<string, Palette>; legendaryGold: string; shared: Record<string, string>; irises: string[] }
type DesignedPart = { name: string; color: string; shapes: { kind: 'ball' | 'limb' | 'slab' }[]; detail: number; blend: number }

export const SPECIES_NAMES: string[]
export const designBuddy: (buddy: Buddy, style: Style) => DesignedPart[] | null

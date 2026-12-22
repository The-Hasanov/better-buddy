type Buddy = { id: string; species: string; element: string }
type Style = { palettes: Record<string, { main: string[] }>; shared: Record<string, string> }
type DesignedPart = { name: string; color: string; shapes: string[]; detail: number; blend: number }

export const SPECIES_NAMES: string[]
export const designBuddy: (buddy: Buddy, style: Style) => DesignedPart[] | null

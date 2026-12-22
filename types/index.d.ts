export type Stats = { energy: number; curiosity: number; kindness: number; cheek: number; courage: number }
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary'

export type Identity = {
  id: string
  name: string
  species: string
  look: string
  rarity: Rarity
  traits: [string, string]
  quirk: string
  loves: string
  fears: string
  stats: Stats
  bornAt: number
}

export type PackedPart = { name: string; color: string; pivot: number[]; vertices: string; triangles: string }
export type PackedModel = { version: 1; id: string; unit: number; parts: PackedPart[] }

export type Act = 'wave' | 'joy' | 'startle' | 'listen' | 'cuddle' | 'giggle' | 'stretch' | 'dance' | 'hatch' | 'wobble'
export type Cue = { id: number; act: Act }

declare module 'claude-code' {
  interface PluginState {
    'better-buddy': {
      identity: Identity | null
      model: PackedModel | null
      speech: string | null
      cue: Cue | null
      isTyping: boolean
    }
  }
}

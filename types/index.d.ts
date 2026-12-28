export type Stats = { energy: number; curiosity: number; kindness: number; cheek: number; courage: number }
export type Element = 'water' | 'fire' | 'grass' | 'light' | 'chaos' | 'electric' | 'ice' | 'rock'
export type Kind = 'creature' | 'car' | 'muse' | 'imp'
export type CarPaint = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'white' | 'black'
export type Size = 'tiny' | 'small' | 'medium' | 'large'
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary'

export type Identity = {
  id: string
  name: string
  species: string
  look: string
  rarity: Rarity
  element?: Element
  kind?: Kind
  paint?: CarPaint
  traits: [string, string]
  quirk: string
  loves: string
  fears: string
  stats: Stats
  bornAt: number
  size?: Size
}

export type CarLook = Pick<Identity, 'species' | 'paint'>

export type PackedPart = { name: string; color: string; pivot: number[]; vertices: string; triangles: string }
export type PackedModel = { version: 1; id: string; unit: number; parts: PackedPart[] }

export type Act = 'wave' | 'joy' | 'startle' | 'listen' | 'cuddle' | 'giggle' | 'stretch' | 'dance' | 'hatch' | 'wobble' | 'crack' | 'farewell' | 'sneeze' | 'butterfly' | 'doze'
export type Cue = { id: number; act: Act }
export type Visit = { guest: Identity; line: { speaker: 'guest' | 'host'; text: string } | null }
export type EggWork = 'here' | 'elsewhere' | 'none'
export type Scene = 'crack' | 'reveal' | 'playground'
export type Stage = { scene: Scene; buddyId: string; isVoidAsked?: boolean; isNaming?: boolean; news?: string }

declare module 'claude-code' {
  interface PluginState {
    'better-buddy': {
      identity: Identity | null
      speech: string | null
      cue: Cue | null
      isTyping: boolean
      egg: Identity | null
      isEggReady: boolean
      eggWork: EggWork
      isGiftHere: boolean
      stage: Stage | null
      buddies: Identity[]
      visit: Visit | null
      eggTick: number
      hasNeighbor: boolean
      isHidden: boolean
      isSlow: boolean
      canDrawPictures: boolean | null
    }
  }
}

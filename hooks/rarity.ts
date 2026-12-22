import type { PackedPart, Rarity } from '../types'
import { around, chain, rollBy, stretch } from './matrix'
import type { Vector } from './matrix'
import { packPart, unpackModel } from './mesh'
import type { Part } from './mesh'
import type { Glyph } from './render'

export const RARITY_COLORS: Record<Rarity, string> = { common: '#5fc9b8', uncommon: '#7ed957', rare: '#5b9dff', legendary: '#ffb347' }

export type Shine = { color: string; sparkColor: string; rays: number; rayLength: number; sparks: number }
const SHINES: Partial<Record<Rarity, Shine>> = {
  rare: { color: '#8fc0ff', sparkColor: '#ffffff', rays: 7, rayLength: 0.74, sparks: 3 },
  legendary: { color: '#ffd24a', sparkColor: '#fff6c2', rays: 10, rayLength: 0.86, sparks: 6 },
}
export const shineOf = (rarity: Rarity | null): Shine | null => (rarity && SHINES[rarity]) ?? null

const SPARK_SPEED = 0.11
const RAY_CENTER: Vector = [0, 0.5, 0.46]
const RAY_HALF_ANGLE = 0.13
const RAY_START = 0.12
const RAY_SPEED = 0.025

export const sparksAround = (shine: Shine | null, tick: number): Glyph[] =>
  Array.from({ length: shine?.sparks ?? 0 }, (_, spark) => {
    const turn = tick * SPARK_SPEED + (spark / shine!.sparks) * 2 * Math.PI
    const isTwinkling = (tick + spark * 5) % 14 < 9

    return { text: isTwinkling ? '✦' : '·', color: shine!.sparkColor, isBehind: true, x: 0.5 + Math.cos(turn) * 0.46, y: 0.45 + Math.sin(turn) * 0.3 + Math.sin(turn * 2 + spark) * 0.07 }
  })

const ray = (angle: number, { color, rayLength }: Shine): PackedPart => {
  const pointAt = (radius: number, turn: number): Vector => [RAY_CENTER[0] + Math.sin(turn) * radius, RAY_CENTER[1], RAY_CENTER[2] + Math.cos(turn) * radius]

  return packPart('glow', color, [pointAt(RAY_START, angle), pointAt(rayLength, angle - RAY_HALF_ANGLE), pointAt(rayLength, angle + RAY_HALF_ANGLE)], [0, 1, 2])
}

const raysByColor = new Map<string, Part[]>()

export const raysOf = (shine: Shine | null): readonly Part[] => {
  if (!shine) return []

  const rays = raysByColor.get(shine.color) ?? unpackModel({ version: 1, id: 'rays', unit: 1000, parts: Array.from({ length: shine.rays }, (_, at) => ray((at / shine.rays) * 2 * Math.PI, shine)) })
  raysByColor.set(shine.color, rays)

  return rays
}

export const placeRays = (tick: number, size: number) => (size > 0 ? around(RAY_CENTER, chain(rollBy(tick * RAY_SPEED), stretch(size, 1, size))) : stretch(0, 0, 0))

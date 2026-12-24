import type { PackedModel, PackedPart } from '../types'
import { beam } from './equipment'
import { blob } from './mesh'

const PAPER = '#8a5cf0'
const LID_PAPER = '#a47bff'
const RIBBON = '#ffd75f'
const LIGHT = '#fff2a8'
const BOX_TOP = 0.5
const LID_TOP = 0.62
const BOX_HALF = 0.33
const LID_HALF = 0.37
const RIBBON_HALF = 0.07
const RIBBON_LIFT = 0.012

const wrapped = (name: string, paper: string, ribbonName: string, half: number, bottom: number, top: number): PackedPart[] => [
  beam(name, paper, [0, 0, bottom], [0, 0, top], half),
  beam(ribbonName, RIBBON, [0, 0, bottom], [0, 0, top + RIBBON_LIFT], RIBBON_HALF, half + RIBBON_LIFT),
  beam(ribbonName, RIBBON, [0, 0, bottom], [0, 0, top + RIBBON_LIFT], half + RIBBON_LIFT, RIBBON_HALF),
]

const bow = (name: string): PackedPart[] => [
  blob(name, RIBBON, [-0.15, 0, LID_TOP + 0.09], [0.15, 0.08, 0.09]),
  blob(name, RIBBON, [0.15, 0, LID_TOP + 0.09], [0.15, 0.08, 0.09]),
  blob(name, '#ffb830', [0, -0.03, LID_TOP + 0.07], [0.07, 0.08, 0.07]),
]

const boxParts = (name: string, ribbonName: string) => wrapped(name, PAPER, ribbonName, BOX_HALF, 0, BOX_TOP)
const lidParts = (name: string, ribbonName: string) => [...wrapped(name, LID_PAPER, ribbonName, LID_HALF, BOX_TOP, LID_TOP), ...bow(ribbonName)]

export const buildGift = (): PackedModel => ({
  version: 1,
  id: 'gift',
  unit: 1000,
  parts: [...boxParts('body', 'body_ribbon'), ...lidParts('body_lid', 'body_ribbon')],
})

export const buildOpeningGift = (): PackedModel => ({
  version: 1,
  id: 'opening-gift',
  unit: 1000,
  parts: [...boxParts('cupspot', 'cupspot'), ...lidParts('lidspot', 'lidspot'), blob('glow', LIGHT, [0, 0, 0.42], [0.3, 0.3, 0.15])],
})

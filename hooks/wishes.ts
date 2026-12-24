import type { Size } from '../types'

export type Wish = 'hide' | 'show' | 'grow' | 'shrink' | Size

const POLITE_WORDS = new Set(
  'hey hi ok okay please pls plz now can could would will you your yourself u to be become get make set change turn it him her them the a an bit little much more size buddy pet my me for us again'.split(' '),
)

const WISHES: readonly (readonly [Wish, RegExp])[] = [
  ['hide', /^(go)?(hides?|hid|hidden|hiding|away|disappear|vanish)$/],
  ['show', /^(c[ao]me?s?(on)?(back|here|out)?|(show|wake)(up)?|back|return|appear|reappear|unhide)$/],
  ['grow', /^(bigger|biger|larger|grow|growup|up)$/],
  ['shrink', /^(smaller|smaler|tinier|shrink|down)$/],
  ['tiny', /^(tiny|tinny|smallest)$/],
  ['small', /^small$/],
  ['medium', /^(medium|meduim|middle|normal)$/],
  ['large', /^(large|big|huge|biggest|largest)$/],
]

const patternOf = (name: string) => new RegExp(`(^|[^\\p{L}])${name}(?=[^\\p{L}]|$)`, 'giu')

export const isMentioned = (name: string, prompt: string) => patternOf(name).test(prompt)

export const wishIn = (prompt: string, name: string): Wish | null => {
  const words = prompt.replace(patternOf(name), ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const request = words.filter(word => !POLITE_WORDS.has(word)).join('')

  return WISHES.find(([, pattern]) => pattern.test(request))?.[0] ?? null
}

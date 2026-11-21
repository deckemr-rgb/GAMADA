/**
 * collect/simhash.ts — 64-bit simhash for near-duplicate posts (contract §4.3).
 *
 * Text = title + snippet, normalised (lowercase, diacritics and punctuation removed), cut into word 3-shingles, each
 * shingle hashed with FNV-1a 64. Two posts are near-duplicates when their simhashes differ in ≤ 3 bits. The 64 bits
 * are split into four 16-bit bands (sh0…sh3) so the store can find candidates with an index: two hashes within
 * Hamming distance 3 always share at least one band (pigeonhole).
 */
import { fnv64, hex64 } from './canon.js'

export const NEAR_DUP_MAX_HAMMING = 3
/** fewer tokens than this carry too little signal for a near-duplicate decision */
export const MIN_TOKENS = 4

export function normalizeText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
export const tokensOf = (s: string): string[] => normalizeText(s).split(' ').filter(Boolean)

export function shingles(tokens: readonly string[], k = 3): string[] {
  if (tokens.length < k) return tokens.length ? [tokens.join(' ')] : []
  const out: string[] = []
  for (let i = 0; i + k <= tokens.length; i++) out.push(tokens.slice(i, i + k).join(' '))
  return out
}

export function simhash64(text: string): bigint {
  const sh = shingles(tokensOf(text))
  if (!sh.length) return 0n
  const v = new Array<number>(64).fill(0)
  for (const s of sh) {
    const h = fnv64(s)
    for (let i = 0; i < 64; i++) v[i]! += (h >> BigInt(i)) & 1n ? 1 : -1
  }
  let out = 0n
  for (let i = 0; i < 64; i++) if (v[i]! > 0) out |= 1n << BigInt(i)
  return out
}

export function hamming(a: bigint, b: bigint): number {
  let x = a ^ b
  let n = 0
  while (x) {
    x &= x - 1n
    n++
  }
  return n
}

export interface SimhashParts {
  hex: string
  bands: [number, number, number, number]
  value: bigint
  tokens: number
}
export function simhashParts(text: string): SimhashParts {
  const value = simhash64(text)
  const band = (i: number) => Number((value >> BigInt(16 * i)) & 0xffffn)
  return { hex: hex64(value), bands: [band(0), band(1), band(2), band(3)], value, tokens: tokensOf(text).length }
}
export const fromHex = (h: string): bigint => BigInt(`0x${h || '0'}`)

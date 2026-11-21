/**
 * enrich/text.ts — small text helpers shared by the enrichment modules (lane C, Tahap 12): normalisation, content
 * tokens, Jaccard, FNV-1a hashes and a 64-bit simhash. Pure functions, no dependency, no I/O.
 */

/** lowercase, accents removed, punctuation → space, single spaces */
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export const words = (s: string): string[] => {
  const n = normalize(s)
  return n ? n.split(' ') : []
}

/**
 * Function words of ID / EN / the regional languages, plus fact-check label words: they carry no claim content, so
 * clustering and fact-check matching ignore them ("[SALAH] Tanggul jebol" and "Tanggul jebol" share every token).
 */
const STOP = new Set(
  [
    // id
    'yang dan di ke dari ini itu tidak dengan untuk akan sudah ada juga karena pada kami saya kita bisa belum lagi kata oleh bagi telah dalam para atau agar hingga sejak saat soal usai jadi masih pun namun tak bukan hal kini secara akibat terkait jelang bakal sebut minta diminta tetap dua tiga satu baru',
    // en
    'the and is are of to in for with this that not was has have from on at by will be as it its an or but after over new says said',
    // jv / su / min function words that slip into headlines
    'ora sing wis ana iki kuwi karo teu aya nu jeung ieu eta indak ado alah nan jo iko',
    // fact-check labels and rumour framing (not claim content)
    'salah hoaks hoax keliru fitnah penipuan disinformasi misinformasi menyesatkan satire benar fakta cek faktual klarifikasi false misleading true partly sebagian beredar viral video foto',
  ]
    .join(' ')
    .split(' '),
)

/** content tokens: normalised words of ≥ 3 letters that are not function or label words, first-seen order, unique */
export function contentTokens(s: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const w of words(s)) {
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w) || seen.has(w)) continue
    seen.add(w)
    out.push(w)
  }
  return out
}

export function jaccard(a: ReadonlySet<string> | readonly string[], b: ReadonlySet<string> | readonly string[]): number {
  const A = a instanceof Set ? a : new Set(a as readonly string[])
  const B = b instanceof Set ? b : new Set(b as readonly string[])
  if (A.size === 0 || B.size === 0) return 0
  let inter = 0
  for (const t of A) if (B.has(t)) inter++
  return inter / (A.size + B.size - inter)
}

/** FNV-1a 32-bit (unsigned) */
export function fnv1a32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

const FNV64_OFFSET = 0xcbf29ce484222325n
const FNV64_PRIME = 0x100000001b3n
const MASK64 = (1n << 64n) - 1n
export function fnv1a64(s: string): bigint {
  let h = FNV64_OFFSET
  for (let i = 0; i < s.length; i++) {
    h ^= BigInt(s.charCodeAt(i))
    h = (h * FNV64_PRIME) & MASK64
  }
  return h
}

/** 64-bit simhash over word 3-shingles of the normalised text (same recipe as the collector's dedupe) */
export function simhash64(text: string): bigint {
  const w = words(text)
  if (w.length === 0) return 0n
  const shingles: string[] = []
  if (w.length < 3) shingles.push(w.join(' '))
  else for (let i = 0; i + 3 <= w.length; i++) shingles.push(`${w[i]} ${w[i + 1]} ${w[i + 2]}`)
  const v = new Array<number>(64).fill(0)
  for (const sh of shingles) {
    const h = fnv1a64(sh)
    for (let b = 0; b < 64; b++) v[b]! += (h >> BigInt(b)) & 1n ? 1 : -1
  }
  let out = 0n
  for (let b = 0; b < 64; b++) if (v[b]! > 0) out |= 1n << BigInt(b)
  return out
}

export function hamming64(a: bigint, b: bigint): number {
  let x = a ^ b
  let n = 0
  while (x) {
    x &= x - 1n
    n++
  }
  return n
}

export const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)
export const round2 = (n: number): number => Math.round(n * 100) / 100

/** escape a literal for a RegExp source */
export const reEscape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * whole-word, case- and accent-insensitive matcher for a phrase ("Padang Utara" also matches "padang-utara");
 * letters or digits next to the phrase break the match ("Padangan" never matches "Padang")
 */
export function phraseRe(phrase: string, prefix = ''): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${prefix}${phraseBody(phrase)}(?![\\p{L}\\p{N}])`, 'u')
}
/** the phrase as a RegExp source without boundaries (words joined by spaces or hyphens) */
export const phraseBody = (phrase: string): string =>
  normalize(phrase).split(' ').filter(Boolean).map(reEscape).join('[\\s-]+')

/** text prepared for phraseRe: accents removed and lowercased, punctuation kept as spaces */
export const matchable = (s: string): string => normalize(s)

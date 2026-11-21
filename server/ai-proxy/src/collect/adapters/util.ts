/**
 * collect/adapters/util.ts — normalisation helpers every adapter shares (contract §4.1 "Normalisation rules").
 * Local on purpose: lane B does not import lane A's canon.ts, so the lanes compile independently; the store
 * canonicalises the url and recomputes the id on insert.
 */
import type { MentionKind, Platform, PostLang, ThumbSpec } from '../types.js'
import { decodeEntities } from './xml.js'

export const TITLE_MAX = 200
export const SNIPPET_MAX = 280

/** FNV-1a 32-bit */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}
/** 'LV-' + base36 FNV-1a of the url (the store recomputes it from the canonical url) */
export const postId = (url: string): string => `LV-${fnv1a(url).toString(36)}`
/** 'FC-' + base36 FNV-1a of the url */
export const factCheckId = (url: string): string => `FC-${fnv1a(url).toString(36)}`

/** cut to `max` characters at a word boundary, with an ellipsis when cut */
export function clip(s: string, max: number): string {
  const t = s.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max - 1)
  const sp = cut.lastIndexOf(' ')
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`
}

/** HTML → plain text: scripts / styles dropped, tags removed, entities decoded, whitespace collapsed */
export function stripHtml(s: string): string {
  let t = s
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
  // decode twice: feeds often carry entity-escaped HTML that itself holds entities
  t = decodeEntities(decodeEntities(t))
  t = t.replace(/<[^>]*>/g, ' ')
  // WordPress footer and read-more marks
  t = t.replace(/\bThe post .{1,300}? appeared first on .{1,120}?\.?\s*$/i, ' ')
  t = t.replace(/\[(?:…|\.\.\.)\]/g, ' ').replace(/\s*(?:Baca selengkapnya|Selengkapnya)\s*(?:…|\.\.\.)?\s*$/i, ' ')
  // eslint-free control-character removal (tab / newline become spaces below)
  t = Array.from(t, (c) => (c.charCodeAt(0) < 0x20 ? ' ' : c)).join('')
  return t.replace(/\s+/g, ' ').trim()
}

/** '@warga.kali88' → '@wa***88' (the Tahap 11 rule of src/demo-kit/sources/platforms.ts maskHandle) */
export function maskHandle(h: string): string {
  const at = h.startsWith('@')
  const body = at ? h.slice(1) : h
  if (body.length <= 3) return `${at ? '@' : ''}${body.slice(0, 1)}***`
  const tail = body.match(/\d{1,2}$/)?.[0] ?? ''
  return `${at ? '@' : ''}${body.slice(0, 2)}***${tail}`
}

/** mask every '@handle' in a text, except the ones `keep` allows (allowlisted official / media accounts) */
export function maskHandles(text: string, keep: (handle: string) => boolean = () => false): string {
  return text.replace(/(^|[^\w@.])@([A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?)/g, (m, pre: string, h: string) =>
    keep(h.toLowerCase()) ? m : `${pre}${maskHandle(`@${h}`)}`,
  )
}

/** title as stored: plain text, ≤ 200 chars; null when empty */
export function cleanTitle(raw: string | null | undefined, keep?: (h: string) => boolean): string | null {
  if (!raw) return null
  const t = clip(maskHandles(stripHtml(raw), keep), TITLE_MAX)
  return t || null
}
/** snippet as stored: plain text, '@handles' masked, ≤ 280 chars */
export function cleanSnippet(raw: string | null | undefined, keep?: (h: string) => boolean): string {
  if (!raw) return ''
  return clip(maskHandles(stripHtml(raw), keep), SNIPPET_MAX)
}

/* ------------------------------------------------------------------ time */

const WIB_MS = 7 * 3600_000
const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** ISO 8601 in WIB with offset: '2026-11-21T10:04:00+07:00' */
export function isoWib(ms: number): string {
  const d = new Date(ms + WIB_MS)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+07:00`
}
/** WIB day key 'YYYY-MM-DD' */
export const dayWib = (ms: number): string => isoWib(ms).slice(0, 10)

const ZONES: Record<string, string> = { WIB: '+0700', WITA: '+0800', WIT: '+0900', UT: '+0000', UTC: '+0000', GMT: '+0000', Z: '+0000' }

/**
 * Parse a published date in the shapes the sources use: RFC 822 ('Sat, 21 Nov 2026 06:48:01 +0700', '… WIB'),
 * ISO 8601 ('2026-11-21T03:12:45+0000', '2026-11-20T08:00:00' = UTC), GDELT ('20261121T013000Z'), epoch seconds.
 * null when unreadable.
 */
export function parseDate(s: string | number | null | undefined): number | null {
  if (s === null || s === undefined || s === '') return null
  if (typeof s === 'number') return Number.isFinite(s) ? (s < 1e12 ? s * 1000 : s) : null
  const t = s.trim()
  const g = t.match(/^(\d{4})(\d{2})(\d{2})T?(\d{2})(\d{2})(\d{2})Z?$/)
  if (g) return Date.UTC(+g[1]!, +g[2]! - 1, +g[3]!, +g[4]!, +g[5]!, +g[6]!)
  // ISO without zone → UTC; '+0000' → '+00:00'
  let iso = t.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(iso)) iso += 'Z'
  if (/^\d{4}-\d{2}-\d{2}T/.test(iso)) {
    const v = Date.parse(iso)
    return Number.isFinite(v) ? v : null
  }
  const rfc = t.replace(/\s([A-Z]{1,4})$/, (m, z: string) => (ZONES[z] ? ` ${ZONES[z]}` : m))
  const v = Date.parse(rfc)
  return Number.isFinite(v) ? v : null
}

/* ------------------------------------------------------------------ platform, text, language */

export const kindOfPlatform = (p: Platform): MentionKind => (p === 'news' || p === 'web' ? 'berita' : p === 'forum' ? 'forum' : 'sosmed')

/** lower case, diacritics removed, every non-letter/digit a single space */
export function normText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
/** whole-word phrase match on normalised text (`text` already normalised) */
export function hasPhrase(normalisedText: string, phrase: string): boolean {
  const p = normText(phrase)
  return p.length > 0 && ` ${normalisedText} `.includes(` ${p} `)
}

const STOP: Record<Exclude<PostLang, 'id'>, readonly string[]> = {
  en: ['the', 'and', 'of', 'to', 'is', 'are', 'in', 'for', 'with', 'on', 'was', 'this', 'that', 'from'],
  jv: ['ora', 'sing', 'nang', 'neng', 'karo', 'wis', 'uwis', 'iki', 'kuwi', 'opo', 'piye', 'ojo', 'mergo', 'kowe', 'lho', 'wae', 'ning', 'arep'],
  su: ['teu', 'henteu', 'mah', 'euy', 'naon', 'kumaha', 'abdi', 'sareng', 'ieu', 'eta', 'nu', 'geus', 'keur', 'teh', 'atuh', 'pisan'],
  min: ['indak', 'ndak', 'awak', 'nan', 'baa', 'bana', 'rancak', 'urang', 'lai', 'alah', 'dek', 'ko', 'kok', 'jo', 'sajo', 'pai'],
}
const ID_STOP = ['yang', 'dan', 'di', 'ke', 'dari', 'tidak', 'untuk', 'dengan', 'ini', 'itu', 'akan', 'pada', 'warga', 'sudah', 'jalan']

/** a cheap language hint (lane C refines it): the source's own hint when it is one of ours, else stopword counts */
export function guessLang(text: string, hint?: string | null): PostLang {
  const h = (hint ?? '').toLowerCase()
  if (h.startsWith('en')) return 'en'
  if (h === 'jv' || h === 'jw' || h.startsWith('jav')) return 'jv'
  if (h === 'su' || h.startsWith('sun')) return 'su'
  if (h === 'min') return 'min'
  const words = normText(text).split(' ')
  if (words.length < 3) return 'id'
  const count = (list: readonly string[]) => words.reduce((n, w) => n + (list.includes(w) ? 1 : 0), 0)
  const idScore = count(ID_STOP)
  let best: PostLang = 'id'
  let bestScore = 0
  for (const k of Object.keys(STOP) as Exclude<PostLang, 'id'>[]) {
    const sc = count(STOP[k])
    if (sc > bestScore) {
      best = k
      bestScore = sc
    }
  }
  return bestScore >= 2 && bestScore > idScore ? best : 'id'
}

/* ------------------------------------------------------------------ thumbnail and reach */

const MOTIF_HUE: Record<ThumbSpec['motif'], number> = { banjir: 205, bendungan: 192, jalan: 28, kerumunan: 162, dokumen: 222, pasar: 38, peta: 118, umum: 258 }

/** the illustration motif from title / snippet keywords (the same families as the Tahap 11 simulation) */
export function motifOf(text: string): ThumbSpec['motif'] {
  const t = normText(text)
  if (/\b(bendung|bendungan|waduk|pintu air|tanggul)\b/.test(t)) return 'bendungan'
  if (/\b(banjir|genangan|luapan|longsor|hujan deras|air sungai)\b/.test(t)) return 'banjir'
  if (/\b(jalan|aspal|lubang|jembatan|macet|tol)\b/.test(t)) return 'jalan'
  if (/\b(antre|antri|demo|unjuk rasa|aksi|massa|kerumunan)\b/.test(t)) return 'kerumunan'
  if (/\b(harga|pasar|beras|cabai|minyak|telur|sembako|inflasi)\b/.test(t)) return 'pasar'
  if (/\b(apbd|anggaran|perda|surat|dokumen|regulasi|kebijakan|izin)\b/.test(t)) return 'dokumen'
  if (/\b(wilayah|peta|kecamatan|desa|tata ruang)\b/.test(t)) return 'peta'
  return 'umum'
}

/** a deterministic ThumbSpec from the url hash (contract §4.1): kind from the platform, motif from keywords */
export function thumbFor(url: string, text: string, platform: Platform, opts: { video?: boolean; photo?: boolean; durationSec?: number } = {}): ThumbSpec {
  const h = fnv1a(url)
  const motif = motifOf(text)
  const hue = (MOTIF_HUE[motif] + ((h % 29) - 14) + 360) % 360
  const kind: ThumbSpec['kind'] =
    platform === 'youtube' || platform === 'tiktok' || opts.video ? 'video' : opts.photo || platform === 'instagram' ? 'photo' : platform === 'news' || platform === 'web' ? 'article' : 'text'
  const spec: ThumbSpec = { kind, motif, hue, seed: h % 10000 }
  if (kind === 'video' && opts.durationSec !== undefined && opts.durationSec > 0) spec.durationSec = Math.round(opts.durationSec)
  return spec
}

/** reach estimate by publisher tier (contract §4.1) */
export const TIER_REACH = { national: 50_000, regional: 8_000, local: 2_000 } as const
/** social reach estimate: likes + comments + shares × 10, at least 50 */
export const socialReach = (likes: number, comments: number, shares: number): number => Math.max(50, Math.round((likes + comments + shares) * 10))

/** a non-negative integer from an API count ('1234', 1234, undefined) */
export const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseInt(v, 10) : typeof v === 'number' ? v : 0
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

/** hostname without 'www.' (lower case); '' when the url is invalid */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}
/** true when host equals the domain or is a subdomain of it */
export const hostIn = (host: string, domains: readonly string[]): boolean => domains.some((d) => host === d || host.endsWith(`.${d}`))

/** ISO 8601 duration 'PT1H4M13S' → seconds */
export function isoDurationSec(s: string | undefined): number | undefined {
  const m = s?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!m) return undefined
  return (+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0)
}

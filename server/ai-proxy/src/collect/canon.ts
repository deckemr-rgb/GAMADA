/**
 * collect/canon.ts — canonical forms (contract §4.1, §4.3, §6).
 *
 * - canonicalUrl(): one URL per article/post (tracking params, fragments, AMP / mobile variants, www, trailing slash
 *   stripped; https forced; host lowercased; remaining query sorted)
 * - ids: 'LV-' / 'FC-' + base36 FNV-1a 64 of the canonical url; 'ST-live-' + base36 FNV-1a 64 of a story key
 * - time: epoch ms ⇄ ISO with the WIB offset, WIB day keys
 * - pseudonyms: 'warga-xxxxxx' from an HMAC of platform + handle (RADAR_PSEUDONYM_SALT)
 * - sanitizePost() / publicGate(): the collector core's own §7.3 enforcement (defence in depth on top of the
 *   adapters): HTML stripped, lengths capped, e-mails removed, citizen handles masked, citizen posts without a
 *   handle-free permalink dropped, and the `public_ok` decision.
 */
import { createHmac } from 'node:crypto'
import type { NormalizedPost, Platform, PostLang, PublisherKind, RegionId } from './types.js'

/* ------------------------------------------------------------------ hashing */

const FNV64_OFFSET = 0xcbf29ce484222325n
const FNV64_PRIME = 0x100000001b3n
const MASK64 = 0xffffffffffffffffn
const enc = new TextEncoder()

/** FNV-1a 64-bit over the UTF-8 bytes */
export function fnv64(s: string): bigint {
  let h = FNV64_OFFSET
  for (const b of enc.encode(s)) {
    h ^= BigInt(b)
    h = (h * FNV64_PRIME) & MASK64
  }
  return h
}
export const hex64 = (h: bigint): string => h.toString(16).padStart(16, '0')

export const postIdOf = (canonical: string): string => `LV-${fnv64(canonical).toString(36)}`
export const factCheckIdOf = (url: string): string => `FC-${fnv64(canonicalUrl(url) ?? url).toString(36)}`
/** hash of a canonical url, the key of the `erased` table */
export const urlHashOf = (canonical: string): string => hex64(fnv64(canonical))
/** 'ST-live-<base36>' (matches the Tahap 11 isStoryId /^ST-[a-z0-9-]+$/) */
export const storyIdOf = (storyKey: string): string =>
  /^ST-[a-z0-9-]+$/.test(storyKey) ? storyKey : `ST-live-${fnv64(storyKey).toString(36)}`

/* ------------------------------------------------------------------ time (WIB) */

const WIB_MS = 7 * 3600 * 1000
/** '2026-11-21T10:04:00+07:00' */
export const isoWib = (ms: number): string => `${new Date(ms + WIB_MS).toISOString().slice(0, 19)}+07:00`
/** WIB calendar day 'YYYY-MM-DD' */
export const dayWib = (ms: number): string => new Date(ms + WIB_MS).toISOString().slice(0, 10)
/** epoch ms of 00:00 WIB of the day that contains `ms` */
export const dayStartWib = (ms: number): number => Math.floor((ms + WIB_MS) / 86_400_000) * 86_400_000 - WIB_MS
export const parseIso = (s: string | null | undefined): number | null => {
  if (!s) return null
  const t = Date.parse(s)
  return Number.isFinite(t) ? t : null
}

/* ------------------------------------------------------------------ URL canonicalisation */

/** query keys that only track the click, never identify the article */
const TRACKING_KEYS = new Set([
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'igshid', 'igsh', 'mc_cid', 'mc_eid',
  '_ga', '_gl', 'ref', 'ref_src', 'ref_url', 'source', 'src', 'si', 'feature', 'pp', 'ab_channel', 'spm', 'share',
  'amp', 'amp_js_v', 'amp_gsa', 'usqp', 'outputtype', 'from', 'tt_from', 'tt_medium', 's', 't_ref', 'cmpid', 'ocid',
  'xtor', 'hl', 'oc', 'utm',
])
/** paths where `?s=`/`?t=`-style keys are part of the identity and must not be dropped */
const KEEP_KEYS_ALWAYS = new Set(['v', 'id', 'p', 'story_fbid', 'storyid', 'articleid', 'page_id'])

/**
 * The canonical form of a URL, or null when it is not an http(s) URL. Idempotent: canonicalUrl(canonicalUrl(u)) is
 * the same string.
 */
export function canonicalUrl(raw: string): string | null {
  let u: URL
  try {
    u = new URL(raw.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null

  // Google AMP cache: https://www-example-com.cdn.ampproject.org/c/s/www.example.com/path → https://www.example.com/path
  if (u.hostname.endsWith('.cdn.ampproject.org')) {
    const m = u.pathname.match(/^\/[a-z]\/(s\/)?([^/]+)(\/.*)?$/)
    if (m?.[2]) {
      try {
        u = new URL(`https://${m[2]}${m[3] ?? '/'}${u.search}`)
      } catch {
        return null
      }
    }
  }

  let host = u.hostname.toLowerCase().replace(/\.$/, '')
  // mobile / AMP host variants and www
  host = host.replace(/^(www\d?|m|mobile|amp)\./, '')
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1).split('/')[0]
    if (id) return `https://youtube.com/watch?v=${id}`
  }
  if (host === 'twitter.com' || host === 'mobile.twitter.com') host = 'x.com'

  let path = u.pathname.replace(/\/{2,}/g, '/')
  // AMP path variants: /amp, /amp/, /amp/<rest>, <slug>.amp, <slug>/amp.html
  path = path.replace(/\/amp(\.html)?\/?$/i, '/').replace(/^\/amp\//i, '/').replace(/\.amp(\.html)?$/i, '')
  if (path.length > 1) path = path.replace(/\/+$/, '')
  if (path === '') path = '/'

  const kept: [string, string][] = []
  for (const [k, v] of u.searchParams) {
    const key = k.toLowerCase()
    if (!KEEP_KEYS_ALWAYS.has(key) && (key.startsWith('utm_') || TRACKING_KEYS.has(key))) continue
    kept.push([k, v])
  }
  kept.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0] < b[0] ? -1 : 1))
  const qs = kept.length ? `?${new URLSearchParams(kept).toString()}` : ''
  const port = u.port && u.port !== '80' && u.port !== '443' ? `:${u.port}` : ''
  return `https://${host}${port}${path === '/' ? '' : path}${qs}`
}

/** Redact secrets in a URL or message before it is logged or stored (`key=`, `token=`, bearer values). */
export function redact(s: string): string {
  return s
    .replace(/([?&](?:key|api_key|apikey|token|access_token|client_secret|sig|signature)=)[^&#\s]*/gi, '$1***')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/g, '$1***')
}

/* ------------------------------------------------------------------ pseudonyms (spec §7.3) */

/** 'warga-k3f9qa' is a collection pseudonym (same rule as Tahap 11 isPseudonym) */
export const isPseudonym = (s: string): boolean => /^@?warga-[0-9a-z]{6}$/.test(s)

export interface Pseudonymizer {
  /** 'warga-xxxxxx' for a citizen handle; stable for the same salt, platform and handle (case-insensitive) */
  pseudonym: (platform: Platform, handle: string) => string
  /** full HMAC hex (grouping only; never shown, never the handle) */
  authorHash: (platform: Platform, handle: string) => string
}
export function createPseudonymizer(salt: string): Pseudonymizer {
  const mac = (platform: Platform, handle: string) =>
    createHmac('sha256', salt).update(`${platform}|${handle.replace(/^@/, '').trim().toLowerCase()}`).digest('hex')
  return {
    pseudonym: (platform, handle) => {
      const n = BigInt(`0x${mac(platform, handle).slice(0, 12)}`) % 2176782336n // 36^6
      return `warga-${n.toString(36).padStart(6, '0')}`
    },
    authorHash: mac,
  }
}

/** '@warga.kali88' → '@wa***88' (the Tahap 11 maskHandle rule, repeated because the proxy cannot import browser code) */
export function maskHandle(h: string): string {
  const at = h.startsWith('@')
  const body = at ? h.slice(1) : h
  if (body.length <= 3) return `${at ? '@' : ''}${body.slice(0, 1)}***`
  const tail = body.match(/\d{1,2}$/)?.[0] ?? ''
  return `${at ? '@' : ''}${body.slice(0, 2)}***${tail}`
}

const MASKED_RE = /^@[A-Za-z0-9_.]{1,2}\*{3}\d{0,2}$/
const EMAIL_G = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const EMAIL_1 = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/

/** mask every '@handle' (not preceded by a word char, so e-mails do not count) that is not already masked or a pseudonym */
export function maskHandlesIn(text: string): string {
  return text.replace(handleTokens(), (m) => (MASKED_RE.test(m) || isPseudonym(m) ? m : maskHandle(m)))
}
/** '@' + a handle that starts and ends with a letter/digit/underscore (trailing '.' or '-' stays outside) */
const handleTokens = () => /(?<![\w.])@[A-Za-z0-9_](?:[A-Za-z0-9_.-]*[A-Za-z0-9_])?(?:\*{3}\d{0,2})?/g
/** true when the text still carries an unmasked '@handle' */
export function hasUnmaskedHandle(text: string): boolean {
  for (const m of text.matchAll(handleTokens())) {
    if (!MASKED_RE.test(m[0]) && !isPseudonym(m[0])) return true
  }
  return false
}

/* ------------------------------------------------------------------ text */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' }
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number.parseInt(e.slice(1), 10)
      return Number.isFinite(cp) && cp > 31 && cp < 0x110000 ? String.fromCodePoint(cp) : ' '
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}
/** plain text: tags and CDATA removed, entities decoded, control chars and whitespace runs collapsed */
export function plainText(s: string): string {
  let t = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  t = t.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
  t = decodeEntities(t).replace(/<[^>]*>/g, ' ')
  // eslint-disable-next-line no-control-regex
  return t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
}
/** cap a string at `max` UTF-16 units, ending in '…' when cut */
export function clamp(s: string, max: number): string {
  if (s.length <= max) return s
  return `${s.slice(0, max - 1).replace(/\s+\S*$/, '').trimEnd() || s.slice(0, max - 1)}…`
}

export const TITLE_MAX = 200
export const SNIPPET_MAX = 280

/* ------------------------------------------------------------------ handle-free permalinks (contract §4.1) */

/** the only URL forms a citizen post may be stored under (on the canonical url) */
const HANDLE_FREE: Partial<Record<Platform, RegExp>> = {
  x: /^https:\/\/x\.com\/i\/(web\/)?status\/\d+$/,
  instagram: /^https:\/\/instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+$/,
  threads: /^https:\/\/threads\.(net|com)\/t\/[A-Za-z0-9_-]+$/,
  forum: /^https:\/\/reddit\.com\/comments\/[a-z0-9]+$/,
  youtube: /^https:\/\/youtube\.com\/(watch\?v=[A-Za-z0-9_-]{6,}|shorts\/[A-Za-z0-9_-]{6,})$/,
}
export function isHandleFree(platform: Platform, canonical: string): boolean {
  return HANDLE_FREE[platform]?.test(canonical) ?? false
}

/* ------------------------------------------------------------------ sanitize + public gate */

const REGIONS: readonly RegionId[] = ['bojonegoro', 'bandung', 'padang']
const LANGS: readonly PostLang[] = ['id', 'jv', 'su', 'min', 'en']
const KINDS: readonly PublisherKind[] = ['media', 'resmi', 'terverifikasi', 'komunitas', 'warga']

/** a post after the core's own §7.3 pass, ready for the store */
export interface PreparedPost extends NormalizedPost {
  canonicalUrl: string
  /** epoch ms */
  publishedMs: number
  collectedMs: number
  transient: boolean
  publicOk: boolean
}

export type DropReason = 'bad-url' | 'bad-region' | 'citizen-handle' | 'citizen-url'

/**
 * Apply the core's §7.3 rules to an adapter post. Returns the prepared post, or a drop reason: a citizen post whose
 * publisher is not a pseudonym or that has no handle-free permalink is never stored (the raw handle could leak).
 */
export function sanitizePost(p: NormalizedPost, nowMs: number, storage: 'persist' | 'transient'): PreparedPost | DropReason {
  const canonical = canonicalUrl(p.url)
  if (!canonical) return 'bad-url'
  if (!REGIONS.includes(p.region)) return 'bad-region'
  const publisherKind: PublisherKind = KINDS.includes(p.publisherKind) ? p.publisherKind : 'warga'
  const citizen = publisherKind === 'warga'
  if (citizen && !isPseudonym(p.publisher)) return 'citizen-handle'
  if (citizen && !isHandleFree(p.platform, canonical)) return 'citizen-url'

  const clean = (s: string | null | undefined, max: number): string => {
    let t = plainText(s ?? '').replace(EMAIL_G, '[email]')
    if (citizen) t = maskHandlesIn(t)
    return clamp(t, max)
  }
  const title = p.title === null || p.title === undefined ? null : clean(p.title, TITLE_MAX) || null
  const snippet = clean(p.snippet, SNIPPET_MAX)
  const published = parseIso(p.publishedAt)
  const publishedMs = published === null || published > nowMs ? nowMs : published
  const transient = storage === 'transient'
  const thumbOk = typeof p.officialThumbUrl === 'string' && /^https:\/\/i\.ytimg\.com\//.test(p.officialThumbUrl)
  const prepared: PreparedPost = {
    ...p,
    id: postIdOf(canonical),
    url: canonical,
    canonicalUrl: canonical,
    publisher: plainText(p.publisher).slice(0, 120) || 'tanpa-nama',
    publisherKind,
    title,
    snippet,
    lang: LANGS.includes(p.lang) ? p.lang : 'id',
    publishedAt: isoWib(publishedMs),
    collectedAt: isoWib(nowMs),
    reach: Math.max(0, Math.round(Number.isFinite(p.reach) ? p.reach : 0)),
    reachEstimated: Boolean(p.reachEstimated),
    matchedKeyword: plainText(p.matchedKeyword ?? '').slice(0, 60),
    aiOptOut: Boolean(p.aiOptOut),
    publishedMs,
    collectedMs: nowMs,
    transient,
    publicOk: false,
  }
  if (!thumbOk) delete prepared.officialThumbUrl
  prepared.publicOk = publicGate(prepared)
  return prepared
}

/**
 * The §7.3 public gate (contract §6): only these posts may reach a visitor without the presenter token.
 * Live origin, not transient (Brave), a safe publisher (citizen = pseudonym + handle-free url), capped and plain
 * text, and no unmasked '@handle' anywhere in title or snippet.
 */
export function publicGate(p: Pick<PreparedPost, 'transient' | 'publisher' | 'publisherKind' | 'platform' | 'canonicalUrl' | 'title' | 'snippet'>): boolean {
  if (p.transient) return false
  if (p.publisherKind === 'warga' && (!isPseudonym(p.publisher) || !isHandleFree(p.platform, p.canonicalUrl))) return false
  const title = p.title ?? ''
  if (title.length > TITLE_MAX || p.snippet.length > SNIPPET_MAX) return false
  if (/<[a-z/!][^>]*>/i.test(title) || /<[a-z/!][^>]*>/i.test(p.snippet)) return false
  if (hasUnmaskedHandle(title) || hasUnmaskedHandle(p.snippet)) return false
  return !EMAIL_1.test(title) && !EMAIL_1.test(p.snippet)
}

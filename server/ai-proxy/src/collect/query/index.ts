/**
 * collect/query — the per-region query builder of the Radar Isu collector (lane C, Tahap 12; contract §4.8).
 *
 * buildQuery()   presenter keywords (or a watch list) + region → SearchQuery: place terms from the region pack,
 *                ranked by relevance to the keyword, and one boolean term per keyword.
 * queryFor()     the same query trimmed to one adapter's query-length limit ("per-source query strings").
 * watchList()    default keywords of a scheduled poll.
 * matchKeyword() which keyword a collected text matches (→ NormalizedPost.matchedKeyword), for feeds without search.
 * kecamatanOf()  the kecamatan a text names (whole word; never guessed; the region's own name does not count).
 *
 * Terms are place and office names only (regions.gen.ts); a person's name is never part of a query (spec §7.3).
 */
import type { AdapterId, IsoTime, Platform, PostLang, QueryTerm, RegionId, SearchQuery } from '../types.js'
import { REGIONS } from './regions.gen.js'
import type { RegionTerms } from './regions.gen.js'
import { matchable, normalize, phraseRe } from '../enrich/text.js'

export { REGIONS }
export type { RegionTerms }

export const REGION_IDS = Object.keys(REGIONS) as RegionId[]
export const isRegionId = (v: unknown): v is RegionId => typeof v === 'string' && Object.hasOwn(REGIONS, v)

/** at most this many place terms per query (contract §4.8) */
export const MAX_PLACE_TERMS = 12
/** default query length when the adapter has no documented limit */
export const DEFAULT_QUERY_LIMIT = 400
/**
 * query-length limits per adapter (characters of one `q`). Brave: 400 chars / 50 words; YouTube q: kept short;
 * X recent search: 512; Reddit: 512; GDELT: long queries time out, so short; RSS / fact-check feeds filter locally.
 */
export const QUERY_LIMITS: Partial<Record<AdapterId, number>> = {
  gdelt: 250,
  brave: 400,
  youtube: 200,
  x: 512,
  reddit: 512,
  'factcheck-google': 200,
  threads: 100,
  instagram: 100,
  facebook: 200,
  apify: 400,
}

const ALL_LANGS: readonly PostLang[] = ['id', 'jv', 'su', 'min', 'en']

/** keyword families that pull particular place kinds first (a flood keyword → rivers and flood kecamatan) */
const FLOOD = /banjir|genang|luap|tanggul|sungai|kali|bengawan|batang|bendung|waduk|longsor|flood|river|dam/i
const PRICE = /harga|pasar|beras|cabai|cabe|bawang|minyak|sembako|inflasi|price|market/i
const SERVICE = /layanan|ktp|adminduk|antre|antri|bansos|bantuan|pajak|izin|perizinan|rsud|puskesmas|sekolah|dinas|service/i

const quote = (s: string): string => `"${s.replace(/"/g, '')}"`

/** place terms of a region ranked for a set of keywords (short name first, ≤ MAX_PLACE_TERMS, unique) */
export function placeTermsFor(region: RegionId, keywords: readonly string[]): string[] {
  const r = REGIONS[region]
  const kw = keywords.join(' ')
  const kecName = (id: string) => r.kecamatan.find((k) => k.id === id)?.name
  const floodKec = r.scenario.floodKecamatanIds.map(kecName).filter((n): n is string => !!n)
  const ordered: (string | null | undefined)[] = [r.shortName]
  if (FLOOD.test(kw)) ordered.push(r.scenario.floodRiver, ...r.rivers.slice(0, 2), r.scenario.dam, ...floodKec)
  if (PRICE.test(kw)) ordered.push(...r.markets.slice(0, 4))
  if (SERVICE.test(kw)) ordered.push(...r.opd.filter((o) => /dinsos|disdukcapil|dinkes|disdik|bapenda|dpmptsp/i.test(o)))
  // then the kecamatan of the flood scenario (the most-discussed areas in the demo), the first landmarks (dam, town
  // hall: spec §7.1 "nama tempat, OPD, landmark, sungai"), the rest of the kecamatan, rivers
  ordered.push(...floodKec, ...r.landmarks.slice(0, 2), ...r.kecamatan.map((k) => k.name), ...r.rivers)
  const out: string[] = []
  const seen = new Set<string>()
  for (const t of ordered) {
    if (!t) continue
    const k = normalize(t)
    // the region's own kecamatan of the same name adds nothing
    if (seen.has(k)) continue
    seen.add(k)
    out.push(t)
    if (out.length >= MAX_PLACE_TERMS) break
  }
  return out
}

/** one boolean term: '"<keyword>" (<Region> OR <place> …)', trimmed to `maxLen` by dropping trailing place terms */
export function termFor(keyword: string, places: readonly string[], maxLen = DEFAULT_QUERY_LIMIT): QueryTerm {
  const kw = keyword.trim()
  const base = quote(kw)
  const fmt = (p: string) => (/\s/.test(p) ? quote(p) : p)
  const ps = [...places]
  while (ps.length > 0) {
    const q = ps.length === 1 ? `${base} ${fmt(ps[0]!)}` : `${base} (${ps.map(fmt).join(' OR ')})`
    if (q.length <= maxLen) return { keyword: kw, q }
    ps.pop()
  }
  return { keyword: kw, q: base.length <= maxLen ? base : base.slice(0, maxLen) }
}

export interface BuildQueryInput {
  region: RegionId
  keywords: readonly string[]
  /** default: now − 24 h */
  since?: IsoTime
  until?: IsoTime
  /** informational: the platforms the job runs (the adapters each pick their own; kept for the job log) */
  platforms?: readonly Platform[]
  limit?: number
  langs?: readonly PostLang[]
  /** query length limit of the terms (default DEFAULT_QUERY_LIMIT; queryFor() trims per adapter) */
  maxQueryLength?: number
  /** clock for the default `since` (tests freeze it) */
  now?: number
}

/** trimmed, de-duplicated keywords of 2–60 chars, at most 10 (the SearchRequest rule) */
export function cleanKeywords(keywords: readonly string[], max = 10): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const k of keywords) {
    const t = k.replace(/\s+/g, ' ').replace(/"/g, '').trim()
    if (t.length < 2 || t.length > 60) continue
    const n = normalize(t)
    if (!n || seen.has(n)) continue
    seen.add(n)
    out.push(t)
    if (out.length >= max) break
  }
  return out
}

export function buildQuery(input: BuildQueryInput): SearchQuery {
  const keywords = cleanKeywords(input.keywords)
  const placeTerms = placeTermsFor(input.region, keywords)
  const max = input.maxQueryLength ?? DEFAULT_QUERY_LIMIT
  const now = input.now ?? Date.now()
  const q: SearchQuery = {
    region: input.region,
    keywords,
    placeTerms,
    terms: keywords.map((k) => termFor(k, placeTerms, max)),
    since: input.since ?? new Date(now - 24 * 3600_000).toISOString(),
    limit: Math.max(1, Math.min(100, input.limit ?? 50)),
    langs: input.langs ?? ALL_LANGS,
  }
  if (input.until) q.until = input.until
  return q
}

/** the query with its terms rebuilt for one adapter's length limit (adapters without a limit get it unchanged) */
export function queryFor(q: SearchQuery, adapter: AdapterId): SearchQuery {
  const max = QUERY_LIMITS[adapter]
  if (!max) return q
  return { ...q, terms: q.keywords.map((k) => termFor(k, q.placeTerms, max)) }
}

/**
 * default keywords of a scheduled poll (≈ 12–16): the issues of the Radar Isu scenario (flood, embankment, roads,
 * social aid, food prices, rumours, waste, health, schools, public services) plus the region's name, main river and dam
 */
export function watchList(region: RegionId): string[] {
  const r = REGIONS[region]
  const base = ['banjir', 'tanggul', 'jalan rusak', 'bansos', 'harga beras', 'harga cabai', 'hoaks', 'sampah', 'puskesmas', 'sekolah', 'layanan KTP', 'UMKM']
  const extra = [r.shortName, r.scenario.floodRiver ?? r.rivers[0], r.scenario.dam].filter((s): s is string => !!s)
  return cleanKeywords([...base, ...extra], 20)
}

/* ------------------------------------------------------------------ matching in collected text */

const reCache = new Map<string, RegExp>()
const reFor = (phrase: string): RegExp => {
  let re = reCache.get(phrase)
  if (!re) {
    re = phraseRe(phrase)
    reCache.set(phrase, re)
  }
  return re
}

/** the first keyword (in query order) that the text contains as a whole phrase; null when none */
export function matchKeyword(text: string, keywords: readonly string[]): string | null {
  const t = matchable(text)
  for (const k of keywords) if (normalize(k) && reFor(k).test(t)) return k
  return null
}

/** the text names the region (its short name) or one of its place terms */
export function mentionsRegion(text: string, region: RegionId): boolean {
  const r = REGIONS[region]
  const t = matchable(text)
  if (reFor(r.shortName).test(t)) return true
  return [...r.kecamatan.map((k) => k.name), ...r.rivers, ...r.landmarks].some((p) => reFor(p).test(t))
}

/**
 * kecamatan names that are also common words: they count only after "kecamatan", "kec." or "di"
 * ("harga kapas" is cotton, "di Kapas" / "Kecamatan Kapas" is the place)
 */
const AMBIGUOUS = new Set(['kapas', 'sekar', 'malo', 'gayam', 'kasiman', 'regol', 'pauh', 'gondang'])

/**
 * the kecamatan (pack id) a text names, by whole-word match; null when none. Never guessed: the region's own name
 * (Bojonegoro's kecamatan "Bojonegoro") does not count, and common-word names need a "kecamatan / kec. / di" cue.
 * With several names the earliest in the text wins.
 */
export function kecamatanOf(region: RegionId, text: string): string | null {
  const r = REGIONS[region]
  const t = matchable(text)
  if (!t) return null
  const own = normalize(r.shortName)
  let best: { id: string; at: number } | null = null
  for (const k of r.kecamatan) {
    const n = normalize(k.name)
    if (n === own) continue
    const m = reFor(k.name).exec(t)
    if (!m) continue
    let at = m.index
    if (AMBIGUOUS.has(n)) {
      const cue = phraseRe(k.name, '(?:kecamatan|kec|di)\\s+').exec(t)
      if (!cue) continue
      at = cue.index
    }
    if (!best || at < best.at) best = { id: k.id, at }
  }
  return best?.id ?? null
}

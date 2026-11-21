/**
 * collect/adapters/gdelt.ts — GDELT DOC 2.0 ArtList (keyless; a backup source, tahap12-sumber.md §2.1).
 *
 * GDELT asks for "one request every 5 seconds" and from the work machine often answers 429 or an empty `{}`. So:
 * one GDELT call at a time for the whole collector, ≥ 6 s between calls, backoff after 429 of 60 s doubling up to
 * 15 min (a call inside the backoff throws 'rate-limited' without touching the network), polled every 15 min.
 * One call per search: the keywords are OR-ed and scoped by the region's place names. ArtList carries no
 * description, so the snippet stays ''. GDELT asks for citation: the source row names GDELT and links each article.
 */
import type { NormalizedPost, PostAdapter, PostLang, SearchQuery } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readText, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { LIVE_CATALOG } from './feeds.js'
import { inWindow, makePost, matchKeyword, newestFirst } from './post.js'
import { TIER_REACH, cleanTitle, hostIn, hostOf, parseDate } from './util.js'

export const GDELT_SPEC: AdapterSpec = {
  id: 'gdelt',
  platform: 'news',
  label: { id: 'GDELT (berita global)', en: 'GDELT (global news)' },
  requires: { env: [] },
  availabilityWhenReady: 'live-tanpa-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.gdelt,
  minIntervalMs: 6000,
  typicalMs: TYPICAL.gdelt,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 30_000,
  alternative: { id: 'RSS penerbit', en: 'Publisher RSS' },
}

export const GDELT_ENDPOINT = 'https://api.gdeltproject.org/api/v2/doc/doc'
const BACKOFF_FIRST = 60_000
const BACKOFF_MAX = 15 * 60_000

interface ArtListArticle {
  url?: string
  url_mobile?: string
  title?: string
  seendate?: string
  socialimage?: string
  domain?: string
  language?: string
  sourcecountry?: string
}

const LANG: Record<string, PostLang> = { indonesian: 'id', english: 'en', javanese: 'jv', sundanese: 'su' }
const quote = (s: string) => (/\s/.test(s) ? `"${s.replace(/"/g, '')}"` : s.replace(/"/g, ''))
const group = (xs: string[]) => (xs.length === 1 ? xs[0]! : `(${xs.join(' OR ')})`)

/** the GDELT query of a search: (kw OR kw …) (place OR place …) [sourcelang:ind] [sourcecountry:ID] */
export function gdeltQuery(q: SearchQuery, env: Env): string {
  // GDELT rejects keywords shorter than 3 characters
  const uniq = (xs: string[]) => xs.filter((x, i) => xs.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i)
  const kws = uniq(q.keywords.map((k) => k.trim()).filter((k) => k.length >= 3)).slice(0, 8).map(quote)
  const places = uniq([...q.placeTerms, q.region].map((p) => p.trim()).filter((p) => p.length >= 3)).slice(0, 5).map(quote)
  const parts = [kws.length ? group(kws) : '', places.length ? group(places) : ''].filter(Boolean)
  const langs = q.langs ?? ['id', 'jv', 'su', 'min', 'en']
  if (!langs.includes('en')) parts.push('sourcelang:ind')
  // optional: not yet proven to return results from the work machine (tahap12-sumber.md §2.1)
  if ((env.GDELT_COUNTRY_FILTER ?? '') === '1') parts.push('sourcecountry:ID')
  return parts.join(' ')
}

/** GDELT timespan from the query window: ≥ 15 min, at most 3 months */
export function gdeltTimespan(q: SearchQuery, now: number): string {
  const since = Date.parse(q.since)
  const mins = Number.isFinite(since) ? Math.ceil((now - since) / 60_000) : 1440
  const m = Math.min(Math.max(mins, 15), 90 * 1440)
  return m < 120 ? `${m}min` : m < 72 * 60 ? `${Math.ceil(m / 60)}h` : `${Math.ceil(m / 1440)}d`
}

export function gdeltUrl(q: SearchQuery, env: Env, now: number): string {
  const p = new URLSearchParams({
    query: gdeltQuery(q, env),
    mode: 'artlist',
    format: 'json',
    maxrecords: String(Math.min(250, Math.max(1, q.limit))),
    timespan: gdeltTimespan(q, now),
    sort: 'datedesc',
  })
  return `${GDELT_ENDPOINT}?${p.toString()}`
}

export function createGdeltAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(GDELT_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(GDELT_SPEC, opts)
  const catalog = opts.catalog ?? LIVE_CATALOG
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  let queue: Promise<unknown> = Promise.resolve()
  let lastCallAt = -Infinity
  let backoffMs = 0
  let backoffUntil = 0

  async function call(q: SearchQuery, ctx: Parameters<PostAdapter['search']>[1]): Promise<NormalizedPost[]> {
    const now0 = ctx.now()
    if (now0 < backoffUntil) throw new AdapterError('rate-limited', 'GDELT backoff', { retryAfterMs: backoffUntil - now0 })
    const wait = lastCallAt + GDELT_SPEC.minIntervalMs - now0
    if (wait > 0) await sleep(wait)
    lastCallAt = ctx.now()
    let text: string
    try {
      const res = await request(ctx, gdeltUrl(q, env, ctx.now()), { timeoutMs, headers: { accept: 'application/json' } })
      text = await readText(res)
    } catch (e) {
      if (e instanceof AdapterError && e.code === 'rate-limited') {
        backoffMs = backoffMs ? Math.min(backoffMs * 2, BACKOFF_MAX) : BACKOFF_FIRST
        backoffUntil = ctx.now() + backoffMs
        throw new AdapterError('rate-limited', 'GDELT rate limit (HTTP 429)', { status: 429, retryAfterMs: backoffMs })
      }
      throw e
    }
    backoffMs = 0
    backoffUntil = 0
    const body = text.trim()
    // GDELT answers query errors as 200 text ("Your search contained a keyword that was too short")
    if (!body.startsWith('{')) {
      if (/limit requests|one every 5 seconds/i.test(body)) {
        backoffMs = BACKOFF_FIRST
        backoffUntil = ctx.now() + backoffMs
        throw new AdapterError('rate-limited', 'GDELT rate limit', { retryAfterMs: backoffMs })
      }
      throw new AdapterError('parse', `GDELT: ${body.slice(0, 100).replace(/\s+/g, ' ')}`)
    }
    let json: { articles?: ArtListArticle[] }
    try {
      json = JSON.parse(body) as { articles?: ArtListArticle[] }
    } catch {
      throw new AdapterError('parse', 'GDELT: invalid JSON')
    }
    const now = ctx.now()
    const langs = q.langs ?? ['id', 'jv', 'su', 'min', 'en']
    const out: NormalizedPost[] = []
    for (const a of json.articles ?? []) {
      if (!a.url || !/^https?:\/\//.test(a.url) || !a.title) continue
      const lang = LANG[(a.language ?? '').toLowerCase()]
      if (!lang || !langs.includes(lang)) continue
      const ms = parseDate(a.seendate ?? null)
      if (!inWindow(ms, q, now)) continue
      const host = (a.domain ?? hostOf(a.url)).toLowerCase().replace(/^www\./, '')
      const feed = catalog.feeds.find((f) => hostIn(host, f.domains))
      const title = cleanTitle(a.title)
      out.push(
        makePost(ctx, {
          adapterId: 'gdelt',
          platform: 'news',
          url: a.url.replace(/^http:\/\//, 'https://'),
          publisher: feed?.publisher ?? host,
          publisherKind: 'media',
          title,
          snippet: '',
          lang,
          publishedMs: ms,
          reach: TIER_REACH[feed?.tier ?? 'local'],
          reachEstimated: true,
          matchedKeyword: matchKeyword(title ?? '', q) ?? q.keywords[0] ?? '',
          region: q.region,
          aiOptOut: hostIn(host, catalog.aiOptOutDomains),
        }),
      )
    }
    return newestFirst(out, q.limit)
  }

  return {
    ...baseFields(GDELT_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, () => {
        // single flight: one GDELT call at a time
        const run = queue.then(() => call(q, ctx))
        queue = run.catch(() => undefined)
        return run
      }),
  }
}

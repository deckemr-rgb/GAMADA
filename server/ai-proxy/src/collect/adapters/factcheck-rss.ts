/**
 * collect/adapters/factcheck-rss.ts — the real fact-check feeds turnbackhoax.id (Mafindo) and cekfakta.com.
 *
 * Used ONLY as matching data: headline, link and the organisation's own label ('[SALAH]', 'Keliru, …'). The
 * article is never stored or shown again; the UI links out. The feeds have no search and no dates, so `lookup`
 * returns the latest items of both feeds (lane C's factmatch picks the relevant ones).
 */
import type { AdapterContext, FactCheckAdapter, NormalizedFactCheck, SearchQuery } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readText, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { LIVE_CATALOG } from './feeds.js'
import type { FactFeedDef } from './feeds.js'
import { splitLabel, verdictOf } from './verdict.js'
import { TITLE_MAX, clip, factCheckId, guessLang, isoWib, parseDate, stripHtml } from './util.js'
import { parseFeed } from './xml.js'

export const FACTCHECK_RSS_SPEC: AdapterSpec = {
  id: 'factcheck-rss',
  platform: 'cek-fakta',
  label: { id: 'Cek fakta (TurnBackHoax, CekFakta)', en: 'Fact checks (TurnBackHoax, CekFakta)' },
  requires: { env: [] },
  availabilityWhenReady: 'live-tanpa-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.factcheck,
  minIntervalMs: 0,
  typicalMs: TYPICAL.factcheckRss,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 15_000,
  alternative: { id: 'Google Fact Check Tools', en: 'Google Fact Check Tools' },
}

/** read one fact-check feed (exported for the network check and the tests) */
export async function readFactFeed(ctx: AdapterContext, feed: FactFeedDef, timeoutMs: number): Promise<NormalizedFactCheck[]> {
  const res = await request(ctx, feed.url, { timeoutMs, headers: { accept: 'application/rss+xml, application/xml;q=0.9' } })
  let parsed
  try {
    parsed = parseFeed(await readText(res))
  } catch (e) {
    if (e instanceof AdapterError) throw e
    throw new AdapterError('parse', `${feed.id}: not a feed`)
  }
  const now = ctx.now()
  const out: NormalizedFactCheck[] = []
  for (const it of parsed.items) {
    if (!it.link || !/^https?:\/\//.test(it.link)) continue
    const title = clip(stripHtml(it.title), TITLE_MAX)
    if (!title) continue
    const { label, claim } = splitLabel(title)
    const url = it.link.replace(/^http:\/\//, 'https://')
    const ms = parseDate(it.published)
    out.push({
      id: factCheckId(url),
      adapterId: 'factcheck-rss',
      publisher: feed.publisher,
      url,
      title,
      claimText: claim && claim !== title ? claim : null,
      verdict: verdictOf(label),
      ratingText: label,
      lang: guessLang(title, parsed.language ?? 'id'),
      publishedAt: ms === null ? null : isoWib(Math.min(ms, now)),
      collectedAt: isoWib(now),
    })
  }
  return out
}

export function createFactCheckRssAdapter(env: Env, opts: AdapterOptions = {}): FactCheckAdapter {
  const catalog = opts.catalog ?? LIVE_CATALOG
  // mock mode names its synthetic feeds in the source row, never the real organisations
  const spec: AdapterSpec = catalog.factLabel ? { ...FACTCHECK_RSS_SPEC, label: catalog.factLabel } : FACTCHECK_RSS_SPEC
  const tracker = new Tracker(spec, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(spec, opts)
  return {
    ...baseFields(spec),
    kind: 'factcheck',
    status: () => tracker.status(),
    lookup: (q: SearchQuery, ctx) =>
      tracker.run(ctx, async () => {
        const settled = await Promise.allSettled(catalog.factFeeds.map((f) => readFactFeed(ctx, f, timeoutMs)))
        const ok = settled.filter((s): s is PromiseFulfilledResult<NormalizedFactCheck[]> => s.status === 'fulfilled')
        if (!ok.length) {
          const first = settled[0]
          throw first && first.status === 'rejected' && first.reason instanceof AdapterError ? first.reason : new AdapterError('network', 'fact-check feeds failed')
        }
        if (ok.length < settled.length) ctx.log('radar factcheck-rss: a feed failed', { failed: settled.length - ok.length })
        // the same check is often syndicated to both feeds: keep the first url only
        const seen = new Set<string>()
        return ok
          .flatMap((s) => s.value)
          .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
          .slice(0, Math.max(1, q.limit))
      }),
  }
}

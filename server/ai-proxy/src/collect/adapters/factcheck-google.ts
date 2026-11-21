/**
 * collect/adapters/factcheck-google.ts — Google Fact Check Tools `claims:search` (key-gated: FACTCHECK_API_KEY).
 * ClaimReview records of many fact-check organisations; the verdict is the organisation's `textualRating`.
 * The key travels in the `X-Goog-Api-Key` header, never in the URL.
 */
import type { FactCheckAdapter, NormalizedFactCheck } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { verdictOf } from './verdict.js'
import { TITLE_MAX, clip, factCheckId, guessLang, isoWib, parseDate, stripHtml } from './util.js'

export const FACTCHECK_GOOGLE_SPEC: AdapterSpec = {
  id: 'factcheck-google',
  platform: 'cek-fakta',
  label: { id: 'Google Fact Check Tools', en: 'Google Fact Check Tools' },
  requires: { env: ['FACTCHECK_API_KEY'] },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.factcheck,
  minIntervalMs: 0,
  typicalMs: TYPICAL.factcheckGoogle,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 10_000,
  alternative: { id: 'RSS cek fakta (TurnBackHoax, CekFakta)', en: 'Fact-check RSS (TurnBackHoax, CekFakta)' },
}

export const FACTCHECK_ENDPOINT = 'https://factchecktools.googleapis.com/v1alpha1/claims:search'
/** keywords per lookup (one call each; the API is free but per-project quota applies) */
const MAX_KEYWORDS = 5

interface ClaimReview {
  publisher?: { name?: string; site?: string }
  url?: string
  title?: string
  reviewDate?: string
  textualRating?: string
  languageCode?: string
}
interface ClaimsResponse {
  claims?: { text?: string; claimant?: string; claimDate?: string; claimReview?: ClaimReview[] }[]
  nextPageToken?: string
}

const classifyGoogle = (res: Response, body: string): AdapterError | undefined => {
  if (res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(body)) return new AdapterError('blocked', 'API key rejected', { status: 400 })
  if ((res.status === 403 || res.status === 429) && /quota|rateLimitExceeded|RESOURCE_EXHAUSTED/i.test(body)) return new AdapterError('quota', 'quota exhausted', { status: res.status })
  return undefined
}

export function createFactCheckGoogleAdapter(env: Env, opts: AdapterOptions = {}): FactCheckAdapter {
  const tracker = new Tracker(FACTCHECK_GOOGLE_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(FACTCHECK_GOOGLE_SPEC, opts)
  return {
    ...baseFields(FACTCHECK_GOOGLE_SPEC),
    kind: 'factcheck',
    status: () => tracker.status(),
    lookup: (q, ctx) =>
      tracker.run(ctx, async () => {
        const key = (env.FACTCHECK_API_KEY ?? '').trim()
        const since = Date.parse(q.since)
        const maxAgeDays = Number.isFinite(since) ? Math.min(365, Math.max(1, Math.ceil((ctx.now() - since) / 86_400_000) + 30)) : 60
        const now = ctx.now()
        const out = new Map<string, NormalizedFactCheck>()
        for (const kw of q.keywords.slice(0, MAX_KEYWORDS)) {
          const p = new URLSearchParams({ query: kw, languageCode: 'id', maxAgeDays: String(maxAgeDays), pageSize: String(Math.min(50, Math.max(5, q.limit))) })
          const res = await request(ctx, `${FACTCHECK_ENDPOINT}?${p.toString()}`, { timeoutMs, headers: { 'x-goog-api-key': key, accept: 'application/json' }, classify: classifyGoogle })
          const json = await readJson<ClaimsResponse>(res)
          for (const c of json.claims ?? []) {
            for (const r of c.claimReview ?? []) {
              if (!r.url || !/^https?:\/\//.test(r.url)) continue
              const url = r.url.replace(/^http:\/\//, 'https://')
              const id = factCheckId(url)
              if (out.has(id)) continue
              const rating = stripHtml(r.textualRating ?? '')
              const ms = parseDate(r.reviewDate ?? null)
              const title = clip(stripHtml(r.title ?? c.text ?? ''), TITLE_MAX)
              if (!title) continue
              out.set(id, {
                id,
                adapterId: 'factcheck-google',
                publisher: stripHtml(r.publisher?.name ?? r.publisher?.site ?? 'Fact checker'),
                url,
                title,
                claimText: c.text ? clip(stripHtml(c.text), TITLE_MAX) : null,
                verdict: verdictOf(rating),
                ratingText: rating,
                lang: guessLang(title, r.languageCode ?? 'id'),
                publishedAt: ms === null ? null : isoWib(Math.min(ms, now)),
                collectedAt: isoWib(now),
              })
            }
          }
        }
        return [...out.values()].slice(0, Math.max(1, q.limit))
      }),
  }
}

/**
 * collect/dedupe.ts — what happens to one adapter post (contract §4.3 "Dedupe"):
 *
 *   1. sanitize (canon.ts §7.3 pass); a citizen post without a pseudonym / handle-free url is dropped
 *   2. skip when its canonical url was erased (UU PDP request: never collect it again)
 *   3. same canonical url already stored → update engagement and reach only
 *   4. near-duplicate (simhash Hamming ≤ 3, shared band, same region, collected within 72 h):
 *        same publisher → drop; another publisher → store with `dup_of` (kept as spread)
 *   5. otherwise insert
 */
import type { NormalizedFactCheck, NormalizedPost } from './types.js'
import { canonicalUrl, factCheckIdOf, isoWib, parseIso, plainText, sanitizePost, urlHashOf } from './canon.js'
import type { DropReason, PreparedPost } from './canon.js'
import { MIN_TOKENS, NEAR_DUP_MAX_HAMMING, fromHex, hamming, simhashParts } from './simhash.js'
import type { RadarStore } from './store.js'

export const NEAR_DUP_WINDOW_MS = 72 * 3600 * 1000
export const TRANSIENT_TTL_MS = 3600 * 1000

export type IngestOutcome =
  | { status: 'inserted'; id: string; post: PreparedPost; dupOf: string | null }
  | { status: 'updated'; id: string }
  | { status: 'near-duplicate'; id: string; of: string }
  | { status: 'erased' }
  | { status: 'dropped'; reason: DropReason }

/** pick the near-duplicate decision from candidate rows (pure; exported for the selftest) */
export function nearDuplicateOf(
  value: bigint,
  publisher: string,
  candidates: readonly { id: string; simhash: string; publisher: string; dup_of: string | null }[],
): { same: string | null; other: string | null } {
  let same: string | null = null
  let other: string | null = null
  let best = NEAR_DUP_MAX_HAMMING + 1
  for (const c of candidates) {
    const d = hamming(value, fromHex(c.simhash))
    if (d > NEAR_DUP_MAX_HAMMING) continue
    if (c.publisher === publisher) same ??= c.id
    else if (d < best) {
      best = d
      // point at the original, not at another duplicate
      other = c.dup_of ?? c.id
    }
  }
  return { same, other }
}

export function ingestPost(
  store: RadarStore,
  raw: NormalizedPost,
  opts: { now: number; storage: 'persist' | 'transient'; authorHash?: string | null },
): IngestOutcome {
  const p = sanitizePost(raw, opts.now, opts.storage)
  if (typeof p === 'string') return { status: 'dropped', reason: p }
  if (store.isErased(urlHashOf(p.canonicalUrl))) return { status: 'erased' }

  const existing = store.postByCanonical(p.canonicalUrl)
  if (existing) {
    store.updateEngagement(existing.id, p.engagement, p.reach)
    return { status: 'updated', id: existing.id }
  }

  const sim = simhashParts(`${p.title ?? ''} ${p.snippet}`)
  let dupOf: string | null = null
  if (sim.tokens >= MIN_TOKENS) {
    const cands = store.nearCandidates(p.region, sim.bands, opts.now - NEAR_DUP_WINDOW_MS)
    const d = nearDuplicateOf(sim.value, p.publisher, cands)
    if (d.same) return { status: 'near-duplicate', id: p.id, of: d.same }
    dupOf = d.other
  }
  store.insertPost({
    post: p,
    simhash: sim.hex,
    bands: sim.bands,
    dupOf,
    authorHash: opts.authorHash ?? null,
    expiresAt: p.transient ? opts.now + TRANSIENT_TTL_MS : null,
  })
  return { status: 'inserted', id: p.id, post: p, dupOf }
}

/** a fact check as stored: canonical url, recomputed id, plain capped text; null when the url is unusable */
export function prepareFactCheck(f: NormalizedFactCheck, now: number): (NormalizedFactCheck & { publishedMs: number | null; collectedMs: number }) | null {
  const url = canonicalUrl(f.url)
  if (!url) return null
  const published = parseIso(f.publishedAt)
  const publishedMs = published === null ? null : Math.min(published, now)
  return {
    ...f,
    id: factCheckIdOf(url),
    url,
    publisher: plainText(f.publisher).slice(0, 120),
    title: plainText(f.title).slice(0, 300),
    claimText: f.claimText ? plainText(f.claimText).slice(0, 400) : null,
    ratingText: plainText(f.ratingText).slice(0, 60),
    publishedAt: publishedMs === null ? null : isoWib(publishedMs),
    collectedAt: isoWib(now),
    publishedMs,
    collectedMs: now,
  }
}

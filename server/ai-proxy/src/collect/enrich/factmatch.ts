/**
 * enrich/factmatch.ts — match a post's claim against published fact checks (lane C, Tahap 12; contract §4.7).
 *
 * Candidates: fact checks of the last 30 days (publishedAt, else collectedAt; turnbackhoax and cekfakta items carry
 * no date). Similarity: token Jaccard of the claim against the fact check's title and its checked claim, label words
 * ("[SALAH]", "HOAKS", …) ignored. A match needs ≥ MATCH_THRESHOLD. On the real path the model may confirm a subset
 * (enrich/index.ts); it can never add a fact check that is not a candidate here.
 * The verdict is the fact-check organisation's own; the AI never sets one.
 */
import type { FactCheckMatch, NormalizedFactCheck } from '../types.js'
import { contentTokens, jaccard, round2 } from './text.js'

export const MATCH_THRESHOLD = 0.35
export const FACTCHECK_WINDOW_MS = 30 * 24 * 3600_000
export const MAX_MATCHES = 5

const timeOf = (f: NormalizedFactCheck): number => Date.parse(f.publishedAt ?? f.collectedAt)

/** fact checks inside the 30-day window */
export function recentFactChecks(all: readonly NormalizedFactCheck[], now: number): NormalizedFactCheck[] {
  return all.filter((f) => {
    const t = timeOf(f)
    return Number.isFinite(t) && t >= now - FACTCHECK_WINDOW_MS && t <= now + 3600_000
  })
}

export function similarity(claim: string, f: Pick<NormalizedFactCheck, 'title' | 'claimText'>): number {
  const c = contentTokens(claim)
  if (c.length === 0) return 0
  const a = jaccard(c, contentTokens(f.title))
  const b = f.claimText ? jaccard(c, contentTokens(f.claimText)) : 0
  return round2(Math.max(a, b))
}

/** fact checks matching the claim, best first (≤ MAX_MATCHES); [] when the claim is empty */
export function matchFactChecks(claim: string | null | undefined, all: readonly NormalizedFactCheck[], now: number): FactCheckMatch[] {
  if (!claim || !claim.trim()) return []
  const out: FactCheckMatch[] = []
  for (const f of recentFactChecks(all, now)) {
    const s = similarity(claim, f)
    if (s >= MATCH_THRESHOLD) out.push({ factCheckId: f.id, url: f.url, publisher: f.publisher, verdict: f.verdict, similarity: s })
  }
  return out.sort((x, y) => y.similarity - x.similarity || (x.factCheckId < y.factCheckId ? -1 : 1)).slice(0, MAX_MATCHES)
}

/** a matched fact check that says the claim is false or misleading */
export const debunks = (m: Pick<FactCheckMatch, 'verdict'>): boolean => m.verdict === 'salah' || m.verdict === 'menyesatkan'

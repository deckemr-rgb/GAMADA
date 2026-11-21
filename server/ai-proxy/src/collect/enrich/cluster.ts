/**
 * enrich/cluster.ts — which Story a post belongs to (lane C, Tahap 12; contract §4.7).
 *
 * storyKey = region + slug of the normalised claim (its first content tokens). A post joins an existing story of the SAME
 * region when, within the time window (24 h around the story's newest post), either
 *   - its claim tokens have Jaccard ≥ MERGE_JACCARD with a member's claim tokens, or
 *   - its title + snippet simhash is within MERGE_HAMMING bits of a member's (near-identical wording).
 * Otherwise it starts a new story. Story id: 'ST-live-' + base36 FNV-1a(storyKey) (matches isStoryId).
 *
 * The index is in memory; the collector seeds it from its `stories` table at boot (seedFromStories) and keeps it
 * across batches. Pure apart from the index object.
 */
import type { RegionId, StoryWire } from '../types.js'
import { contentTokens, fnv1a32, hamming64, jaccard, simhash64 } from './text.js'

export const MERGE_JACCARD = 0.5
export const MERGE_HAMMING = 3
export const MERGE_WINDOW_MS = 24 * 3600_000
/** member signatures kept per story (newest first) */
const MAX_MEMBERS = 12
const SLUG_TOKENS = 6

export interface ClusterEntry {
  storyId: string
  storyKey: string
  region: RegionId
  firstSeen: number
  lastSeen: number
  /** claim tokens of the newest members */
  tokens: Set<string>[]
  simhashes: bigint[]
}

export interface ClusterIndex {
  entries: ClusterEntry[]
}

export const createClusterIndex = (): ClusterIndex => ({ entries: [] })

/**
 * '<region>-<slug of the normalised claim>', ≤ 80 chars of [a-z0-9-] (the region keeps the same claim in two regions
 * apart); a hash fallback when the claim has no content tokens
 */
export function storyKeyOf(claim: string, region: RegionId): string {
  const toks = contentTokens(claim)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, SLUG_TOKENS)
  const slug = toks.join('-') || `umum-${fnv1a32(claim).toString(36)}`
  return `${region}-${slug}`.slice(0, 80).replace(/-+$/, '')
}

export const storyIdOf = (storyKey: string): string => `ST-live-${fnv1a32(storyKey).toString(36)}`

export interface ClusterInput {
  region: RegionId
  /** the claim (or the title when there is none) */
  claim: string
  /** title + snippet as collected */
  text: string
  /** epoch ms of publication */
  at: number
}

export interface ClusterResult {
  storyKey: string
  storyId: string
  /** joined an existing story */
  merged: boolean
}

/** assign a post to a story and record it in the index */
export function assignStory(index: ClusterIndex, p: ClusterInput): ClusterResult {
  const toks = new Set(contentTokens(p.claim))
  const sh = simhash64(p.text || p.claim)
  let best: { e: ClusterEntry; score: number } | null = null
  for (const e of index.entries) {
    if (e.region !== p.region) continue
    if (p.at < e.firstSeen - MERGE_WINDOW_MS || p.at > e.lastSeen + MERGE_WINDOW_MS) continue
    let score = 0
    for (const t of e.tokens) score = Math.max(score, jaccard(toks, t))
    const near = sh !== 0n && e.simhashes.some((h) => hamming64(h, sh) <= MERGE_HAMMING)
    if (near) score = Math.max(score, 1)
    if (score >= MERGE_JACCARD && (!best || score > best.score)) best = { e, score }
  }
  if (best) {
    const e = best.e
    e.firstSeen = Math.min(e.firstSeen, p.at)
    e.lastSeen = Math.max(e.lastSeen, p.at)
    if (toks.size) e.tokens.unshift(toks)
    e.simhashes.unshift(sh)
    e.tokens.length = Math.min(e.tokens.length, MAX_MEMBERS)
    e.simhashes.length = Math.min(e.simhashes.length, MAX_MEMBERS)
    return { storyKey: e.storyKey, storyId: e.storyId, merged: true }
  }
  let storyKey = storyKeyOf(p.claim, p.region)
  // a different story whose slug collides (same first tokens, other region or outside the window) gets a suffix
  const taken = new Set(index.entries.map((e) => e.storyKey))
  if (taken.has(storyKey)) storyKey = `${storyKey.slice(0, 70)}-${(p.at / 3600_000).toFixed(0)}`
  const entry: ClusterEntry = {
    storyId: storyIdOf(storyKey),
    storyKey,
    region: p.region,
    firstSeen: p.at,
    lastSeen: p.at,
    tokens: toks.size ? [toks] : [],
    simhashes: [sh],
  }
  index.entries.push(entry)
  return { storyKey, storyId: entry.storyId, merged: false }
}

/** forget stories whose newest post is older than `before` (the collector calls it with its retention cut-off) */
export function pruneIndex(index: ClusterIndex, before: number): void {
  index.entries = index.entries.filter((e) => e.lastSeen >= before)
}

/**
 * seed the index from stored stories (boot). The stored StoryWire has no storyKey, so it is recomputed from the
 * story claim; the id is kept as stored so existing stories keep their id.
 */
export function seedFromStories(index: ClusterIndex, stories: readonly Pick<StoryWire, 'id' | 'region' | 'claim' | 'firstSeenAt' | 'lastSeenAt'>[]): void {
  for (const s of stories) {
    if (index.entries.some((e) => e.storyId === s.id)) continue
    const toks = new Set(contentTokens(s.claim.id))
    index.entries.push({
      storyId: s.id,
      storyKey: storyKeyOf(s.claim.id, s.region),
      region: s.region,
      firstSeen: Date.parse(s.firstSeenAt),
      lastSeen: Date.parse(s.lastSeenAt),
      tokens: toks.size ? [toks] : [],
      simhashes: [simhash64(s.claim.id)],
    })
  }
}

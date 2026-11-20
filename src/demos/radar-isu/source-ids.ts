/**
 * demos/radar-isu/source-ids.ts — the LIGHT part of the source layer (owner: lane A): Story ids, `?focus=` → Story,
 * and the platform of a simulated post. First-load code (Live, Stream) imports these from HERE, so the full source
 * layer (sources.ts: enrichment, engagement, fact checks, health; stories.ts) stays in the chunks that open a panel.
 * sources.ts re-exports everything below, so the contract signatures and existing imports are unchanged.
 * Pure and deterministic (world seed + mention id), no Math.random, no wall clock.
 */
import { hashString } from '../../demo-kit/world/prng'
import type { HoaxAlert, Mention, Platform, Table, WorldState } from '../../demo-kit/world/types'

/** 0..1 from the world seed + a key (stable across machines) */
export const unit = (seed: number, key: string): number => hashString(`${seed}|${key}`) / 4294967296

/** weighted pick, deterministic per seed + key */
export function pickW<T>(seed: number, key: string, pairs: readonly (readonly [T, number])[]): T {
  let total = 0
  for (const [, w] of pairs) total += w
  let x = unit(seed, key) * total
  for (const [v, w] of pairs) {
    x -= w
    if (x < 0) return v
  }
  return pairs[pairs.length - 1]![0]
}

/* ------------------------------------------------------------------ story ids */

/** Story id of a mention: 'ST-<rumor>' for a narrative (its recovery posts included via hoaxId), else 'ST-<topic>' */
export function storyIdOf(m: Mention, hoaxAlerts?: Table<HoaxAlert>): string {
  const rumor = m.rumor ?? (m.hoaxId ? hoaxAlerts?.byId[m.hoaxId]?.rumor : undefined)
  return `ST-${rumor ?? m.topic}`
}
export const isStoryId = (id: string): boolean => /^ST-[a-z0-9-]+$/.test(id)

/**
 * The Story id an arrival points at (`?focus=`): a Story id as is, a hoax alert → its narrative, a mention → its
 * story. Null for anything else (a gauge id, a stale id).
 */
export function storyIdForFocus(s: Pick<WorldState, 'mentions' | 'hoaxAlerts'>, id: string | null | undefined): string | null {
  if (!id) return null
  if (isStoryId(id)) return id
  const h = s.hoaxAlerts.byId[id]
  if (h) return `ST-${h.rumor ?? h.topic}`
  const m = s.mentions.byId[id]
  return m ? storyIdOf(m, s.hoaxAlerts) : null
}

/* ------------------------------------------------------------------ platform */

type SocialPlatform = 'tiktok' | 'instagram' | 'facebook' | 'x' | 'youtube' | 'threads'
/** social / video platform weights per topic (the rest of the topics use DEFAULT_SOCIAL) */
const DEFAULT_SOCIAL: readonly (readonly [SocialPlatform, number])[] = [['tiktok', 22], ['instagram', 20], ['facebook', 20], ['x', 18], ['youtube', 12], ['threads', 8]]
const SOCIAL_BY_TOPIC: Record<string, readonly (readonly [SocialPlatform, number])[]> = {
  banjir: [['tiktok', 26], ['facebook', 26], ['youtube', 16], ['instagram', 14], ['x', 12], ['threads', 6]],
  'hoaks-bendungan': [['facebook', 26], ['tiktok', 24], ['youtube', 14], ['x', 14], ['instagram', 14], ['threads', 8]],
  harga: [['instagram', 26], ['facebook', 26], ['tiktok', 20], ['x', 14], ['threads', 8], ['youtube', 6]],
  umkm: [['instagram', 32], ['tiktok', 26], ['facebook', 22], ['threads', 8], ['x', 6], ['youtube', 6]],
  layanan: [['x', 28], ['facebook', 22], ['instagram', 18], ['threads', 14], ['tiktok', 12], ['youtube', 6]],
  jalan: [['facebook', 26], ['tiktok', 22], ['x', 20], ['instagram', 16], ['youtube', 10], ['threads', 6]],
}

/** platform of a simulated mention, consistent with its kind (kindOfPlatform(platform) === m.kind) */
export function platformOf(m: Mention, seed: number): Platform {
  if (m.platform) return m.platform
  if (m.kind === 'forum') return 'forum'
  if (m.kind === 'berita') return pickW(seed, `${m.id}|pf`, [['news', 78], ['web', 22]] as const)
  return pickW(seed, `${m.id}|pf`, SOCIAL_BY_TOPIC[m.topic] ?? DEFAULT_SOCIAL)
}


// publisher kind: publisher.ts (tiny, on the first load with the Stream); re-exported for the source layer
export { COMMUNITY_ACCOUNTS, publisherKindOf } from './publisher'

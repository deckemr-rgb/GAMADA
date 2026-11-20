/**
 * demos/pantau-merek/sources.ts — the shop's social-media mentions as source rows for the shared source UI
 * (demo-kit/sources, Tahap 11). Pure and deterministic (world seed + mention id); nothing is stored in the world.
 *
 * Only the three social channels (Instagram, X, TikTok) are channel TYPES with a platform glyph: marketplace and
 * map-review mentions keep their own generic labels and stay in the review list. Accounts are fictional; an ordinary
 * customer's handle is shown masked in the source table (spec §7.3); links use the reserved `.example` TLD and open in
 * the in-demo preview only.
 */
import { hashString } from '../../demo-kit/world/prng'
import { isoDay } from '../../demo-kit/world/util'
import type { BrandMention, Platform, PlatformSlice, ThumbSpec } from '../../demo-kit/world/types'
import { PLATFORMS, pseudonymOf, simPostUrl } from '../../demo-kit/sources/platforms'
import type { SourceRow } from '../../demo-kit/sources/rows'

import { socialPlatformOf } from './social'
export { SOCIAL_PLATFORM, socialPlatformOf } from './social'

const unit = (seed: number, key: string) => hashString(`${seed}|${key}`) / 4294967296
const between = (seed: number, key: string, lo: number, hi: number) => Math.round(lo + unit(seed, key) * (hi - lo))

const MOTIF: Record<BrandMention['topic'], ThumbSpec['motif']> = { pengiriman: 'jalan', kualitas: 'umum', harga: 'pasar', layanan: 'kerumunan', stok: 'pasar' }

/** the source row of one social mention (null for marketplace / map-review mentions) */
export function brandRow(m: BrandMention, seed: number, day: string): SourceRow | null {
  const platform = socialPlatformOf(m)
  if (!platform) return null
  const reach = between(seed, `${m.id}|r`, 180, 4200)
  const views = Math.round(reach * (platform === 'tiktok' ? 2.4 : platform === 'instagram' ? 1.2 : 1))
  const likes = Math.round(views * (0.02 + unit(seed, `${m.id}|l`) * 0.05))
  const motif = m.cause?.startsWith('alerts:') ? 'banjir' : MOTIF[m.topic]
  const hue = between(seed, `${m.id}|h`, 0, 359)
  const ts = between(seed, `${m.id}|ts`, 0, 9999)
  const thumbnail: ThumbSpec =
    platform === 'tiktok'
      ? { kind: 'video', motif, hue, seed: ts, durationSec: between(seed, `${m.id}|d`, 12, 70) }
      : platform === 'instagram'
        ? { kind: 'photo', motif, hue, seed: ts }
        : { kind: unit(seed, `${m.id}|p`) < 0.35 ? 'photo' : 'text', motif, hue, seed: ts }
  // an English post reads English in both languages (as in the review list)
  const text = m.lang === 'en' ? { id: m.text.en, en: m.text.en } : m.text
  const publisher = `@${m.author}`
  return {
    id: m.id,
    mentionId: m.id,
    platform,
    publisher,
    publisherKind: 'warga',
    title: null,
    excerpt: text,
    at: m.at,
    // the link carries the collection pseudonym, never the customer's handle (same rule as Radar Isu, spec §7.3)
    url: simPostUrl({ platform, publisher: pseudonymOf(publisher, seed), id: m.id, day: isoDay(day, Math.floor(m.at / 1440)) }),
    reach,
    engagement: { views, likes, comments: Math.round(likes * (0.1 + unit(seed, `${m.id}|c`) * 0.25)), shares: Math.round(likes * (0.05 + unit(seed, `${m.id}|s`) * 0.2)) },
    thumbnail,
    sentiment: m.sentiment,
    firstPost: false,
    origin: 'sim',
  }
}

/** rows of the shop's social mentions (newest first as given); the earliest one is flagged "Unggahan pertama" */
export function brandRows(list: readonly BrandMention[], seed: number, day: string): SourceRow[] {
  const out = list.map((m) => brandRow(m, seed, day)).filter((r): r is SourceRow => !!r)
  let first: SourceRow | undefined
  for (const r of out) if (!first || r.at < first.at || (r.at === first.at && r.id < first.id)) first = r
  return out.map((r) => (r === first ? { ...r, firstPost: true } : r))
}

/** volume, reach and sentiment per platform of the rows (PLATFORMS order on ties) */
export function brandSlices(rows: readonly SourceRow[]): PlatformSlice[] {
  const by = new Map<Platform, PlatformSlice>()
  for (const r of rows) {
    const x = by.get(r.platform) ?? { platform: r.platform, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    x.count++
    x.reach += r.reach
    if (r.sentiment === 'negatif') x.neg++
    else if (r.sentiment === 'positif') x.pos++
    else x.neu++
    by.set(r.platform, x)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform))
}

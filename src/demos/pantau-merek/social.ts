/**
 * demos/pantau-merek/social.ts — which brand-mention channels are platform channel TYPES (Tahap 11), and how a
 * customer's handle may be SHOWN. Tiny, type-only imports: safe in the first-load stream.
 * Marketplace and map reviews are not platforms and keep their generic labels.
 */
import type { BrandMention, Platform } from '../../demo-kit/world/types'

export const SOCIAL_PLATFORM: Partial<Record<BrandMention['channel'], Platform>> = { instagram: 'instagram', x: 'x', tiktok: 'tiktok' }
export const socialPlatformOf = (m: BrandMention): Platform | null => SOCIAL_PLATFORM[m.channel] ?? null

/**
 * A customer's handle as it may be shown (spec §7.3, Tahap 13 decision: stream, reviews, clusters and reply drafts
 * alike): 'bu.sari42' → '@bu***42'. Same rule as demo-kit/sources maskHandle (kept local so the first-load stream
 * does not pull the sources module); idempotent ('@bu***42' stays '@bu***42').
 */
export function shownHandle(author: string): string {
  const body = author.startsWith('@') ? author.slice(1) : author
  if (body.length <= 3) return `@${body.slice(0, 1)}***`
  const tail = body.match(/\d{1,2}$/)?.[0] ?? ''
  return `@${body.slice(0, 2)}***${tail}`
}

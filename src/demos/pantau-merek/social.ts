/**
 * demos/pantau-merek/social.ts — which brand-mention channels are platform channel TYPES (Tahap 11). Tiny, type-only
 * imports: safe in the first-load stream. Marketplace and map reviews are not platforms and keep their generic labels.
 */
import type { BrandMention, Platform } from '../../demo-kit/world/types'

export const SOCIAL_PLATFORM: Partial<Record<BrandMention['channel'], Platform>> = { instagram: 'instagram', x: 'x', tiktok: 'tiktok' }
export const socialPlatformOf = (m: BrandMention): Platform | null => SOCIAL_PLATFORM[m.channel] ?? null

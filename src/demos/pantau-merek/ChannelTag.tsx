/**
 * demos/pantau-merek/ChannelTag.tsx — a channel label of a brand mention. Instagram, X and TikTok are channel TYPES:
 * the shared own glyph of demo-kit/sources (never a platform logo or brand colour, owner decision Tahap 11 #1) plus the
 * platform name. Marketplace and map reviews keep their generic label without a glyph. Uses the bare glyph module only
 * (paths, no strings, no CSS), so it is safe in the first-load stream and review list.
 */
import type { BrandMention } from '../../demo-kit/world'
import { BRAND_CHANNEL } from '../../demo-kit/world/usaha-pintar'
import { GlyphSvg } from '../../demo-kit/sources/glyphs'
import { SOCIAL_PLATFORM } from './social'
import type { Lang } from './strings'

export function ChannelTag({ channel, lang, className = 'dk-pm-m-ch' }: { channel: BrandMention['channel']; lang: Lang; className?: string }) {
  const platform = SOCIAL_PLATFORM[channel]
  return (
    <span className={`${className} dk-pm-chtag`} data-channel={channel} data-platform={platform}>
      {platform && <GlyphSvg platform={platform} size={13} className="dk-pm-chtag-ic" />}
      {BRAND_CHANNEL[channel][lang]}
    </span>
  )
}

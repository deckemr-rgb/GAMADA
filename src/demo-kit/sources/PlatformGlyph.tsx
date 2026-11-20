/**
 * demo-kit/sources/PlatformGlyph.tsx — an own, generic glyph per channel type plus its name. Deliberately NOT the
 * platforms' logos (owner decision Tahap 11 #1): the shapes (glyphs.tsx) describe the kind of channel, monochrome in
 * currentColor. The name is a channel TYPE, never an account.
 */
import { GlyphSvg } from './glyphs'
import { PLATFORM_LABEL } from './platforms'
import { useSourceStr } from './strings'
import type { PlatformGlyphProps } from './types'
import './sources.css'

export function PlatformGlyph({ platform, size = 16, withLabel = true, className }: PlatformGlyphProps) {
  const { t, lang } = useSourceStr()
  const name = platform === 'cek-fakta' ? t.factSource : PLATFORM_LABEL[platform][lang]
  return (
    <span className={`dk-src-glyph dk-src-glyph--${platform}${className ? ` ${className}` : ''}`} data-platform={platform}>
      <span className="dk-src-glyph-ic" aria-hidden={withLabel ? 'true' : undefined}>
        <GlyphSvg platform={platform} size={size} label={withLabel ? undefined : name} />
      </span>
      {withLabel && <span className="dk-src-glyph-name">{name}</span>}
    </span>
  )
}

export default PlatformGlyph

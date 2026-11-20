/**
 * demo-kit/sources/glyphs.tsx — the bare channel-type glyphs (SVG paths only, no strings, no CSS). Small enough for a
 * first-load module (the Radar Isu stream shows them on every row); every panel uses them through PlatformGlyph.
 * Own, generic shapes (owner decision Tahap 11 #1): newspaper, globe, landscape video, portrait video, photo, thread,
 * short post, group, discussion, fact check. Never a platform's logo or brand colour: monochrome in currentColor.
 */
import type { ReactNode } from 'react'
import type { Platform } from '../world/types'

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const GLYPH: Record<Platform | 'cek-fakta', ReactNode> = {
  // folded newspaper
  news: (
    <>
      <path {...P} d="M4 5h12v14H6a2 2 0 0 1-2-2z" />
      <path {...P} d="M16 9h4v8a2 2 0 0 1-2 2h-2" />
      <path {...P} d="M7 9h6M7 12h6M7 15h4" />
    </>
  ),
  // globe
  web: (
    <>
      <circle {...P} cx="12" cy="12" r="8" />
      <path {...P} d="M4 12h16M12 4c2.5 2.4 2.5 13.6 0 16M12 4c-2.5 2.4-2.5 13.6 0 16" />
    </>
  ),
  // landscape screen + play
  youtube: (
    <>
      <rect {...P} x="3" y="6" width="18" height="12" rx="2" />
      <path {...P} d="M10.5 9.5v5l4-2.5z" />
    </>
  ),
  // portrait screen + play
  tiktok: (
    <>
      <rect {...P} x="7" y="3" width="10" height="18" rx="2" />
      <path {...P} d="M11 10v4l3-2z" />
    </>
  ),
  // photo: frame, hill and sun
  instagram: (
    <>
      <rect {...P} x="4" y="5" width="16" height="14" rx="1.5" />
      <path {...P} d="M4 16l5-5 4 4 2-2 5 5" />
      <circle {...P} cx="15.5" cy="9" r="1.4" />
    </>
  ),
  // a thread of three linked posts
  threads: (
    <>
      <circle {...P} cx="7" cy="6" r="2" />
      <circle {...P} cx="7" cy="18" r="2" />
      <path {...P} d="M7 8v8M11 6h8M11 12h6M11 18h8" />
      <circle {...P} cx="7" cy="12" r="1" />
    </>
  ),
  // a short post: bubble with two lines
  x: (
    <>
      <path {...P} d="M5 5h14v10H10l-4 4v-4H5z" />
      <path {...P} d="M8 9h8M8 12h5" />
    </>
  ),
  // a group page: two people
  facebook: (
    <>
      <circle {...P} cx="9" cy="9" r="3" />
      <path {...P} d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle {...P} cx="16.5" cy="10" r="2.4" />
      <path {...P} d="M15 15.2A4.5 4.5 0 0 1 20.5 19" />
    </>
  ),
  // a discussion: two bubbles
  forum: (
    <>
      <path {...P} d="M3 5h11v7H8l-3 3v-3H3z" />
      <path {...P} d="M17 9h4v7h-2v3l-3-3h-5v-2" />
    </>
  ),
  // fact check: magnifier with a tick
  'cek-fakta': (
    <>
      <circle {...P} cx="10.5" cy="10.5" r="6" />
      <path {...P} d="M15 15l5 5M8 10.5l2 2 3.5-3.5" />
    </>
  ),
}

/**
 * The glyph alone. With `label` it is an image with that accessible name; without, it is decorative (the caller
 * prints the channel name next to it).
 */
export function GlyphSvg({ platform, size = 16, label, className }: { platform: Platform | 'cek-fakta'; size?: number; label?: string; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {label && <title>{label}</title>}
      {GLYPH[platform]}
    </svg>
  )
}

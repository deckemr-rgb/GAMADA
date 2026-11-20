/**
 * demo-kit/sources/colors.ts — chart colours per channel type in the source panels (breakdown donut, spread bars,
 * legends). Taken from the site's own dusk tokens, assigned so that no channel gets its brand's colour (owner
 * decision Tahap 11 #1). Colour is never the only cue: every legend and bar carries the glyph and the name.
 */
import type { Platform } from '../world/types'

export const PLATFORM_COLOR: Record<Platform, string> = {
  news: 'var(--c-teal, #3fe0c0)',
  web: 'var(--c-lavender, #b9b2ff)',
  youtube: 'var(--c-gold, #ffd77e)',
  tiktok: 'var(--c-peach, #f59a62)',
  instagram: 'var(--c-cyan, #4fd1ff)',
  threads: '#c08ad0',
  x: '#8f88bd',
  facebook: '#9fd18b',
  forum: '#e6c3a1',
}

/** sentiment colours (the same as the kit charts: red only for negative) */
export const SENT_COLOR = { neg: 'var(--dk-danger-ink, #ff8d82)', neu: '#8f88bd', pos: 'var(--dk-pos, #6fe8cf)' } as const

/**
 * tour/narration-load.ts — loads the narration of the current language only (the other one on switch).
 * Tahap 14: a region may have its own narration (DIY, "Satu Hari di DIY": narration.diy.<lang>.ts, its own lazy chunk,
 * fetched only for ?region=diy) with its own chapter titles; every other region uses the shared one.
 */
import { useEffect, useState } from 'react'
import type { Fills, Lang, Narration } from './types'

/** a narration + the chapter titles that replace content/tour.ts in that region (drawer, poster, document title) */
export interface RegionNarration {
  narration: Narration
  titles?: Record<number, string>
}

/** the tour's region (?region=, the opener's picker keeps it in the address bar); '' = the default region */
export function tourRegionParam(): string {
  if (typeof window === 'undefined') return ''
  return new URLSearchParams(window.location.search).get('region') ?? ''
}
/** regions with their own narration */
const OWN = new Set(['diy'])
const keyOf = (l: Lang, region: string) => (OWN.has(region) ? `${region}:${l}` : l)

const cache: Record<string, RegionNarration> = {}
const load = (l: Lang, region: string): Promise<RegionNarration> => {
  const key = keyOf(l, region)
  const p: Promise<RegionNarration> = OWN.has(region)
    ? (l === 'en' ? import('./narration.diy.en') : import('./narration.diy.id')).then((m) => ({ narration: m.default, titles: m.TITLES }))
    : (l === 'en' ? import('./narration.en') : import('./narration.id')).then((m) => ({ narration: m.default }))
  return p.then((x) => (cache[key] = x))
}

function useRegionNarration(lang: Lang, region = tourRegionParam()): RegionNarration | null {
  const key = keyOf(lang, region)
  const [n, setN] = useState<{ key: string; v: RegionNarration } | null>(cache[key] ? { key, v: cache[key]! } : null)
  useEffect(() => {
    let alive = true
    if (cache[key]) setN({ key, v: cache[key]! })
    else
      void load(lang, region).then((x) => {
        if (alive) setN({ key, v: x })
      })
    return () => {
      alive = false
    }
  }, [key, lang, region])
  return n && n.key === key ? n.v : (cache[key] ?? null)
}

export function useNarration(lang: Lang, region?: string): Narration | null {
  return useRegionNarration(lang, region)?.narration ?? null
}

/** the region narration's own chapter titles (undefined: the site index, content/tour.ts chapterTitle) */
export function useChapterTitles(lang: Lang, region?: string): Record<number, string> | undefined {
  return useRegionNarration(lang, region)?.titles
}

/** fill {placeholders}; unknown ones (world not loaded yet, a cold poster) become "…" */
export const fillText = (s: string, f: Fills): string => s.replace(/\{(\w+)\}/g, (_m, k: string) => (f[k] != null && f[k] !== '' ? String(f[k]) : '…'))

export const hasFacts = (text: string, fills: Fills): boolean =>
  [...text.matchAll(/\{(\w+)\}/g)].every(([, key]) => key !== undefined && fills[key] != null && fills[key] !== '')

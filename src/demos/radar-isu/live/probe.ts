/**
 * radar-isu/live/probe.ts — the ONLY live piece on Radar Isu's first load (≤ 1 KB gzip; contract
 * docs/build/tahap12-contract.md §7). Once per page load, after first paint, it asks GET /api/radar/health (3 s
 * timeout) and accepts only a JSON answer with radar === true and version 1 (vite preview answers unknown paths with
 * index.html 200, so content-type is checked too). No request at all on the GitHub Pages build or when no proxy URL
 * was configured. Anything else keeps the demo on Simulasi silently.
 *
 * It also holds the tiny UI state the badge and the Simulasi / Live switch read (index.tsx). The live client, store
 * and screens (live/index.ts, LiveView.tsx) are dynamic imports, loaded only when the visitor opens the live data.
 */
import { BASENAME } from '../../../lib/base'
import { isRadarHealth, radarBaseOf } from './gate'
import type { RadarHealth } from './types'

/** why the Live tab went back to Simulasi (the notice under the tab bar) */
export type RadarNotice = 'down' | 'sources' | 'denied'

export interface RadarUi {
  /** the probe has answered (or was skipped) */
  probed: boolean
  /** collector health when it answered radar:true, else null */
  health: RadarHealth | null
  /** the Live tab shows the collector's data */
  active: boolean
  /** newest collectedAt on screen (ISO), for "diperbarui N menit lalu" */
  updatedAt: string | null
  notice: RadarNotice | null
}

let ui: RadarUi = { probed: false, health: null, active: false, updatedAt: null, notice: null }
const subs = new Set<() => void>()

export const getRadarUi = (): RadarUi => ui
export function setRadarUi(patch: Partial<RadarUi>): void {
  ui = { ...ui, ...patch }
  for (const f of subs) f()
}
export function subscribeRadarUi(f: () => void): () => void {
  subs.add(f)
  return () => void subs.delete(f)
}

/** base URL of the collector ('' = same origin), or null: this build never talks to one */
export const RADAR_BASE: string | null = radarBaseOf(BASENAME, (import.meta as { env?: Record<string, unknown> }).env)

let started = false
/** run the health probe once per page load, after the first paint */
export function probeRadar(): void {
  if (started) return
  started = true
  if (RADAR_BASE === null) return setRadarUi({ probed: true })
  const go = () => {
    const ctl = new AbortController()
    const tm = window.setTimeout(() => ctl.abort(), 3000)
    fetch(`${RADAR_BASE}/api/radar/health`, { signal: ctl.signal, cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' } })
      .then((r) => (r.ok && /application\/json/i.test(r.headers.get('content-type') ?? '') ? r.json() : null))
      .then((h: unknown) => setRadarUi({ probed: true, health: isRadarHealth(h) ? (h as RadarHealth) : null }))
      .catch(() => setRadarUi({ probed: true }))
      .finally(() => window.clearTimeout(tm))
  }
  requestAnimationFrame(() => window.setTimeout(go, 0))
}

/** sessionStorage key of the presenter token (never in a URL, never logged) */
export const PRESENTER_KEY = 'gamada.radar.presenter'
export function presenterToken(): string | null {
  try {
    return window.sessionStorage.getItem(PRESENTER_KEY)
  } catch {
    return null
  }
}

/** may this visitor open the live data? Public cache, or the presenter (?presenter=1 or a token this session) */
export function liveOffered(h: RadarHealth | null): boolean {
  if (!h) return false
  if (h.publicCache) return true
  if (!h.presenter) return false
  return presenterToken() !== null || new URLSearchParams(window.location.search).get('presenter') === '1'
}

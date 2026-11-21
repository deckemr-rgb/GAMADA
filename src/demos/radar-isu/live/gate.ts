/**
 * radar-isu/live/gate.ts — may this build talk to a Radar Isu collector at all? Pure, no imports (the unit test runs it
 * under tsx, where import.meta.env does not exist). Contract docs/build/tahap12-contract.md §7:
 *  - never on a sub-path build (GitHub Pages: BASENAME !== ''), which stays pure Simulasi;
 *  - never when neither VITE_RADAR_URL nor VITE_AI_PROXY_URL was defined at build time;
 *  - base URL = VITE_RADAR_URL ?? VITE_AI_PROXY_URL ('' = same origin), without a trailing slash.
 */
export function radarBaseOf(basename: string, env: Readonly<Record<string, unknown>> | undefined): string | null {
  if (basename !== '' || !env) return null
  const raw = typeof env.VITE_RADAR_URL === 'string' ? env.VITE_RADAR_URL : env.VITE_AI_PROXY_URL
  if (typeof raw !== 'string') return null
  const base = raw.trim().replace(/\/+$/, '')
  // only same origin ('') or an http(s) origin: anything else is a misconfiguration, so stay on Simulasi
  return base === '' || /^https?:\/\/[^\s/]+(\/[^\s]*)?$/i.test(base) ? base : null
}

/** a health answer the client accepts: JSON with radar === true and wire version 1 (anything else = Simulasi) */
export function isRadarHealth(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false
  const h = v as Record<string, unknown>
  return h.radar === true && h.version === 1 && (h.mode === 'live' || h.mode === 'mock') && Array.isArray(h.regions)
}

/**
 * world/timemap.ts — world minute ⇄ real time (Tahap 11). The simulation counts minutes from 00:00 local time of the
 * demo day; a live collector stores ISO times. One TimeMap converts both ways, so simulated and live posts can share
 * a timeline without colliding. Pure, no imports beyond types: NOT re-exported by the world barrel (import this file
 * directly), so demos that never show real times pay nothing.
 */
import type { DataOrigin, IsoTime, Minutes, TimeMap, WorldState } from './types'

/** Western Indonesia Time (UTC+7): Bojonegoro, Bandung and Padang all use it */
export const WIB_OFFSET_MIN = 7 * 60

/** The time map of a world: minute 0 = 00:00 WIB of `s.day`. */
export function timeMapOf(s: Pick<WorldState, 'day'>, origin: DataOrigin = 'sim'): TimeMap {
  return { day: s.day, offsetMin: WIB_OFFSET_MIN, origin }
}

const pad = (n: number, w = 2): string => String(Math.abs(Math.trunc(n))).padStart(w, '0')

/** "+07:00" for 420 */
export function offsetText(offsetMin: number): string {
  return `${offsetMin < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`
}

/** UTC epoch ms of world minute 0 */
function epoch0(map: TimeMap): number {
  return Date.parse(`${map.day}T00:00:00Z`) - map.offsetMin * 60000
}

/**
 * World minute → ISO time in the map's own offset, e.g. 600 → '2026-11-17T10:00:00+07:00'. Fractions of a minute
 * become seconds; negative minutes (earlier days) are fine.
 */
export function minuteToIso(at: Minutes, map: TimeMap): IsoTime {
  const local = new Date(epoch0(map) + Math.round(at * 60) * 1000 + map.offsetMin * 60000)
  const d = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`
  const t = `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}`
  return `${d}T${t}${offsetText(map.offsetMin)}`
}

/** ISO time (any offset) → world minute of the map (may be fractional or negative). NaN for an unparsable string. */
export function isoToMinute(iso: IsoTime, map: TimeMap): Minutes {
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? (ms - epoch0(map)) / 60000 : Number.NaN
}

/** Real "now" → world minute of the map (a live collector's clock). */
export function nowToMinute(map: TimeMap, nowMs: number = Date.now()): Minutes {
  return (nowMs - epoch0(map)) / 60000
}

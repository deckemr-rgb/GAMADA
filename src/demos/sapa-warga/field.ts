/**
 * demos/sapa-warga/field.ts — the field crew of a forwarded ticket (§8.1 "tampilan petugas lapangan"): where it starts,
 * the approximate route, the distance and the ETA, all derived from the world (ticket history + complaint coord), so
 * the citizen phone and the officer console agree. Pure, no React, no rng: the same ticket always gives the same plan.
 *
 * SIMULATED: the post is the kecamatan centre (or a point 3 km away when the report is right at the centre), the route
 * is a smooth approximate line, not a road route. The UI labels it "rute perkiraan (simulasi)".
 */
import { distanceKm, type LngLat, type WorldState } from '../../demo-kit/world'
import { offsetKm } from './model'

/** minutes the crew needs before it leaves (briefing, loading the pump) */
const PREP_MIN = 6
/** average speed on village roads in the rain (km/h) and the road-vs-straight-line factor */
const SPEED_KMH = 26
const ROAD_FACTOR = 1.3
const ROUTE_POINTS = 9

export interface FieldPlan {
  opdId: string
  /** the crew's post (kecamatan centre) and the report location */
  from: LngLat
  to: LngLat
  /** the approximate route, `from` … `to` (ROUTE_POINTS points) */
  route: LngLat[]
  km: number
  travelMin: number
  departAt: number
  arriveAt: number
  kecamatanId: string
}

export type FieldPhase = 'menuju' | 'tiba' | 'menangani' | 'selesai'

/** the plan of a ticket that has been forwarded (null before "diteruskan") */
export function fieldPlan(s: Pick<WorldState, 'tickets' | 'complaints' | 'region'>, ticketId: string): FieldPlan | null {
  const t = s.tickets.byId[ticketId]
  const c = t ? s.complaints.byId[t.complaintId] : undefined
  if (!t || !c) return null
  const fwd = t.history.find((h) => h.status === 'diteruskan')
  if (!fwd) return null
  const kec = s.region.kecamatan.find((k) => k.id === c.kecamatanId)
  let from: LngLat = kec?.centroid ?? offsetKm(c.coord, 2.4, 1.6)
  if (distanceKm(from, c.coord) < 1.2) from = offsetKm(c.coord, 2.4, 1.6)
  const to = c.coord
  const straight = distanceKm(from, to)
  const km = Math.round(straight * ROAD_FACTOR * 10) / 10
  const travelMin = Math.max(6, Math.round((km / SPEED_KMH) * 60))
  // a gentle bend (perpendicular offset, 12 % of the distance) so the line reads as a route, not a ruler
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const route: LngLat[] = []
  for (let i = 0; i < ROUTE_POINTS; i++) {
    const u = i / (ROUTE_POINTS - 1)
    const bend = Math.sin(Math.PI * u) * 0.12
    route.push([Math.round((from[0] + dx * u - dy * bend) * 1e5) / 1e5, Math.round((from[1] + dy * u + dx * bend) * 1e5) / 1e5])
  }
  const departAt = fwd.at + PREP_MIN
  return { opdId: t.opdId, from, to, route, km, travelMin, departAt, arriveAt: departAt + travelMin, kecamatanId: c.kecamatanId }
}

/** where the crew is on the route at `now` (0 = at the post, 1 = on site) */
export function fieldProgress(p: FieldPlan, now: number): number {
  return Math.max(0, Math.min(1, (now - p.departAt) / p.travelMin))
}

/** the crew's position at `now` (interpolated along the route) */
export function fieldPosition(p: FieldPlan, now: number): LngLat {
  const k = fieldProgress(p, now) * (p.route.length - 1)
  const i = Math.min(p.route.length - 2, Math.floor(k))
  const f = k - i
  const a = p.route[i]!
  const b = p.route[i + 1]!
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

export function fieldPhase(status: string, p: FieldPlan, now: number): FieldPhase {
  if (status === 'selesai') return 'selesai'
  if (status === 'diproses') return 'menangani'
  return now >= p.arriveAt ? 'tiba' : 'menuju'
}

/** a camera that shows the whole route (centre between post and site, zoom from the distance) */
export function fieldView(p: FieldPlan): { center: LngLat; zoom: number } {
  return { center: [(p.from[0] + p.to[0]) / 2, (p.from[1] + p.to[1]) / 2], zoom: Math.max(10, Math.min(13.4, 12.8 - Math.log2(Math.max(0.6, p.km) / 1.6))) }
}

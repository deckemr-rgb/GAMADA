/**
 * demos/sapa-warga/FieldView.tsx — the map moments on the citizen phone (lazy chunk, loaded after the citizen acts):
 *  - LocPin: the shared location as a pin on the REAL region-pack map (MapLibre, static picture), with an instant
 *    sketch until the map has drawn;
 *  - OfficerCard: the field crew of a forwarded ticket ("Petugas BPBD menuju lokasi · tiba ±07.58"), its approximate
 *    route and position on the same map, moving with the world clock (field.ts; simulated).
 * The live map mounts a moment after the bubble paints (the tap that sent the report stays light: INP).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useI18n, type Lang } from '../../lib/i18n'
import { Icon } from '../../demo-kit/ui'
import { hhmm, shallowEqual, useClock, useWorld, type LngLat } from '../../demo-kit/world'
import type { MarkerItem } from '../../demo-kit/map/types'
import Sketch, { type SketchPoint } from './Sketch'
import { fieldPhase, fieldPlan, fieldPosition, fieldView, type FieldPhase } from './field'
import { STATUS_LABEL } from './strings'
import { kecLabel, kecLabelEn } from '../../demo-kit/docs/units'

const MiniMap = lazy(() => import('./MiniMap'))

type Bi = { id: string; en: string }
const T = {
  pinLabel: { id: 'Peta lokasi yang dibagikan warga', en: 'Map of the location the citizen shared' },
  mapSketch: { id: 'Memuat peta wilayah…', en: 'Loading the region map…' },
  crew: { id: 'Petugas lapangan {opd}', en: '{opd} field crew' },
  menuju: { id: 'Menuju lokasi · tiba ±{at} ({n} mnt lagi)', en: 'On the way · arrives ~{at} ({n} min)' },
  tiba: { id: 'Tiba di lokasi {at}', en: 'Arrived on site at {at}' },
  menangani: { id: 'Sedang menangani di lokasi sejak {at}', en: 'Working on site since {at}' },
  selesai: { id: 'Penanganan selesai', en: 'Work finished' },
  dist: { id: '{km} km dari posko {kec} · rute perkiraan (simulasi)', en: '{km} km from the {kecEn} post · approximate route (simulated)' },
  routeMap: { id: 'Peta rute petugas menuju lokasi laporan', en: 'Map of the crew route to the report location' },
  crewPin: { id: 'Posisi petugas', en: 'Crew position' },
  post: { id: 'Posko', en: 'Post' },
  site: { id: 'Lokasi laporan', en: 'Report location' },
} satisfies Record<string, Bi>
const tx = (k: keyof typeof T, lang: Lang, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (m, x: string) => (x in v ? String(v[x]) : m))
const clock = (m: number, lang: Lang) => (lang === 'id' ? hhmm(m).replace(':', '.') : hhmm(m))
const nf = (v: number, lang: Lang) => (lang === 'id' ? String(v).replace('.', ',') : String(v))

/** mount the live map a moment after the bubble paints (rAF → timeout), never inside the tap */
function useLater(ms = 450): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null
    const r = requestAnimationFrame(() => {
      t = setTimeout(() => setOn(true), ms)
    })
    return () => {
      cancelAnimationFrame(r)
      if (t) clearTimeout(t)
    }
  }, [ms])
  return on
}

function LiveMap({ center, zoom, markers, sketch, label, regionId }: { center: LngLat; zoom: number; markers: MarkerItem[]; sketch: SketchPoint[]; label: string; regionId: string }) {
  const { lang } = useI18n()
  const later = useLater()
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  return (
    <div className="dk-sw-minimap is-bubble">
      {later && (
        <Suspense fallback={null}>
          <MiniMap regionId={regionId} center={center} zoom={zoom} markers={markers} label={label} onReady={onReady} interactive={false} />
        </Suspense>
      )}
      <Sketch center={center} zoom={zoom} points={sketch} caption={tx('mapSketch', lang)} hidden={ready} />
    </div>
  )
}

/* ------------------------------------------------------------------ shared location */

export function LocPin({ coord, label }: { coord: LngLat; label: string }) {
  const { lang } = useI18n()
  const regionId = useWorld((s) => s.regionId)
  const markers = useMemo<MarkerItem[]>(() => [{ id: 'loc', coord, icon: 'pin', label, tone: 'danger' }], [coord, label])
  const sketch = useMemo<SketchPoint[]>(() => [{ coord, kind: 'pin' }], [coord])
  return (
    <div className="dk-sw-locpin" data-sw="loc-pin">
      <LiveMap center={coord} zoom={14.2} markers={markers} sketch={sketch} label={`${tx('pinLabel', lang)}: ${label}`} regionId={regionId} />
    </div>
  )
}

/* ------------------------------------------------------------------ the field crew */

export function OfficerCard({ ticketId }: { ticketId: string }) {
  const { lang } = useI18n()
  const { minutes: now } = useClock()
  const info = useWorld((s) => {
    const t = s.tickets.byId[ticketId]
    const p = fieldPlan(s, ticketId)
    if (!t || !p) return null
    const proc = t.history.find((h) => h.status === 'diproses')
    return {
      status: t.status, opd: s.region.opd.find((o) => o.id === p.opdId)?.short ?? p.opdId, kec: s.region.kecamatan.find((k) => k.id === p.kecamatanId)?.name ?? '',
      regionId: s.regionId, procAt: proc?.at ?? null, key: `${p.departAt}|${p.travelMin}|${p.to.join(',')}`,
    }
  }, shallowEqual)
  const plan = useWorld((s) => fieldPlan(s, ticketId), (a, b) => (a && b ? a.departAt === b.departAt && a.travelMin === b.travelMin && a.to[0] === b.to[0] && a.to[1] === b.to[1] : a === b))
  if (!info || !plan) return null
  const phase: FieldPhase = fieldPhase(info.status, plan, now)
  const at = phase === 'menangani' ? clock(info.procAt ?? plan.arriveAt, lang) : clock(plan.arriveAt, lang)
  const left = Math.max(1, plan.arriveAt - now)
  const crew = phase === 'menuju' ? fieldPosition(plan, now) : plan.to
  const { center, zoom } = fieldView(plan)
  const markers: MarkerItem[] = [
    ...plan.route.slice(1, -1).map((c, i): MarkerItem => ({ id: `r${i}`, coord: c, icon: 'dot', label: tx('routeMap', lang), tone: 'info' })),
    { id: 'post', coord: plan.from, icon: 'building', label: `${tx('post', lang)} ${info.opd} · ${kecLabel(info.kec)}`, tone: 'neutral' },
    { id: 'site', coord: plan.to, icon: 'pin', label: tx('site', lang), tone: 'danger' },
    ...(phase === 'menuju' ? [{ id: 'crew', coord: crew, icon: 'truck' as const, label: tx('crewPin', lang), tone: 'accent' as const }] : []),
  ]
  const sketch: SketchPoint[] = [...plan.route.slice(1, -1).map((c): SketchPoint => ({ coord: c, kind: 'dot' })), { coord: plan.to, kind: 'pin' }]
  return (
    <section className={`dk-sw-field is-${phase}`} data-sw="officer-eta" data-phase={phase} aria-label={tx('crew', lang, { opd: info.opd })}>
      <header>
        <Icon name="truck" size={15} />
        <b>{tx('crew', lang, { opd: info.opd })}</b>
        <span className="dk-sw-field-st">{STATUS_LABEL[info.status][lang]}</span>
      </header>
      <p className="dk-sw-field-eta" role="status">
        {phase === 'menuju' ? tx('menuju', lang, { at, n: left }) : phase === 'tiba' ? tx('tiba', lang, { at }) : phase === 'menangani' ? tx('menangani', lang, { at }) : tx('selesai', lang)}
      </p>
      {phase !== 'selesai' && (
        <>
          <LiveMap key={info.key} center={center} zoom={zoom} markers={markers} sketch={sketch} label={tx('routeMap', lang)} regionId={info.regionId} />
          <p className="dk-sw-field-fine">{tx('dist', lang, { km: nf(plan.km, lang), kec: kecLabel(info.kec), kecEn: kecLabelEn(info.kec) })}</p>
        </>
      )}
    </section>
  )
}

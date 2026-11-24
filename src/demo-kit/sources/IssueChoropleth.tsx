/**
 * demo-kit/sources/IssueChoropleth.tsx — issue volume per kecamatan on the region pack's own kecamatan geometry
 * (owner decision Tahap 11 #5): `loadRegionGeo(regionId, { desa: false })` is fetched when this panel mounts (i.e. on
 * interaction) and drawn as a light SVG choropleth (no map engine), in the map kit's sequential ramp with quantile
 * classes, so it works for every region pack. A legend explains the classes; a table (always present, also while
 * the geometry loads or when it fails) is the accessible fallback, and hovering / focusing a row lights its area.
 */
import { useEffect, useId, useMemo, useState } from 'react'
import { Badge } from '../ui'
import { classColor, classOf, quantileBreaks, RAMP } from '../map/palette'
import { loadRegionGeo } from '../region/loader'
import type { RegionGeo } from '../region/types'
import { fillStr, useSourceStr } from './strings'
import { kecLabel } from '../docs/units'
import type { IssueChoroplethProps } from './types'
import './sources.css'

type Ring = [number, number][]
interface Shape {
  id: string
  name: string
  d: string
}
interface Drawn {
  w: number
  h: number
  shapes: Shape[]
}

const W = 400
const drawnCache = new WeakMap<object, Drawn>()

/** project the kecamatan polygons (equirectangular, x scaled by cos of the mean latitude) into a W-wide box */
function drawGeo(geo: RegionGeo): Drawn {
  const hit = drawnCache.get(geo.kecamatan)
  if (hit) return hit
  const polys = geo.kecamatan.features.map((f) => {
    const g = f.geometry
    const rings: Ring[] = g.type === 'Polygon' ? (g.coordinates as Ring[]) : g.type === 'MultiPolygon' ? (g.coordinates as Ring[][]).flat() : []
    const p = f.properties ?? {}
    return { id: String(p.id ?? f.id ?? ''), name: String(p.name ?? p.id ?? ''), rings }
  })
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (const p of polys)
    for (const r of p.rings)
      for (const [x, y] of r) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180)
  const sx = W / Math.max(1e-9, (x1 - x0) * k)
  const h = Math.max(120, Math.round((y1 - y0) * sx))
  const shapes = polys.map((p) => ({
    id: p.id,
    name: p.name,
    d: p.rings
      .map((r) => `M${r.map(([x, y]) => `${((x - x0) * k * sx).toFixed(1)},${((y1 - y) * sx).toFixed(1)}`).join('L')}Z`)
      .join(''),
  }))
  const out = { w: W, h, shapes }
  drawnCache.set(geo.kecamatan, out)
  return out
}

export function IssueChoropleth({ regionId, counts, kecamatan, onSelect, unplaced = 0, dataBadge, className }: IssueChoroplethProps) {
  const { t, lang } = useSourceStr()
  const [geo, setGeo] = useState<{ id: string; drawn: Drawn } | null>(null)
  const [failed, setFailed] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const tableId = useId()
  useEffect(() => {
    let alive = true
    setFailed(false)
    loadRegionGeo(regionId, { desa: false }).then(
      (g) => alive && setGeo({ id: regionId, drawn: drawGeo(g) }),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [regionId])
  const list = useMemo(
    () =>
      kecamatan
        .map((k) => ({ ...k, n: counts[k.id] ?? 0 }))
        .filter((k) => k.n > 0)
        .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    [counts, kecamatan],
  )
  const breaks = useMemo(() => quantileBreaks(list.map((k) => k.n), RAMP.length), [list])
  const nCls = breaks.length + 1
  // the kit rule: a single class (e.g. a story in one kecamatan) takes the strongest ramp colour, never the faintest
  const colorOf = (n: number) => classColor(classOf(n, breaks), nCls)
  const legend = useMemo(() => {
    const max = list[0]?.n ?? 0
    const min = list[list.length - 1]?.n ?? 0
    const edges = [min, ...breaks, max + 1]
    const out: { label: string; color: string }[] = []
    for (let c = 0; c < nCls; c++) {
      const lo = edges[c] ?? min
      const hi = (edges[c + 1] ?? max + 1) - 1
      if (hi < lo) continue
      out.push({ label: lo >= hi ? `${lo}` : `${lo}–${hi}`, color: colorOf(lo) })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, breaks, nCls])
  const top = list[0]
  const drawn = geo && geo.id === regionId ? geo.drawn : null
  const nameOf = (id: string) => kecamatan.find((k) => k.id === id)?.name ?? id
  return (
    <section className={`dk-src-map${className ? ` ${className}` : ''}`} data-testid="src-choropleth" data-region={regionId}>
      <header className="dk-src-head">
        <div>
          <h3 className="dk-src-title">{t.mapTitle}</h3>
          <p className="dk-src-cap">{t.mapCaption}</p>
        </div>
        <Badge tone={dataBadge ? 'accent' : 'neutral'}>{dataBadge ?? t.simBadge}</Badge>
      </header>
      {list.length === 0 ? (
        <p className="dk-src-empty">{t.mapEmpty}</p>
      ) : (
        <>
          <p className="dk-src-map-sum">{fillStr(list.length === 1 ? t.mapSummary1 : t.mapSummary, { n: list.length, k: top?.name ?? '', kl: kecLabel(top?.name ?? '', top?.id), c: top?.n ?? 0 })}</p>
          <div className="dk-src-map-body">
            <div className="dk-src-map-geo">
              {drawn ? (
                <svg viewBox={`-4 -4 ${drawn.w + 8} ${drawn.h + 8}`} className="dk-src-map-svg" aria-hidden="true" focusable="false" data-testid="src-choropleth-svg">
                  {drawn.shapes.map((s) => {
                    const n = counts[s.id] ?? 0
                    return (
                      <path
                        key={s.id}
                        d={s.d}
                        data-kec={s.id}
                        className={`dk-src-map-area${n ? ' has-n' : ''}${hot === s.id ? ' is-hot' : ''}`}
                        style={n ? { fill: colorOf(n) } : undefined}
                        onPointerEnter={() => setHot(s.id)}
                        onPointerLeave={() => setHot((h) => (h === s.id ? null : h))}
                        onClick={onSelect && n ? () => onSelect(s.id) : undefined}
                      >
                        <title>{fillStr(t.mapPick, { k: s.name || nameOf(s.id), kl: kecLabel(s.name || nameOf(s.id), s.id), n })}</title>
                      </path>
                    )
                  })}
                </svg>
              ) : (
                <p className="dk-src-empty">{failed ? t.mapFail : t.mapLoading}</p>
              )}
              <div className="dk-src-legend" aria-label={t.mapLegend} role="group">
                <span>
                  <i className="is-zero" /> {t.mapZero}
                </span>
                {legend.map((l) => (
                  <span key={l.label}>
                    <i style={{ background: l.color }} /> <span className="dk-num">{l.label}</span>
                  </span>
                ))}
              </div>
              {unplaced > 0 && <p className="dk-src-note">{fillStr(t.mapUnplaced, { n: unplaced })}</p>}
            </div>
            <div className="dk-src-map-tw">
              <table className="dk-src-grid is-compact" id={tableId}>
                <caption className="dk-src-cap">{t.mapTable}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.colKec}</th>
                    <th scope="col" className="is-num">
                      {t.colPosts}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((k) => (
                    <tr key={k.id} data-kec={k.id} className={hot === k.id ? 'is-hot' : undefined} onPointerEnter={() => setHot(k.id)} onPointerLeave={() => setHot((h) => (h === k.id ? null : h))}>
                      <th scope="row">
                        {onSelect ? (
                          <button type="button" className="dk-src-link" onClick={() => onSelect(k.id)} onFocus={() => setHot(k.id)} onBlur={() => setHot(null)}>
                            <i className="dk-src-sw" style={{ background: colorOf(k.n) }} aria-hidden="true" />
                            {k.name}
                          </button>
                        ) : (
                          <span className="dk-src-kec">
                            <i className="dk-src-sw" style={{ background: colorOf(k.n) }} aria-hidden="true" />
                            {k.name}
                          </span>
                        )}
                      </th>
                      <td className="dk-num is-num">{k.n.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default IssueChoropleth

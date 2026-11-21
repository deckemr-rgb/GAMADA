/**
 * siaga-wilayah/Response.tsx — "Respons lapangan" (Tahap 13 realism, spec §8.3 "ETA tim"): once a warning is out,
 * the field teams that leave for the warning zone, each with its departure, ETA and status on the world clock. A
 * LAZY chunk: Peringatan renders it only after a broadcast (never on a first load).
 *
 * Derived, never stored: the teams follow from the warning (its zone, its broadcast time) and the +6 h village model
 * (the first village the water reaches, the most people flooded) and the zone's shelter. Travel time = straight-line
 * distance from the regional command post (the pack's centre) ÷ an average speed + a loading time, rounded to 5
 * minutes. Agencies by title only; all of it is SIMULATED and said so.
 */
import { useMemo } from 'react'
import { useI18n } from '../../lib/i18n'
import './field.css'
import { useShell } from '../../demo-kit/shell'
import { Icon, IconButton, type IconName } from '../../demo-kit/ui'
import { useClock, useWorld, type Alert, type Facility, type LngLat, type WorldState } from '../../demo-kit/world'
import { clockText, floodAlerts, shelters } from './data'
import { nf, type Bi } from './strings'
import { mapRef, revealMap, useUi } from './ui'

const T = {
  title: { id: 'Respons lapangan', en: 'Field response' },
  lead: { id: 'Tim yang berangkat setelah peringatan {t}, dari posko utama BPBD', en: 'Teams dispatched after the {t} warning, from the BPBD command post' },
  prep: { id: 'Bersiap · berangkat {t}', en: 'Getting ready · leaves {t}' },
  way: { id: 'Menuju lokasi · tiba ±{t} ({n} mnt lagi)', en: 'On the way · arrives ±{t} (in {n} min)' },
  there: { id: 'Di lokasi sejak {t}', en: 'On site since {t}' },
  eta: { id: 'ETA {n} mnt · {km} km', en: 'ETA {n} min · {km} km' },
  map: { id: 'Lihat {p} di peta', en: 'Show {p} on the map' },
  note: {
    id: 'Penugasan dan ETA simulasi: jarak garis lurus dari posko ÷ kecepatan rata-rata, ditambah waktu muat. Produksi: posisi tim dari laporan lapangan.',
    en: 'Assignments and ETAs are simulated: straight-line distance from the post ÷ average speed, plus loading time. In production: team positions from field reports.',
  },
} satisfies Record<string, Bi>

interface TeamDef {
  key: string
  icon: IconName
  name: Bi
  unit: Bi
  /** km/h on flooded roads */
  kmh: number
  /** minutes after the broadcast it leaves */
  prep: number
  to: 'first' | 'most' | 'shelter'
}
const TEAMS: TeamDef[] = [
  { key: 'trc', icon: 'alert', name: { id: 'TRC BPBD', en: 'BPBD rapid response team' }, unit: { id: '6 orang · perahu karet', en: '6 people · rubber boat' }, kmh: 32, prep: 5, to: 'first' },
  { key: 'pompa', icon: 'water', name: { id: 'Tim pompa Dinas PUPR', en: 'Public Works pump crew' }, unit: { id: '2 pompa portabel · truk', en: '2 portable pumps · truck' }, kmh: 24, prep: 15, to: 'most' },
  { key: 'dapur', icon: 'home', name: { id: 'Dapur umum Dinas Sosial', en: 'Social Affairs field kitchen' }, unit: { id: 'logistik untuk 300 porsi', en: 'supplies for 300 meals' }, kmh: 28, prep: 25, to: 'shelter' },
]

const km = (a: LngLat, b: LngLat) => {
  const dx = (b[0] - a[0]) * 111.32 * Math.cos(((a[1] + b[1]) / 2) * (Math.PI / 180))
  const dy = (b[1] - a[1]) * 110.57
  return Math.hypot(dx, dy)
}
const r5 = (m: number) => Math.max(5, Math.round(m / 5) * 5)

interface Team {
  def: TeamDef
  place: string
  coord: LngLat
  dist: number
  depart: number
  eta: number
}

function teamsOf(region: WorldState['region'], sh: Facility[], a: Alert, desa: { id: string; kecamatanId: string; onset: number; people: number }[], base: LngLat): Team[] {
  const at = a.broadcast?.at ?? a.at
  const zone = desa.filter((d) => a.kecamatanIds.includes(d.kecamatanId))
  const first = [...zone].sort((x, y) => x.onset - y.onset)[0]
  const most = [...zone].sort((x, y) => y.people - x.people).find((d) => d.id !== first?.id) ?? first
  const desaAt = (d: { id: string; kecamatanId: string } | undefined) => {
    const k = d && region.kecamatan.find((x) => x.id === d.kecamatanId)
    const v = k?.desa.find((x) => x.id === d!.id)
    return k && v ? { place: `${v.name}, ${k.name}`, coord: v.centroid } : null
  }
  const shelter = sh.filter((f) => f.kecamatanId && a.kecamatanIds.includes(f.kecamatanId)).sort((x, y) => y.capacity - x.capacity)[0]
  const out: Team[] = []
  for (const def of TEAMS) {
    const p = def.to === 'shelter' ? (shelter ? { place: shelter.name, coord: shelter.coord } : null) : desaAt(def.to === 'first' ? first : most)
    if (!p) continue
    const dist = km(base, p.coord)
    const depart = at + def.prep
    out.push({ def, ...p, dist, depart, eta: depart + r5(8 + (dist / def.kmh) * 60) })
  }
  return out
}

export default function Response() {
  const { lang } = useI18n()
  const { pack } = useShell()
  const { minutes } = useClock()
  const impact6 = useUi((x) => x.impact6)
  const alert = useWorld((s) => floodAlerts(s).filter((a) => a.broadcast).sort((x, y) => (y.broadcast!.at - x.broadcast!.at) || y.level - x.level)[0] ?? null)
  const region = useWorld((x) => x.region)
  const sh = useWorld(shelters)
  const center = pack?.center
  const teams = useMemo(() => {
    const base: LngLat = center ?? region.kecamatan[0]?.centroid ?? [0, 0]
    return alert ? teamsOf(region, sh, alert, impact6?.desa ?? [], base) : []
  }, [region, sh, alert, impact6, center])
  if (!alert || !teams.length) return null
  const L = (k: keyof typeof T, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (m, x: string) => (x in v ? String(v[x]) : m))
  return (
    <section className="dk-sg-card dk-sg-resp" aria-labelledby="sw-resp" data-sw="response">
      <h3 className="dk-sg-h" id="sw-resp">
        <Icon name="pin" size={16} />
        {L('title')}
      </h3>
      <p className="dk-sg-fine">{L('lead', { t: clockText(alert.broadcast?.at ?? alert.at, lang) })}</p>
      <ul className="dk-sg-teams">
        {teams.map((tm) => {
          const st = minutes < tm.depart ? 'prep' : minutes < tm.eta ? 'way' : 'there'
          const p = st === 'prep' ? 0 : st === 'there' ? 1 : (minutes - tm.depart) / Math.max(1, tm.eta - tm.depart)
          return (
            <li key={tm.def.key} className={`is-${st}`} data-team={tm.def.key}>
              <Icon name={tm.def.icon} size={14} />
              <div>
                <p>
                  <strong>{tm.def.name[lang]}</strong> · {tm.def.unit[lang]}
                </p>
                <p className="dk-sg-muted">
                  → {tm.place} · <span className="dk-num">{L('eta', { n: tm.eta - tm.depart, km: nf(tm.dist, lang, 1) })}</span>
                </p>
                <p className="dk-sg-team-st dk-num">{st === 'prep' ? L('prep', { t: clockText(tm.depart, lang) }) : st === 'way' ? L('way', { t: clockText(tm.eta, lang), n: tm.eta - minutes }) : L('there', { t: clockText(tm.eta, lang) })}</p>
                <span className="dk-sg-meter is-team" aria-hidden="true">
                  <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, p))})` }} />
                </span>
              </div>
              <IconButton size="sm" variant="quiet" icon="pin" label={L('map', { p: tm.place })} onClick={() => {
                revealMap()
                mapRef.current?.flyTo(tm.coord, 12)
              }} />
            </li>
          )
        })}
      </ul>
      <p className="dk-sg-fine">{L('note')}</p>
    </section>
  )
}

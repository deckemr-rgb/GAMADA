/**
 * siaga-wilayah/lahar.tsx — Tahap 14 (decision #35, spec §9.2): the LAHAR DINGIN card of the Peringatan tab, a lazy
 * chunk loaded only when the pack has `scenario.lahar` (DIY: Gendol, Boyong, Code from Merapi). Lahar is a flood
 * variant, not a new hazard type: a lahar warning is an `Alert` kind 'banjir' with `variant: 'lahar'` (made by the
 * world); this card lists the lahar rivers with their state (an active lahar alert, else the simulated rain on the
 * volcano's slope), switches the map's corridor layer (kit `lahar`, drawn from RegionGeo.hazards.lahar, "bukan peta
 * resmi") and the drought layer when the pack has one, flies to the volcano / a corridor, and offers the warning text
 * in Bahasa Jawa (krama and ngoko, labelled "contoh": no native-speaker review, decision #40), Indonesian and English.
 *
 * HONESTY (contract §5): every reading here is simulated and says so; no figure is attributed to a real agency.
 */
import { useEffect, useMemo, useState } from 'react'
import { useShell } from '../../demo-kit/shell'
import { Button, Icon } from '../../demo-kit/ui'
import { rows, shallowEqual, useSession, useWorld, world, type Alert, type WorldState } from '../../demo-kit/world'
import { laharZone } from '../../demo-kit/world/diy'
import { loadRegionGeo } from '../../demo-kit/region/loader'
import type { RegionGeo } from '../../demo-kit/region/types'
import { canSend, swRole } from './data'
import { nf, useT } from './strings'
import { revealMap, ui, useUi, withMap } from './ui'
import './lahar.css'

type Bi = { id: string; en: string }
const T = {
  title: { id: 'Lahar dingin · {v}', en: 'Cold lahar · {v}' },
  lead: { id: 'Varian banjir di sungai berhulu {v}: hujan lebat di lereng membawa material vulkanik ke hilir.', en: 'A flood variant on the rivers rising on {v}: heavy rain on the slope carries volcanic material downstream.' },
  rain: { id: 'Hujan di lereng {v}: {mm} mm/jam (simulasi)', en: 'Rain on the {v} slope: {mm} mm/h (simulated)' },
  noRain: { id: 'Belum ada sel hujan di lereng {v} (simulasi). Jalankan prediksi.', en: 'No rain cell on the {v} slope yet (simulated). Run the forecast.' },
  alert: { id: 'Peringatan lahar level {l}', en: 'Lahar warning level {l}' },
  flood: { id: 'Peringatan banjir level {l}', en: 'Flood warning level {l}' },
  watch: { id: 'Waspada: hujan di hulu', en: 'Watch: rain upstream' },
  calm: { id: 'Tidak ada peringatan', en: 'No warning' },
  showRiver: { id: 'Lihat koridor {r} di peta', en: 'Show the {r} corridor on the map' },
  volcano: { id: 'Lihat {v} di peta', en: 'Show {v} on the map' },
  layer: { id: 'Koridor lahar di peta', en: 'Lahar corridors on the map' },
  drought: { id: 'Risiko kekeringan di peta', en: 'Drought risk on the map' },
  note: { id: 'Koridor turunan dari data sungai terbuka, bukan peta resmi. Status dan angka simulasi.', en: 'Corridors derived from open river data, not an official map. States and figures are simulated.' },
  msgs: { id: 'Pesan peringatan lahar', en: 'Lahar warning message' },
  sample: { id: 'contoh', en: 'sample' },
  sampleNote: { id: 'Contoh bahasa Jawa belum diperiksa penutur asli.', en: 'The Javanese samples have not been checked by a native speaker.' },
  use: { id: 'Pakai di peringatan dini', en: 'Use in the early warning' },
  jvK: { id: 'Basa Jawa krama', en: 'Javanese (krama)' },
  jvN: { id: 'Basa Jawa ngoko', en: 'Javanese (ngoko)' },
  idL: { id: 'Bahasa Indonesia', en: 'Indonesian' },
  enL: { id: 'Bahasa Inggris', en: 'English' },
} satisfies Record<string, Bi>
const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))

/** the warning in four registers ({r} = river) */
const MSG: { key: 'jvK' | 'jvN' | 'idL' | 'enL'; jv?: true; text: string }[] = [
  { key: 'jvK', jv: true, text: 'Para warga ingkang manggen ing pinggir {r}: lahar adhem saged dumugi. Sumangga tebih saking kali, sampun nyabrang kali, lan nderek pitedah petugas.' },
  { key: 'jvN', jv: true, text: 'Warga pinggir {r}: lahar adhem bisa teka. Adoh-adoh saka kali, aja nyabrang, manut petugas.' },
  { key: 'idL', text: 'Warga bantaran {r}: lahar dingin dapat datang. Jauhi sungai, jangan menyeberang, ikuti arahan petugas.' },
  { key: 'enL', text: 'Residents along the {r}: cold lahar may arrive. Keep away from the river, do not cross it, follow the officers.' },
]

/** the strongest simulated rain cell within ~15 km of the volcano (mm/h), 0 without one */
function slopeRain(s: WorldState, at: readonly [number, number] | undefined): number {
  if (!at) return 0
  const kx = 111.32 * Math.cos((at[1] * Math.PI) / 180)
  let mm = 0
  for (const c of rows(s.rainCells)) if (Math.hypot((c.center[0] - at[0]) * kx, (c.center[1] - at[1]) * 110.57) <= 15 + c.radiusKm) mm = Math.max(mm, c.intensity)
  return Math.round(mm)
}

/** mean vertex of a corridor feature (where "show on the map" flies) */
function centreOf(geo: RegionGeo | null, riverId: string): [number, number] | null {
  const ft = geo?.hazards.lahar?.features.find((x) => (x.properties as { riverId?: string } | null)?.riverId === riverId)
  if (!ft) return null
  const pts = JSON.stringify(ft.geometry).match(/-?\d+\.\d+,-?\d+\.\d+/g) ?? []
  if (!pts.length) return null
  let x = 0
  let y = 0
  for (const p of pts) {
    const [a, b] = p.split(',').map(Number)
    x += a!
    y += b!
  }
  return [x / pts.length, y / pts.length]
}

export function openLaharDraft(zone: Pick<Alert, 'riverId' | 'level' | 'kecamatanIds' | 'desaIds'>, lang: 'id' | 'en', regional?: string): void {
  const river = world.pack()?.rivers.find((r) => r.id === zone.riverId)
  if (!river) return
  const messages = {
    id: f(MSG.find((m) => m.key === 'idL')!.text, { r: river.name }),
    en: f(MSG.find((m) => m.key === 'enL')!.text, { r: river.name }),
  }
  ui.set({ broadcastOpen: true, draft: {
    level: zone.level, message: messages[lang] + (regional ? `\n\n${regional}` : ''), channels: ['wa', 'sms'], areas: zone.kecamatanIds,
    lahar: { riverId: river.id, riverName: river.name, desaIds: zone.desaIds, message: messages },
  } })
}

export default function Lahar() {
  const { lang } = useT()
  const { pack } = useShell()
  const role = swRole(useSession().role)
  const lahar = pack?.scenario.lahar
  const volcano = pack?.landmarks.find((l) => l.id === lahar?.volcanoLandmarkId)
  const layerOn = useUi((s) => s.layers.lahar)
  const droughtOn = useUi((s) => s.layers.drought)
  const mm = useWorld((s) => slopeRain(s, volcano?.coord))
  const active = useWorld((s) => rows(s.alerts).filter((a) => a.variant === 'lahar' && a.status === 'aktif').map((a) => `${a.riverId}:${a.level}`).join(','), shallowEqual)
  // a lahar river can also be the scenario's flood river (Kali Code): its active flood warning is that river's state
  const flood = useWorld((s) => rows(s.alerts).filter((a) => a.kind === 'banjir' && !a.variant && a.status === 'aktif').map((a) => `${a.riverId}:${a.level}`).join(','), shallowEqual)
  const [geo, setGeo] = useState<RegionGeo | null>(null)
  const [msg, setMsg] = useState<(typeof MSG)[number]['key']>('jvK')
  useEffect(() => {
    if (!pack) return
    let alive = true
    loadRegionGeo(pack.id, { desa: false }).then((g) => alive && setGeo(g), () => {})
    return () => {
      alive = false
    }
  }, [pack])
  const levels = useMemo(() => new Map(active ? active.split(',').map((x) => { const [r = '', l = '0'] = x.split(':'); return [r, Number(l)] as const }) : []), [active])
  const floods = useMemo(() => new Map(flood ? flood.split(',').reverse().map((x) => { const [r = '', l = '0'] = x.split(':'); return [r, Number(l)] as const }) : []), [flood])
  if (!pack || !lahar) return null
  const L = (k: keyof typeof T) => T[k][lang]
  const vName = volcano?.name ?? 'Merapi'
  const rivers = lahar.riverIds.map((id) => ({ id, name: pack.rivers.find((r) => r.id === id)?.name ?? id }))
  const hasDrought = !!geo?.hazards.drought?.features.length
  const fly = (c: [number, number] | null | undefined, z: number) => {
    if (!c) return
    revealMap()
    withMap((h) => h.flyTo(c, z))
  }
  const cur = MSG.find((m) => m.key === msg)!
  const river0 = rivers.find((r) => levels.has(r.id) && laharZone(r.id)) ?? rivers.find((r) => laharZone(r.id)) ?? rivers[0]!
  const text = f(cur.text, { r: river0.name })
  const useIt = () => {
    const zone = laharZone(river0.id)
    if (!zone) return
    const level = (levels.get(river0.id) as Alert['level'] | undefined) ?? zone.level
    openLaharDraft({ ...zone, level }, lang, cur.jv ? text : undefined)
  }
  return (
    <section className="dk-sg-card dk-sg-lahar" aria-labelledby="sw-lahar" data-sw="lahar">
      <h3 className="dk-sg-h" id="sw-lahar">
        <Icon name="alert" size={16} />
        {f(L('title'), { v: vName })}
      </h3>
      <p className="dk-sg-muted">{f(L('lead'), { v: vName })}</p>
      <p className="dk-sg-lahar-rain" data-sw="lahar-rain">
        <Icon name="rain" size={14} />
        {mm ? f(L('rain'), { v: vName, mm: nf(mm, lang) }) : f(L('noRain'), { v: vName })}
      </p>
      <ul className="dk-sg-lahar-rivers">
        {rivers.map((r) => {
          const lv = levels.get(r.id)
          const fl = floods.get(r.id)
          const state = lv ? f(L('alert'), { l: lv }) : fl ? f(L('flood'), { l: fl }) : mm >= 20 ? L('watch') : L('calm')
          return (
            <li key={r.id} className={lv || fl ? 'is-alert' : ''} data-river={r.id}>
              <span className="dk-sg-lahar-name">{r.name}</span>
              <span className="dk-sg-lahar-st">{state}</span>
              <button type="button" className="dk-sg-link dk-sg-linkbtn" onClick={() => fly(centreOf(geo, r.id), 11.4)} disabled={!centreOf(geo, r.id)} aria-label={f(L('showRiver'), { r: r.name })}>
                <Icon name="map" size={14} />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="dk-sg-lahar-acts">
        <Button size="sm" variant={layerOn ? 'secondary' : 'ghost'} icon={layerOn ? 'check' : 'layers'} aria-pressed={layerOn} onClick={() => ui.layer('lahar', !layerOn)} data-sw="lahar-layer">
          {L('layer')}
        </Button>
        {volcano && (
          <Button size="sm" variant="ghost" icon="pin" onClick={() => fly(volcano.coord, 11)}>
            {f(L('volcano'), { v: vName })}
          </Button>
        )}
        {hasDrought && (
          <Button size="sm" variant={droughtOn ? 'secondary' : 'ghost'} icon={droughtOn ? 'check' : 'sun'} aria-pressed={droughtOn} onClick={() => ui.layer('drought', !droughtOn)} data-sw="drought-layer">
            {L('drought')}
          </Button>
        )}
      </div>
      <p className="dk-sg-fine">{L('note')}</p>
      <div className="dk-sg-lahar-msg">
        <p className="dk-sg-lahar-k">{L('msgs')}</p>
        <div className="dk-sg-lahar-tabs" role="group" aria-label={L('msgs')}>
          {MSG.map((m) => (
            <button key={m.key} type="button" aria-pressed={msg === m.key} onClick={() => setMsg(m.key)} data-msg={m.key}>
              {L(m.key)}
              {m.jv && <small> · {L('sample')}</small>}
            </button>
          ))}
        </div>
        <blockquote lang={cur.jv ? 'jv' : cur.key === 'enL' ? 'en' : 'id'} data-sw="lahar-text">
          {text}
        </blockquote>
        {cur.jv && <p className="dk-sg-fine">{L('sampleNote')}</p>}
        {canSend(role) && (
          <Button size="sm" variant="secondary" icon="send" onClick={useIt} data-sw="lahar-use">
            {L('use')}
          </Button>
        )}
      </div>
    </section>
  )
}

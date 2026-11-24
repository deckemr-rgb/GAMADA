/**
 * KecDrawer — one kecamatan: 12-month index (TrendChart vs the kabupaten, markers for flood / programme / harvest
 * events), the sector mix, today's economic events, its markets (→ Sinyal Pasar ?focus=<market>:<commodity>) and
 * "Jelaskan" (Tanya ekonom). A hidden kecamatan (< 10 businesses) shows the hatch and the anonymity text only.
 * Tahap 13: a kecamatan under an active flood alert shows the field photo of its harvest at risk (SimPhoto, AI
 * illustration labelled SIMULASI; this drawer is a lazy chunk, so the photo never loads on a first visit).
 */
import { useMemo } from 'react'
import AppLink from '../../components/AppLink'
import { DEMO_READY } from '../registry'
import { demoHref } from '../../demo-kit/shell'
import { Button, Drawer } from '../../demo-kit/ui'
import { SimPhoto } from '../../demo-kit/media/SimPhoto'
import { TrendChart, type ChartMarker } from '../../demo-kit/viz'
import { currentRegion, rows, useClock, useSession, useWorld, world } from '../../demo-kit/world'
import { econEvents, econFrame, econSectors, econSeries, priceBoard } from '../../demo-kit/world/pasar-daerah'
import { usePdStrings } from '../../demo-kit/i18n/pd'
import { HatchBars } from './bars'
import { areaWord, monthLabel, monthShort, nf, rpShort, sgn, useT } from './strings'
import type { View } from './types'
import { kecLabel, kecLabelEn, kecWord } from '../../demo-kit/docs/units'

const S = {
  id: { eyebrow: 'Kecamatan', idx: 'Indeks', d: 'vs bulan lalu', omzet: 'Omzet UMKM', biz: 'Usaha', trend: 'Indeks 12 bulan', kab: (a: string) => `${a[0]!.toUpperCase()}${a.slice(1)}`, sectors: 'Komposisi sektor', events: 'Kejadian hari ini', noEv: 'Belum ada kejadian ekonomi di kecamatan ini hari ini.', markets: 'Pasar di kecamatan ini', noMk: 'Tidak ada pasar terdata di kecamatan ini.', spSoon: 'Sinyal Pasar', explain: 'Jelaskan dengan AI', hidden: 'Kecamatan ini memiliki kurang dari 10 usaha terdaftar. Indeks, omzet, dan sektornya tidak ditampilkan di layar, briefing, maupun jawaban AI.', ask: (k: string) => `Jelaskan kecamatan ${k}`, src: 'Data simulasi · indeks dari omzet usaha terdaftar', photo: (k: string) => `Foto lapangan: sawah siap panen di ${k} yang kini masuk peringatan banjir. Panen yang tertunda menekan omzet bulan ini. Ilustrasi, simulasi.`, photoAlt: (k: string) => `Sawah menguning siap panen di ${k} (ilustrasi, simulasi)`, photoU: (k: string) => `Foto lapangan: warung di ${k} yang kini masuk peringatan banjir; usaha di bantaran tutup sementara dan omzet bulan ini tertekan. Ilustrasi, simulasi.`, photoAltU: (k: string) => `Warung kelontong di ${k} (ilustrasi, simulasi)`, lender: 'Untuk bank daerah dan koperasi', lenderBody: (d: string, n: string) => `Indeks omzet usaha di kecamatan ini bergerak ${d} poin vs bulan lalu; ${n}. Penurunan omzet adalah tanda awal untuk memantau cicilan debitur di sini (agregat, simulasi).`, loans: (n: number, v: string) => `${n} pinjaman modal kerja aktif dari lembaga mitra (${v}, Rapor Usaha)`, loansFew: 'kurang dari 3 pinjaman aktif dari lembaga mitra, jumlahnya disembunyikan agar debitur tidak terkenali' },
  en: { eyebrow: 'District', idx: 'Index', d: 'vs last month', omzet: 'MSME turnover', biz: 'Businesses', trend: '12-month index', kab: (a: string) => `${a[0]!.toUpperCase()}${a.slice(1)}`, sectors: 'Sector mix', events: 'Events today', noEv: 'No economic event in this district today.', markets: 'Markets in this district', noMk: 'No market recorded in this district.', spSoon: 'Sinyal Pasar', explain: 'Explain with AI', hidden: 'This district has fewer than 10 registered businesses. Its index, turnover and sectors are not shown on screen, in the briefing or in AI answers.', ask: (k: string) => `Explain the district ${k}`, src: 'Simulated data · index from registered business turnover', photo: (k: string) => `Field photo: ripe rice fields in ${k}, now under a flood warning. A delayed harvest weighs on this month's turnover. Illustration, simulated.`, photoAlt: (k: string) => `Ripe rice fields in ${k} (illustration, simulated)`, photoU: (k: string) => `Field photo: a small shop in ${k}, now under a flood warning; riverbank businesses close for a while and this month's turnover is squeezed. Illustration, simulated.`, photoAltU: (k: string) => `A small grocery shop in ${k} (illustration, simulated)`, lender: 'For regional banks and cooperatives', lenderBody: (d: string, n: string) => `The business turnover index of this district moved ${d} points vs last month; ${n}. A turnover drop is an early sign to watch borrowers’ instalments here (aggregate, simulated).`, loans: (n: number, v: string) => `${n} active working-capital loans from partner lenders (${v}, Rapor Usaha)`, loansFew: 'fewer than 3 active loans from partner lenders, the number is hidden so no borrower can be recognised' },
}
const TONE: Record<string, ChartMarker['tone']> = { banjir: 'warn', program: 'ok', panen: 'info' }

/** the offline / loading stand-in of the field photo: rice rows under a cloudy sky */
function FieldArt({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 160 90" role="img" aria-label={label} className="dk-ie-fieldart">
      <rect width="160" height="90" fill="var(--dk-s2)" />
      <path d="M0 48h160v42H0Z" fill="color-mix(in srgb, var(--dk-warn) 38%, var(--dk-s2))" />
      <path d="M0 58c40-6 120-6 160 0M0 70c40-7 120-7 160 0M0 82c40-8 120-8 160 0" fill="none" stroke="color-mix(in srgb, var(--dk-pos) 45%, var(--dk-s2))" strokeWidth="2" />
    </svg>
  )
}

export default function KecDrawer({ view, kecId, onClose }: { view: View; kecId: string; onClose: () => void }) {
  const { lang } = useT()
  const L = S[lang]
  const p = usePdStrings()
  const session = useSession()
  const now = useClock().minutes
  const ym = view.months[view.monthIdx]!
  const econ = useWorld((s) => s.econIndex)
  const name = useWorld((s) => s.region.kecamatan.find((k) => k.id === kecId)?.name ?? kecId)
  const urban = currentRegion()?.type === 'kota' || kecWord(name, kecId) === 'Kemantren'
  const place = lang === 'id' ? kecLabel(name, kecId) : kecLabelEn(name, kecId)
  const regionName = useWorld((s) => s.region.name)
  const frame = useWorld((s) => econFrame(s, ym))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const series = useMemo(() => econSeries(world.get(), kecId), [econ, kecId])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const kab = useMemo(() => econSeries(world.get(), null), [econ])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sectors = useMemo(() => econSectors(world.get(), ym, kecId), [econ, ym, kecId])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const events = useMemo(() => econEvents(world.get(), now).filter((e) => e.kecId === kecId), [econ, now, kecId])
  const markets = useWorld((s) => s.markets)
  const prices = useWorld((s) => s.prices)
  const mk = useMemo(() => {
    const s = world.get()
    return rows(markets)
      .filter((m) => m.kecamatanId === kecId)
      .map((m) => {
        const top = priceBoard(s, now, { market: m.id })[0]
        const c = top ? s.region.commodities.find((x) => x.id === top.commodityId) : undefined
        return { id: m.id, name: m.name, focus: top ? `${m.id}:${top.commodityId}` : m.id, commodity: c?.name, weekPct: top?.weekPct ?? 0 }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markets, prices, kecId, Math.floor(now / 60)])
  const flooded = useWorld((s) => rows(s.alerts).some((a) => a.kind === 'banjir' && a.status === 'aktif' && a.kecamatanIds.includes(kecId)))
  const hidden = series.hidden || frame.hidden.includes(kecId)
  const idx = frame.values[kecId] ?? null
  const delta = frame.rank.find((r) => r.kecId === kecId)?.delta ?? 0
  const cell = world.get().econIndex.byId[`${kecId}:${ym}`]
  // approved working-capital loans to businesses of this kecamatan (aggregate; < 3 is hidden like the < 10 rule)
  const loans = useWorld((s) => {
    let n = 0
    let v = 0
    for (const id of s.loanApps?.ids ?? []) {
      const l = s.loanApps.byId[id]!
      if (l.status !== 'disetujui' || s.businesses.byId[l.businessId]?.kecamatanId !== kecId) continue
      n++
      v += l.decidedAmount ?? l.amount
    }
    return `${n}:${v}`
  })
  const [loanN, loanV] = loans.split(':').map(Number) as [number, number]
  const keep = () => (new URLSearchParams(window.location.search).get('controls') === 'all' ? '&controls=all' : '')

  return (
    <Drawer open onClose={onClose} title={kecLabel(name)} eyebrow={`${lang === 'id' ? kecWord(name) : L.eyebrow} · ${monthLabel(lang, ym)}`} width={480} className="dk-ie-ov">
      <div className="dk-ie-drawer" data-ie="drawer" data-kec={kecId}>
        {hidden ? (
          <div className="dk-ie-hidbox" data-ie="drawer-hidden">
            <span className="dk-ie-hatch is-box" aria-hidden="true" />
            <p><b>{p.anonHidden}.</b> {L.hidden}</p>
          </div>
        ) : (
          <>
            {flooded && (
              <figure className="dk-ie-fieldphoto" data-ie="drawer-photo">
                {/* Tahap 14: a city unit (a kota pack, DIY's Kota Yogyakarta) has no rice fields: a shop on the bank instead */}
                <SimPhoto id={urban ? 'tk-warung-etalase' : 'ie-panen-padi'} aspect={16 / 9} sizes="(max-width: 640px) 92vw, 440px" alt={(urban ? L.photoAltU : L.photoAlt)(place)} fallback={<FieldArt label={(urban ? L.photoAltU : L.photoAlt)(place)} />} />
                <figcaption>{(urban ? L.photoU : L.photo)(place)}</figcaption>
              </figure>
            )}
            <dl className="dk-ie-stats">
              <div><dt>{L.idx}</dt><dd className="dk-num" data-ie="drawer-index">{idx != null ? nf(lang, idx, 1) : '–'}</dd></div>
              <div><dt>{L.d}</dt><dd className="dk-num">{sgn(lang, delta)}</dd></div>
              <div><dt>{L.omzet}</dt><dd className="dk-num">{cell ? rpShort(lang, cell.omzet) : '–'}</dd></div>
              <div><dt>{L.biz}</dt><dd className="dk-num">{cell ? nf(lang, cell.businesses) : '–'}</dd></div>
            </dl>
            <p className="dk-ie-muted dk-ie-lender" data-ie="drawer-lender">
              <b>{L.lender}:</b> {L.lenderBody(sgn(lang, delta), loanN >= 3 ? L.loans(loanN, rpShort(lang, loanV)) : L.loansFew)}
            </p>
            <TrendChart
              title={L.trend}
              unit={lang === 'id' ? 'indeks, 100 = rata-rata 12 bulan' : 'index, 100 = 12-month mean'}
              source={L.src}
              x={view.months.map((m) => monthShort(lang, m))}
              series={[
                { id: 'kec', label: kecLabel(name), values: series.points.map((x) => x.index ?? 0) },
                { id: 'kab', label: L.kab(areaWord(lang, regionName)), values: kab.points.map((x) => x.index ?? 0), dashed: true },
              ]}
              format={(v) => nf(lang, v, 1)}
              markers={series.markers.map((m) => ({ x: Math.max(0, view.months.indexOf(m.month)), label: m.label, tone: TONE[m.kind ?? ''] ?? 'neutral' }))}
              height={190}
            />
            <h3 className="dk-ie-h3">{L.sectors}</h3>
            <HatchBars lang={lang} title={L.sectors} anon={p.anonHidden} rows={sectors.map((r) => ({ key: r.key, label: r.label[lang], value: r.omzet, count: r.businesses, merged: r.merged }))} />
            <h3 className="dk-ie-h3">{L.events}</h3>
            {events.length ? (
              <ul className="dk-ie-evlist">
                {events.map((e) => (
                  <li key={`${e.at}:${e.month}`}>{e.reason[lang]} · {sgn(lang, e.delta)}</li>
                ))}
              </ul>
            ) : (
              <p className="dk-ie-muted">{L.noEv}</p>
            )}
            <h3 className="dk-ie-h3">{L.markets}</h3>
            {mk.length ? (
              <ul className="dk-ie-mklist">
                {mk.map((m) => (
                  <li key={m.id}>
                    {DEMO_READY['sinyal-pasar'] ? <AppLink to={demoHref('sinyal-pasar', session, m.focus) + keep()}>{m.name}</AppLink> : <span>{m.name}</span>}
                    {m.commodity && <small className="dk-ie-muted"> · {m.commodity[lang]} {sgn(lang, m.weekPct)}% {lang === 'id' ? '7 hari' : '7 days'}</small>}
                  </li>
                ))}
                {!DEMO_READY['sinyal-pasar'] && <li className="dk-ie-muted">{L.spSoon}</li>}
              </ul>
            ) : (
              <p className="dk-ie-muted">{L.noMk}</p>
            )}
            <Button size="sm" variant="secondary" icon="spark" onClick={() => { onClose(); view.ask(L.ask(name)) }} data-ie="drawer-explain">
              {L.explain}
            </Button>
          </>
        )}
      </div>
    </Drawer>
  )
}

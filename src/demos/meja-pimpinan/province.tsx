/**
 * meja-pimpinan/province.tsx — Tahap 14 (spec §9.1, docs/build/tahap14-contract.md): the PROVINCE view of Meja
 * Pimpinan, a lazy chunk loaded only when the pack is `type: 'provinsi'` (DIY). Over the map it aggregates the
 * kabupaten/kota (complaints in 7 days, open tickets and those past SLA, active alerts) and drills down into one: the
 * map frames it (kit `kabupaten` layer focus), its busiest kapanewon/kemantren fly the map, and a routing line says who
 * handles what (provincial OPD for provincial matters; adminduk and licensing at the kabupaten/kota's own offices,
 * decision #38). Unit words and head titles come from region/gov.ts, never hard-coded.
 *
 * HONESTY (contract §5): officials are titles only; the Governor of DIY is a real person, so the only use of that title
 * is where the briefing goes ("Dikirim ke meja Gubernur", sentToDesk). All figures are simulated and say so.
 */
import { useState } from 'react'
import { useI18n, type Lang } from '../../lib/i18n'
import { useShell } from '../../demo-kit/shell'
import { Icon, IconButton } from '../../demo-kit/ui'
import { DAY_MIN, rows, shallowEqual, useWorld, type WorldState } from '../../demo-kit/world'
import { govShort, headTitle, kecamatanWord, OPD_HEAD, sentToDesk } from '../../demo-kit/region/gov'
import type { RegionPack } from '../../demo-kit/region/types'
import { useNow } from './data'
import { nf } from './strings'
import './province.css'

type Bi = { id: string; en: string }
const T = {
  title: { id: 'Ringkasan provinsi', en: 'Province summary' },
  sub: { id: 'aduan 7 hari · lewat SLA · simulasi', en: 'complaints 7 days · past SLA · simulated' },
  fold: { id: 'Ringkas', en: 'Fold' },
  unfold: { id: 'Ringkasan {n} kabupaten/kota', en: 'Summary of {n} regencies/cities' },
  c7: { id: 'aduan 7 hari', en: 'complaints, 7 days' },
  open: { id: 'tiket terbuka', en: 'open tickets' },
  late: { id: 'lewat SLA', en: 'past SLA' },
  alerts: { id: 'peringatan aktif', en: 'active alerts' },
  back: { id: 'Seluruh {r}', en: 'All of {r}' },
  units: { id: '{n} {w}', en: '{n} {w}' },
  busiest: { id: 'Aduan terbanyak 7 hari', en: 'Most complaints, 7 days' },
  none: { id: 'Belum ada aduan 7 hari terakhir.', en: 'No complaints in the last 7 days.' },
  showOnMap: { id: 'Tampilkan {k} di peta', en: 'Show {k} on the map' },
  route: { id: 'Jalur instruksi', en: 'Instruction route' },
  routeProv: { id: 'Urusan provinsi ({o}): OPD {g}, disetujui {h} atau {k}', en: 'Provincial matters ({o}): {g} agencies, approved by the {h} or a {k}' },
  routeKab: { id: 'Adminduk & perizinan: {o} {g}', en: 'Civil registry & licences: {o} of the {g}' },
  routeField: { id: 'Di lapangan: {h} dan lurah', en: 'On the ground: the {h} and the lurah' },
  briefNone: { id: 'Briefing untuk {h}; ringkasannya:', en: 'Briefing for the {h}; its summary:' },
  briefAt: { id: 'Briefing {t} untuk {h} · {d}', en: '{t} briefing for the {h} · {d}' },
  sim: { id: 'simulasi', en: 'simulated' },
} satisfies Record<string, Bi>
const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))

interface Agg {
  id: string
  c7: number
  open: number
  late: number
  alerts: number
}

/** per kabupaten/kota: complaints in 7 days, open tickets (and past SLA), active alerts touching its units */
function aggregate(s: WorldState, pack: RegionPack, now: number): Agg[] {
  const kabOf = new Map(pack.kecamatan.map((k) => [k.id, k.kabupatenId ?? '']))
  const out = new Map((pack.kabupaten ?? []).map((b) => [b.id, { id: b.id, c7: 0, open: 0, late: 0, alerts: 0 }]))
  for (const c of rows(s.complaints)) {
    if (c.at > now || c.at <= now - 7 * DAY_MIN) continue
    const a = out.get(kabOf.get(c.kecamatanId) ?? '')
    if (a) a.c7++
  }
  for (const t of rows(s.tickets)) {
    if (t.status === 'selesai' || t.createdAt > now) continue
    const a = out.get(kabOf.get(s.complaints.byId[t.complaintId]?.kecamatanId ?? '') ?? '')
    if (!a) continue
    a.open++
    if (t.slaDueAt < now) a.late++
  }
  for (const al of rows(s.alerts)) {
    if (al.status !== 'aktif' || al.at > now) continue
    for (const id of new Set(al.kecamatanIds.map((k) => kabOf.get(k) ?? ''))) {
      const a = out.get(id)
      if (a) a.alerts++
    }
  }
  return [...out.values()]
}

/** the busiest units of one kabupaten in 7 days */
function busiest(s: WorldState, pack: RegionPack, kabId: string, now: number): { id: string; name: string; n: number }[] {
  const n = new Map<string, number>()
  for (const c of rows(s.complaints)) if (c.at <= now && c.at > now - 7 * DAY_MIN) n.set(c.kecamatanId, (n.get(c.kecamatanId) ?? 0) + 1)
  return pack.kecamatan
    .filter((k) => k.kabupatenId === kabId && n.get(k.id))
    .map((k) => ({ id: k.id, name: k.name, n: n.get(k.id)! }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .slice(0, 3)
}

const latestBriefAt = (s: WorldState): number | null => {
  for (const id of s.briefings.ids) {
    const b = s.briefings.byId[id]
    if (b && b.at >= 0) return b.at
  }
  return null
}
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`

export default function Province({ focus, onFocus, onFly, phone }: { focus: string | null; onFocus: (id: string | null) => void; onFly: (kecamatanId: string, reveal?: boolean) => void; phone?: boolean }) {
  const { lang } = useI18n()
  const { pack } = useShell()
  const now = useNow(10)
  const aggs = useWorld((s) => (pack ? aggregate(s, pack, now) : []), (a, b) => a.length === b.length && a.every((x, i) => shallowEqual(x, b[i]!)))
  const top = useWorld((s) => (pack && focus ? busiest(s, pack, focus, now) : []), (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i]!.id && x.n === b[i]!.n))
  const briefAt = useWorld(latestBriefAt)
  const [folded, setFolded] = useState(false)
  if (!pack?.kabupaten?.length) return null
  const kab = focus ? pack.kabupaten.find((b) => b.id === focus) : undefined
  const head = headTitle(pack)[lang]
  const desk = sentToDesk(pack)[lang]
  const L = (k: keyof typeof T) => T[k][lang]

  const brief = (
    <p className="dk-mpv-brief" data-mpv="desk">
      <Icon name="send" size={13} />
      {briefAt !== null ? f(L('briefAt'), { t: hhmm(briefAt), h: head, d: desk.charAt(0).toLowerCase() + desk.slice(1) }) : `${f(L('briefNone'), { h: head })} ${desk}.`}
    </p>
  )

  if (folded && !phone)
    return (
      <button type="button" className="dk-mpv-chip" onClick={() => setFolded(false)} aria-expanded={false} data-mpv="unfold">
        <Icon name="grid" size={14} />
        {f(L('unfold'), { n: pack.kabupaten.length })}
      </button>
    )
  return (
    <section className={`dk-mpv${phone ? ' is-phone' : ''}`} aria-label={L('title')} data-mpv="province">
      {!phone && <IconButton className="dk-mpv-x" icon="minus" size="sm" label={L('fold')} onClick={() => setFolded(true)} aria-expanded />}
      {kab ? (
        <Drill pack={pack} kabId={kab.id} agg={aggs.find((a) => a.id === kab.id)} top={top} lang={lang} onBack={() => onFocus(null)} onFly={onFly} />
      ) : (
        <>
          <header className="dk-mpv-head">
            <strong>{L('title')}</strong>
            <span>{L('sub')}</span>
          </header>
          <ul className="dk-mpv-list">
            {pack.kabupaten.map((b) => {
              const a = aggs.find((x) => x.id === b.id)
              return (
                <li key={b.id}>
                  <button type="button" className="dk-mpv-row" onClick={() => onFocus(b.id)} data-kab={b.id}>
                    <span className="dk-mpv-name">{b.kind === 'kota' ? (lang === 'id' ? `Kota ${b.shortName}` : `${b.shortName} City`) : b.shortName}</span>
                    <span className="dk-mpv-nums dk-num">
                      <span title={L('c7')}>{nf(lang, a?.c7 ?? 0)}</span>
                      <span title={L('late')} className={a?.late ? 'is-late' : ''}>{nf(lang, a?.late ?? 0)}</span>
                      {a?.alerts ? <span className="dk-mpv-alert" title={L('alerts')}><Icon name="alert" size={12} />{nf(lang, a.alerts)}</span> : null}
                    </span>
                    <Icon name="chevronRight" size={14} />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {brief}
    </section>
  )
}

function Drill({ pack, kabId, agg, top, lang, onBack, onFly }: { pack: RegionPack; kabId: string; agg: Agg | undefined; top: { id: string; name: string; n: number }[]; lang: Lang; onBack: () => void; onFly: (id: string, reveal?: boolean) => void }) {
  const kab = pack.kabupaten!.find((b) => b.id === kabId)!
  const L = (k: keyof typeof T) => T[k][lang]
  const area = { name: kab.name, shortName: kab.shortName, type: kab.kind }
  const anyKec = pack.kecamatan.find((k) => k.kabupatenId === kabId)?.id
  const word = kecamatanWord(pack, anyKec)[lang]
  const units = pack.kecamatan.filter((k) => k.kabupatenId === kabId).length
  const prov = pack.opd.filter((o) => o.level === 'provinsi')
  const kabOpd = pack.opd.filter((o) => o.id === 'disdukcapil' || o.id === 'dpmptsp')
  const fieldHead = kab.terms.kecamatan === 'kemantren' ? (lang === 'id' ? 'mantri pamong praja' : 'Mantri Pamong Praja') : kab.terms.kecamatan === 'kapanewon' ? (lang === 'id' ? 'panewu' : 'Panewu') : lang === 'id' ? 'camat' : 'district head'
  return (
    <div className="dk-mpv-drill" data-mpv="drill" data-kab={kabId}>
      <button type="button" className="dk-mpv-back" onClick={onBack}>
        <Icon name="arrowLeft" size={14} />
        {f(L('back'), { r: pack.shortName })}
      </button>
      <header className="dk-mpv-head">
        <strong>{lang === 'en' ? (kab.kind === 'kota' ? `${kab.shortName} City` : `${kab.shortName} Regency`) : kab.name}</strong>
        <span>
          {govShort(area)[lang]} · {headTitle(area)[lang]} · {f(L('units'), { n: nf(lang, units), w: lang === 'id' ? word.toLowerCase() : word })}
        </span>
      </header>
      <ul className="dk-mpv-stats">
        <li>
          <b className="dk-num">{nf(lang, agg?.c7 ?? 0)}</b> {L('c7')}
        </li>
        <li>
          <b className="dk-num">{nf(lang, agg?.open ?? 0)}</b> {L('open')}
          {agg?.late ? <span className="is-late"> ({nf(lang, agg.late)} {L('late')})</span> : null}
        </li>
        <li>
          <b className="dk-num">{nf(lang, agg?.alerts ?? 0)}</b> {L('alerts')}
        </li>
      </ul>
      <p className="dk-mpv-k">{L('busiest')}</p>
      {top.length ? (
        <ul className="dk-mpv-units">
          {top.map((k) => (
            <li key={k.id}>
              <button type="button" onClick={() => onFly(k.id, true)} aria-label={f(L('showOnMap'), { k: `${word} ${k.name}` })} data-kec={k.id}>
                <span>
                  {word} {k.name}
                </span>
                <span className="dk-num">{nf(lang, k.n)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dk-mpv-none">{L('none')}</p>
      )}
      <p className="dk-mpv-k">{L('route')}</p>
      <ul className="dk-mpv-route">
        {prov.length > 0 && (
          <li>
            {f(L('routeProv'), {
              o: prov.filter((o) => ['bpbd', 'pupr', 'dinsos'].includes(o.id)).map((o) => o.short).join(', ') || prov[0]!.short,
              g: govShort(pack)[lang],
              h: headTitle(pack)[lang],
              k: lang === 'id' ? OPD_HEAD.id : OPD_HEAD.en.toLowerCase(),
            })}
          </li>
        )}
        {kabOpd.length > 0 && <li>{f(L('routeKab'), { o: kabOpd.map((o) => o.short.replace(/\s+kab\/kota$/i, '')).join(' & '), g: govShort(area)[lang] })}</li>}
        <li>{f(L('routeField'), { h: fieldHead })}</li>
      </ul>
    </div>
  )
}

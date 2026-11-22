/**
 * Compare drawer (lazy, preloaded on the "Bandingkan" intent): ≤ 3 offers side by side (unit prices, total, km,
 * available, lead days, badges, ScoreDial), `splitPlan` "Pakai usulan bagi pesanan" (covers every need item), then "Pilih <UMKM>" →
 * Ringkas → Pagu (MoneyInput, ≥ total) → Kirim ⇒ order.created (orderPayload; source katalog-lokal).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useShell } from '../../demo-kit/shell'
import { BizBadges, Button, Drawer, MoneyInput, Stepper } from '../../demo-kit/ui'
import { ScoreDial } from '../../demo-kit/viz'
import { emit, useWorld, type EventMap, type WorldState } from '../../demo-kit/world'
import { SCORE_BANDS, catalogShortlist, listingOf, needView, orderPayload } from '../../demo-kit/world/pasar-daerah'
import { useI18n } from '../../lib/i18n'
import { SLUG, bizName, nf, rp, shownName, splitByBiz, splitPlan, unitOf } from './model'
import { SimPhoto } from '../../demo-kit/media/SimPhoto'

/** the storefront photo of an offer: the first offered category with a photo (AI illustration, labelled SIMULASI by
 *  SimPhoto; an id the manifest lacks shows the plain tile). The drawer opens on a press, so photos stay 0 KB on first load. */
const PHOTO: Record<string, string> = {
  'karung-pasir': 'kl-karung-pasir',
  terpal: 'kl-terpal',
  pompa: 'kl-pompa-air',
  'makanan-ringan': 'tk-produk-keripik',
  konsumsi: 'tk-produk-keripik',
  suvenir: 'tk-produk-batik',
  kopi: 'tk-produk-kopi',
}

const C = {
  id: {
    title: 'Bandingkan penawaran',
    eyebrow: (code: string) => `Kebutuhan ${code}`,
    match: 'Kecocokan',
    km: 'Jarak',
    lines: 'Harga satuan',
    avail: 'Tersedia',
    lead: 'Perkiraan kirim',
    days: (n: number) => `${n} hari`,
    total: 'Total',
    sim: 'simulasi',
    score: 'Skor Usaha',
    legend: 'Kecocokan = cakupan barang, jarak, skor usaha, pajak dan kapasitas. Skor Usaha dari Rapor Usaha (pembukuan Toko Autopilot, pajak Pajak Beres, verifikasi Kenal Mitra), per tutup buku bulan lalu. Semua simulasi.',
    pick: (n: string) => `Pilih ${n}`,
    short: 'stok kurang dari permintaan',
    split: 'Usulan bagi pesanan',
    splitBtn: 'Pakai usulan bagi pesanan',
    splitNone: (items: string) => `Belum tercukupi UMKM lokal terverifikasi: ${items}. Sisa ini dipesan terpisah, di luar usulan ini.`,
    steps: ['Ringkas', 'Pagu', 'Kirim'],
    stepsLabel: 'Langkah pesanan',
    change: 'Ubah pilihan',
    next: 'Lanjut',
    back: 'Kembali',
    pagu: 'Pagu anggaran (simulasi)',
    paguHint: (h: string) => `Acuan: ${h}`,
    paguLow: (t: string) => `Pagu harus ≥ total pesanan ${t}.`,
    send: 'Kirim pesanan',
    sending: 'Mengirim…',
    decide: 'Keputusan tetap pada pejabat pengadaan. Katalog Lokal melengkapi katalog elektronik nasional, tidak menggantikannya. Harga simulasi.',
    to: 'ke',
    photo: (item: string, biz: string) => `Foto etalase ${biz}: ${item} (ilustrasi AI, simulasi)`,
    noPhoto: (item: string, biz: string) => `${biz} belum mengunggah foto ${item.toLowerCase()}`,
  },
  en: {
    title: 'Compare the offers',
    eyebrow: (code: string) => `Need ${code}`,
    match: 'Match',
    km: 'Distance',
    lines: 'Unit price',
    avail: 'Available',
    lead: 'Estimated delivery',
    days: (n: number) => `${n} day${n === 1 ? '' : 's'}`,
    total: 'Total',
    sim: 'simulated',
    score: 'Business Score',
    legend: 'Match = item coverage, distance, business score, tax and capacity. Business Score from Rapor Usaha (Toko Autopilot books, Pajak Beres tax, Kenal Mitra checks), as of last month’s book close. All simulated.',
    pick: (n: string) => `Pick ${n}`,
    short: 'stock below the request',
    split: 'Split suggestion',
    splitBtn: 'Use the split suggestion',
    splitNone: (items: string) => `Not covered by verified local SMEs: ${items}. Order the rest separately, outside this suggestion.`,
    steps: ['Summary', 'Budget', 'Send'],
    stepsLabel: 'Order steps',
    change: 'Change the pick',
    next: 'Next',
    back: 'Back',
    pagu: 'Budget ceiling (simulated)',
    paguHint: (h: string) => `Reference: ${h}`,
    paguLow: (t: string) => `The budget must be ≥ the order total ${t}.`,
    send: 'Send the order',
    sending: 'Sending…',
    decide: 'The procurement official decides. Katalog Lokal complements the national e-catalogue, never replaces it. Simulated prices.',
    to: 'to',
    photo: (item: string, biz: string) => `${biz} storefront photo: ${item} (AI illustration, simulated)`,
    noPhoto: (item: string, biz: string) => `${biz} has not uploaded a photo of the ${item.toLowerCase()} yet`,
  },
}
const whole = (s: WorldState) => s
type Plan = EventMap['order.created'][]

export default function Compare({ needId, picks, onClose, onOrdered }: { needId: string; picks: readonly string[]; onClose: () => void; onOrdered: (ids: string[], bizId: string) => void }) {
  const { lang } = useI18n()
  const L = C[lang]
  const shell = useShell()
  const s = useWorld(whole)
  const v = needView(s, needId)
  const top = catalogShortlist(s, needId).top
  const cards = picks.map((id) => top.find((c) => c.business.id === id)).filter((c): c is NonNullable<typeof c> => !!c)
  const split = useMemo(() => splitPlan(s, needId), [s, needId])
  const [choice, setChoice] = useState<'split' | string | null>(null)
  const [step, setStep] = useState(0)
  const [pagu, setPagu] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const sent = useRef(false)
  const { markMission } = shell
  const two = cards.length >= 2
  useEffect(() => {
    if (two) markMission('banding')
  }, [two, markMission])

  const plan: Plan = useMemo(() => {
    if (!choice) return []
    if (choice !== 'split') {
      const p = orderPayload(s, needId, choice)
      return p ? [p] : []
    }
    if (!split) return []
    /* one order per UMKM of the split, each with only the items (and quantities) the suggestion gives it */
    const out: Plan = []
    for (const { bizId, lines: mine } of splitByBiz(split.lines)) {
      const p = orderPayload(s, needId, bizId)
      if (!p) return []
      const items = p.items.flatMap((i) => mine.filter((l) => l.category === i.category).map((l) => ({ ...i, qty: l.qty }))).filter((i) => i.qty > 0)
      if (items.length) out.push({ ...p, items })
    }
    return out
  }, [choice, s, needId, split])
  const total = plan.reduce((a, p) => a + p.items.reduce((x, i) => x + i.qty * i.price, 0), 0)
  const ref0 = v?.need.budget ?? v?.hps ?? null
  useEffect(() => {
    if (choice) setPagu(ref0 ?? Math.ceil(total / 1e6) * 1e6)
  }, [choice]) // eslint-disable-line react-hooks/exhaustive-deps
  const low = pagu === null || pagu < total

  const send = () => {
    if (sent.current || low || !plan.length) return
    sent.current = true
    setBusy(true)
    const ids = plan.map((p) => emit('order.created', p, SLUG).payload.id).filter((x): x is string => !!x)
    // the SME side opens on the demo's own shop when the plan includes it (a split), else on the first UMKM
    onOrdered(ids, (plan.find((p) => p.businessId === s.meta.shopId) ?? plan[0]!).businessId)
  }
  if (!v) return null
  const lead = (bizId: string, cats: string[]) => Math.max(1, ...cats.map((c) => listingOf(s, bizId, c).leadDays))

  return (
    <Drawer open onClose={onClose} title={L.title} eyebrow={L.eyebrow(v.need.code)} width={760} className="dk-kl-cmp-ov">
      <div className="dk-kl-cmp" data-kl="compare-drawer" data-n={cards.length}>
        {!choice ? (
          <>
            <div className="dk-kl-cmp-cols">
              {cards.map((c, ci) => {
                const short = c.offer.lines.some((l) => l.qtyAvailable < l.qty)
                const pl = c.offer.lines.find((l) => PHOTO[l.category])
                // one illustration per item: a second shop offering the same item shows the plain tile ("no storefront
                // photo yet") rather than the same picture twice, which would read as copied evidence
                const dup = !!pl && cards.slice(0, ci).some((o) => o.offer.lines.find((l) => PHOTO[l.category])?.category === pl.category)
                const alt = pl ? (dup ? L.noPhoto(pl.name[lang], shownName(s, c.business)) : L.photo(pl.name[lang], shownName(s, c.business))) : ''
                return (
                  <section key={c.business.id} className="dk-kl-cmp-col" data-kl-offer={c.business.id}>
                    {pl && dup && (
                      <div className="dk-kl-cmp-photo dk-kl-cmp-phfb is-none" role="img" aria-label={alt}>
                        <span aria-hidden="true">{alt}</span>
                      </div>
                    )}
                    {pl && !dup && (
                      <SimPhoto
                        id={PHOTO[pl.category]!}
                        alt={alt}
                        aspect={16 / 9}
                        sizes="(max-width: 640px) 92vw, 240px"
                        className="dk-kl-cmp-photo"
                        fallback={
                          <div className="dk-kl-cmp-phfb" role="img" aria-label={alt}>
                            <span aria-hidden="true">{pl.name[lang]}</span>
                          </div>
                        }
                      />
                    )}
                    <header>
                      <h3>{shownName(s, c.business)}</h3>
                      <ScoreDial value={c.badges.score ?? 0} bands={SCORE_BANDS} label={{ id: C.id.score, en: C.en.score }} size="sm" />
                    </header>
                    <BizBadges badges={c.badges} bizId={c.business.id} />
                    <dl>
                      <div>
                        <dt>{L.match}</dt>
                        <dd className="dk-num">{Math.round(c.score * 100)}%</dd>
                      </div>
                      <div>
                        <dt>{L.km}</dt>
                        <dd className="dk-num">{nf(lang, c.km, 1)} km</dd>
                      </div>
                      {c.offer.lines.map((l) => (
                        <div key={l.category}>
                          <dt>
                            {L.lines} · {l.name[lang]}
                          </dt>
                          <dd className="dk-num">
                            {rp(l.unitPrice)} × {nf(lang, l.qty)}
                          </dd>
                        </div>
                      ))}
                      <div>
                        <dt>{L.avail}</dt>
                        <dd className={`dk-num${short ? ' is-short' : ''}`}>
                          {c.offer.lines.map((l) => `${nf(lang, l.qtyAvailable)} ${unitOf(lang, l.unit, l.qtyAvailable, l.category)}`).join(' · ')}
                          {short && <small> ({L.short})</small>}
                        </dd>
                      </div>
                      <div>
                        <dt>{L.lead}</dt>
                        <dd>{L.days(lead(c.business.id, c.offer.lines.map((l) => l.category)))}</dd>
                      </div>
                      <div>
                        <dt>{L.total}</dt>
                        <dd className="dk-num" data-kl="cmp-total">
                          <b>{rp(c.offer.total)}</b> <span className="dk-kl-sim">{L.sim}</span>
                        </dd>
                      </div>
                    </dl>
                    <Button variant="primary" onClick={() => setChoice(c.business.id)} data-kl="choose">
                      {L.pick(shownName(s, c.business))}
                    </Button>
                  </section>
                )
              })}
            </div>
            <p className="dk-kl-muted dk-kl-cmp-legend" data-kl="cmp-legend">{L.legend}</p>
            {split && (
              <div className="dk-kl-split" data-kl="split">
                <b>{L.split}</b>
                <span>{splitByBiz(split.lines).map((g) => `${bizName(s, g.bizId)}: ${g.lines.map((x) => `${x.name[lang]} ${nf(lang, x.qty)}`).join(', ')}`).join(' + ')}</span>
                {split.missing.length > 0 && <small data-kl="split-missing">{L.splitNone(split.missing.map((m) => `${m.name[lang]} ${nf(lang, m.qty)} ${unitOf(lang, m.unit, m.qty, m.category)}`).join(', '))}</small>}
                <Button size="sm" variant="secondary" onClick={() => setChoice('split')} data-kl="split-use">
                  {L.splitBtn}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="dk-kl-order" data-kl="order-steps" data-step={step}>
            <Stepper steps={L.steps} current={step} label={L.stepsLabel} />
            {step === 0 && (
              <ul className="dk-kl-sum">
                {plan.map((p) => (
                  <li key={p.businessId}>
                    <b>{bizName(s, p.businessId)}</b>
                    {p.items.map((i) => (
                      <span key={i.category} className="dk-num">
                        {i.name[lang]} · {nf(lang, i.qty)} {unitOf(lang, i.unit, i.qty, i.category)} × {rp(i.price)} = {rp(i.qty * i.price)}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            )}
            {step === 1 && (
              <label className="dk-kl-pagu">
                <span>{L.pagu}</span>
                <MoneyInput value={pagu} onChange={setPagu} aria-describedby="kl-pagu-why" data-kl="pagu" />
                {ref0 !== null && <span className="dk-kl-muted">{L.paguHint(rp(ref0))}</span>}
              </label>
            )}
            {step === 2 && <p className="dk-kl-muted">{L.decide}</p>}
            <p className="dk-kl-total">
              {L.total} <b className="dk-num" data-kl="plan-total">{rp(total)}</b> <span className="dk-kl-sim">{L.sim}</span>
            </p>
            {low && step >= 1 && (
              <p id="kl-pagu-why" className="dk-kl-why">
                {L.paguLow(rp(total))}
              </p>
            )}
            <div className="dk-kl-compose-act">
              <Button variant="ghost" onClick={() => (step ? setStep(step - 1) : setChoice(null))}>
                {step ? L.back : L.change}
              </Button>
              {step < 2 ? (
                <Button variant="primary" onClick={() => setStep(step + 1)} disabled={step === 1 && low} aria-describedby={step === 1 && low ? 'kl-pagu-why' : undefined} data-kl="next">
                  {L.next}
                </Button>
              ) : (
                <Button variant="primary" onClick={send} disabled={low || busy} busy={busy} aria-describedby={low ? 'kl-pagu-why' : undefined} data-kl="order">
                  {busy ? L.sending : L.send}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  )
}

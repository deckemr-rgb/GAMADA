/**
 * BankDrawer.tsx (lazy) — one application as the cooperative's analyst sees it: the request (amount, tenor, rate,
 * cicilan = the owner's simulation), the score now vs at application, the recommendation (`loanAdvice`, 3 reasons),
 * ONLY the consented scopes' data (others "Tidak dibagikan pemilik"), and the decision: "Setujui" (MoneyInput ≤
 * requested) ⇒ `loan.approved` + the approval stamp flying to the owner mirror · "Tolak" (3 reasons) ⇒
 * `loan.rejected` · "Minta verifikasi KYB" (unverified only) ⇒ `verification.requested`. "Ringkas pengajuan" opens
 * the AI brief (lazy). "Foto tempat usaha": the shop front the owner sent with the application (SimPhoto, AI
 * illustration with the SIMULASI chip and a time · place chip; a drawn shop front offline), checked against KYB.
 */
import { Suspense, lazy, useRef, useState } from 'react'
import { BizBadges, Button, Drawer, Icon, MoneyInput, Select, StatusChip, flyBetween } from '../../demo-kit/ui'
import { SimPhoto } from '../../demo-kit/media/SimPhoto'
import { DEMO_MOTION } from '../../lib/motion'
import { emit, useWorld, type Bi, type ConsentScope, type WorldState } from '../../demo-kit/world'
import { CONSENT_SCOPE, LOAN_STATUS, SCORE_BANDS, bandOf, badgesOf, installment, loanAdvice, loanOffer, netProfitAvg, omzetByMonth } from '../../demo-kit/world/pasar-daerah'
import { SCOPES } from './ConsentCard'
import { REC } from './Bank'
import { LENDER, SLUG, jt, monthShort, pctText, rateText, rp, timeText, uiStore } from './model'
import { useT } from './strings'
import { kecLabel } from '../../demo-kit/docs/units'

const loadBrief = () => import('./Brief')
const Brief = lazy(loadBrief)

const REASONS: Bi[] = [
  { id: 'Arus kas belum cukup untuk cicilan', en: 'Cash flow too thin for the instalment' },
  { id: 'Dokumen usaha belum lengkap (KYB)', en: 'Business documents incomplete (KYB)' },
  { id: 'Plafon melebihi kebijakan koperasi saat ini', en: 'Amount above the cooperative’s current policy' },
]

const S = {
  id: {
    eyebrow: (l: string) => `${l} · pengajuan modal kerja · simulasi`,
    req: 'Pengajuan',
    amount: 'Jumlah',
    tenor: 'Tenor',
    months: (n: number) => `${n} bulan`,
    rate: 'Bunga flat',
    inst: 'Cicilan per bulan',
    purpose: 'Tujuan',
    score: 'Skor sekarang',
    then: (n: number) => `saat diajukan ${n}`,
    data: 'Data yang dibagikan pemilik',
    notShared: 'Tidak dibagikan pemilik',
    revoked: 'Akses dicabut pemilik',
    noConsent: 'Tidak ada persetujuan berbagi data untuk pengajuan ini.',
    omzet: (list: string) => `Omzet: ${list}`,
    omzetAvg: (v: string) => `Omzet rata-rata 3 bulan ${v}`,
    laporan: (v: string) => `Laba bersih rata-rata Sep–Okt ${v}`,
    pajakOk: 'Pajak rapi di Pajak Beres',
    pajakNo: 'Pajak belum rapi',
    kybOk: 'Lolos verifikasi KYB',
    kybNo: 'Belum lolos verifikasi KYB',
    mutasi: (v: string) => `Arus masuk rekening rata-rata ${v}/bulan`,
    supplier: (p: string) => `${p} tagihan pemasok dibayar tepat waktu`,
    decide: 'Keputusan analis',
    approveAmt: 'Jumlah disetujui',
    approve: 'Setujui',
    reject: 'Tolak',
    reason: 'Alasan penolakan',
    kyb: 'Minta verifikasi KYB',
    kybSent: (code: string) => `Sudah diminta: ${code} diprioritaskan di Kenal Mitra`,
    kybQueued: (code: string) => `${code} antre di Kenal Mitra; permintaan koperasi menaikkan prioritasnya`,
    tooHigh: (v: string) => `Maksimal sejumlah pengajuan (${v})`,
    tooLow: 'Isi jumlah yang disetujui',
    brief: 'Ringkas pengajuan',
    stamp: 'DISETUJUI',
    decided: (st: string, t: string) => `${st} · ${t}`,
    approvedLine: (v: string, i: string) => `Disetujui ${v} · cicilan ${i}/bulan`,
    note: 'Disetujui analis kredit koperasi (simulasi)',
    fair: 'Nilai dari data usaha, bukan dari identitas pemilik. Keputusan tetap di koperasi.',
    photo: 'Foto tempat usaha',
    photoFrom: 'Dikirim pemilik bersama pengajuan',
    photoKyb: 'Lokasi cocok dengan verifikasi KYB di Kenal Mitra',
    photoNoKyb: 'Belum dicocokkan di lapangan: minta verifikasi KYB',
    photoAlt: (n: string) => `Foto depan tempat usaha ${n} (ilustrasi AI, simulasi)`,
    eff: (v: string) => `setara ±${v}/tahun efektif`,
    check: 'Cek silang data',
    gap: (o: string, m: string, x: string, per: string) => `Omzet rata-rata ${o} (${per}) jauh di atas arus masuk rekening ${m}/bulan (${x}×). Minta rekening koran 3 bulan atau penjelasan penjualan tunai sebelum memutus.`,
    gapOk: (o: string, m: string) => `Omzet rata-rata ${o} sejalan dengan arus masuk rekening ${m}/bulan.`,
    gapNo: 'Omzet dan arus rekening belum bisa dicek silang: salah satunya tidak dibagikan pemilik.',
    cond: 'Syarat persetujuan',
    condTax: 'Rapikan pajak di Pajak Beres (lapor dan bayar) sebelum pencairan',
    condBank: 'Lampirkan rekening koran 3 bulan yang menjelaskan selisih omzet',
    condCap: (v: string) => `Plafon dibatasi ${v} sesuai skor sekarang`,
    condKyb: 'Selesaikan verifikasi KYB di Kenal Mitra',
    slik: 'Sebelum memutus, analis tetap memeriksa SLIK OJK dan agunan di sistem koperasi sendiri; keduanya tidak terhubung di demo ini.',
  },
  en: {
    eyebrow: (l: string) => `${l} · working-capital application · simulated`,
    req: 'Application',
    amount: 'Amount',
    tenor: 'Tenor',
    months: (n: number) => `${n} months`,
    rate: 'Flat rate',
    inst: 'Monthly instalment',
    purpose: 'Purpose',
    score: 'Score now',
    then: (n: number) => `at application ${n}`,
    data: 'Data shared by the owner',
    notShared: 'Not shared by the owner',
    revoked: 'Access revoked by the owner',
    noConsent: 'No data-sharing consent for this application.',
    omzet: (list: string) => `Turnover: ${list}`,
    omzetAvg: (v: string) => `3-month average turnover ${v}`,
    laporan: (v: string) => `Average Sep–Oct net profit ${v}`,
    pajakOk: 'Tax in order in Pajak Beres',
    pajakNo: 'Tax not in order yet',
    kybOk: 'Passed the KYB check',
    kybNo: 'Has not passed the KYB check',
    mutasi: (v: string) => `Average account inflow ${v}/month`,
    supplier: (p: string) => `${p} of supplier bills paid on time`,
    decide: 'Analyst decision',
    approveAmt: 'Approved amount',
    approve: 'Approve',
    reject: 'Decline',
    reason: 'Reason for declining',
    kyb: 'Request a KYB check',
    kybSent: (code: string) => `Already requested: ${code} prioritised in Kenal Mitra`,
    kybQueued: (code: string) => `${code} is queued in Kenal Mitra; the cooperative's request raises its priority`,
    tooHigh: (v: string) => `At most the requested amount (${v})`,
    tooLow: 'Enter the approved amount',
    brief: 'Summarise the application',
    stamp: 'APPROVED',
    decided: (st: string, t: string) => `${st} · ${t}`,
    approvedLine: (v: string, i: string) => `Approved ${v} · instalment ${i}/month`,
    note: 'Approved by the cooperative credit analyst (simulated)',
    fair: 'Judged on business data, not on who the owner is. The cooperative decides.',
    photo: 'Business premises photo',
    photoFrom: 'Sent by the owner with the application',
    photoKyb: 'Location matches the KYB check in Kenal Mitra',
    photoNoKyb: 'Not checked on site yet: request a KYB check',
    photoAlt: (n: string) => `Front of ${n} (AI illustration, simulated)`,
    eff: (v: string) => `about ${v}/year effective`,
    check: 'Cross-check',
    gap: (o: string, m: string, x: string, per: string) => `Average turnover ${o} (${per}) is far above the account inflow of ${m}/month (${x}×). Ask for 3 months of bank statements or an explanation of cash sales before deciding.`,
    gapOk: (o: string, m: string) => `Average turnover ${o} is in line with the account inflow of ${m}/month.`,
    gapNo: 'Turnover and account inflow cannot be cross-checked yet: the owner did not share one of them.',
    cond: 'Conditions of approval',
    condTax: 'Put the tax in order in Pajak Beres (file and pay) before disbursement',
    condBank: 'Attach 3 months of bank statements that explain the turnover gap',
    condCap: (v: string) => `Limit capped at ${v} for the current score`,
    condKyb: 'Complete the KYB check in Kenal Mitra',
    slik: 'Before deciding, the analyst still checks SLIK OJK and the collateral in the cooperative’s own system; neither is connected in this demo.',
  },
}
type L = (typeof S)['id']

const viewSel = (loanId: string) => (s: WorldState) => {
  const loan = s.loanApps.byId[loanId] ?? null
  const b = loan ? (s.businesses.byId[loan.businessId] ?? null) : null
  return { loan, b, score: s.bizScores.byId[loan?.businessId ?? '']?.score ?? 0, consent: loan?.consentId ? (s.consents.byId[loan.consentId] ?? null) : null, sc: loan ? s.bizScores.byId[loan.businessId] : undefined }
}
const viewEq = (a: ReturnType<ReturnType<typeof viewSel>>, b: ReturnType<ReturnType<typeof viewSel>>) => a.loan === b.loan && a.b === b.b && a.score === b.score && a.consent === b.consent && a.sc === b.sc

export default function BankDrawer({ loanId }: { loanId: string }) {
  const { lang } = useT()
  const L = S[lang]
  const v = useWorld(viewSel(loanId), viewEq)
  const close = () => uiStore.set({ loan: null })
  return (
    <Drawer open={!!v.loan} onClose={close} title={v.b?.name ?? loanId} eyebrow={L.eyebrow(LENDER)} width={520} className="dk-ru-bdrawer">
      {v.loan && v.b && <Body L={L} lang={lang} loanId={loanId} />}
    </Drawer>
  )
}

function scopeText(s: WorldState, L: L, lang: 'id' | 'en', bizId: string, k: ConsentScope): string {
  const b = s.businesses.byId[bizId]!
  switch (k) {
    case 'omzet': {
      const om = omzetByMonth(s, bizId)
      const months = Object.keys(om).sort().filter((m) => m < s.day.slice(0, 7)).slice(-3)
      return months.length ? L.omzet(months.map((m) => `${monthShort(m, lang)} ${jt(om[m]!, lang)}`).join(' · ')) : L.omzetAvg(jt(b.monthlyRevenue, lang))
    }
    case 'laporan':
      return L.laporan(jt(netProfitAvg(s, bizId), lang))
    case 'pajak':
      return b.taxTidy ? L.pajakOk : L.pajakNo
    case 'kyb':
      return b.verified ? L.kybOk : L.kybNo
    case 'mutasi':
      return L.mutasi(jt(Math.round(b.monthlyRevenue * 0.96), lang))
    default:
      return L.supplier(pctText(s.bizScores.byId[bizId]?.factors.supplier ?? 0, lang))
  }
}

function Body({ L, lang, loanId }: { L: L; lang: 'id' | 'en'; loanId: string }) {
  const s = useWorld((x) => x)
  const loan = s.loanApps.byId[loanId]!
  const b = s.businesses.byId[loan.businessId]!
  const advice = loanAdvice(s, loanId)
  const consent = loan.consentId ? (s.consents.byId[loan.consentId] ?? null) : null
  const rate = loan.ratePct ?? loanOffer(s, b.id, 0).ratePct
  const inst = loan.installment ?? installment(loan.amount, rate, loan.tenorMonths)
  const openReq = s.verificationRequests.ids.map((id) => s.verificationRequests.byId[id]!).find((r) => r.kind === 'kyb' && r.subjectId === b.id && r.status !== 'selesai') ?? null
  const kybReq = !!openReq?.priority
  const [amt, setAmt] = useState<number | null>(loan.amount)
  const [why, setWhy] = useState(0)
  const [stamp, setStamp] = useState(false)
  const stampRef = useRef<HTMLSpanElement>(null)
  const [showBrief, setShowBrief] = useState(false)
  const scoreNow = advice?.scoreNow ?? loan.score
  const rec = advice ? REC[advice.rec]! : null
  const amtReason = amt === null || amt <= 0 ? L.tooLow : amt > loan.amount ? L.tooHigh(jt(loan.amount, lang)) : null
  const approve = () => {
    if (amtReason || amt === null) return
    emit('loan.approved', { loanId, amount: amt, note: { id: S.id.note, en: S.en.note } }, SLUG)
    setStamp(true)
    requestAnimationFrame(() => void flyBetween(stampRef.current, document.querySelector('[data-ru="mirror"]'), { duration: DEMO_MOTION['rapor-usaha'].stampFly }))
  }
  const decidedInst = loan.decidedAmount && loan.decidedAmount !== loan.amount ? installment(loan.decidedAmount, rate, loan.tenorMonths) : inst
  return (
    <div className="dk-ru-bd" data-ru="bank-drawer" data-loan={loanId}>
      <div className="dk-ru-bd-h">
        <BizBadges badges={badgesOf(s, b.id)} bizId={b.id} size="md" links />
        {loan.status === 'diajukan' && rec && <StatusChip label={rec[lang]} tone={rec.tone} />}
      </div>
      <dl className="dk-ru-dl is-grid">
        <div>
          <dt>{L.amount}</dt>
          <dd className="dk-num" data-ru="bd-amount">
            {rp(loan.amount, lang)}
          </dd>
        </div>
        <div>
          <dt>{L.tenor}</dt>
          <dd>{L.months(loan.tenorMonths)}</dd>
        </div>
        <div>
          <dt>{L.rate}</dt>
          <dd className="dk-num">
            {rateText(rate, lang)}/{lang === 'id' ? 'bln' : 'mo'} <small data-ru="bd-eff">· {L.eff(rateText(effRate(rate, loan.tenorMonths), lang))}</small>
          </dd>
        </div>
        <div>
          <dt>{L.inst}</dt>
          <dd className="dk-num" data-ru="bd-installment">
            {rp(inst, lang)}
          </dd>
        </div>
        <div>
          <dt>{L.score}</dt>
          <dd className="dk-num" data-ru="bd-score">
            {scoreNow} · {SCORE_BANDS[bandOf(scoreNow)]!.label[lang]}
            {scoreNow !== loan.score && <small> ({L.then(loan.score)})</small>}
          </dd>
        </div>
        {loan.purpose && (
          <div>
            <dt>{L.purpose}</dt>
            <dd>{loan.purpose[lang]}</dd>
          </div>
        )}
      </dl>
      {advice && (
        <ul className="dk-ru-reasons" aria-label={rec?.[lang]}>
          {advice.reasons.map((r) => (
            <li key={r.id}>{r[lang]}</li>
          ))}
        </ul>
      )}
      <section aria-labelledby="dk-ru-bd-data">
        <h3 id="dk-ru-bd-data">{L.data}</h3>
        {!consent && <p className="dk-ru-muted">{L.noConsent}</p>}
        <ul className="dk-ru-scopedata">
          {SCOPES.map((k) => {
            const shared = !!consent && consent.revokedAt === null && consent.scopes.includes(k)
            return (
              <li key={k} data-scope={k} data-shared={shared}>
                <b>{CONSENT_SCOPE[k][lang]}</b>
                <span className={shared ? '' : 'dk-ru-muted'}>{shared ? scopeText(s, L, lang, b.id, k) : consent?.revokedAt != null ? L.revoked : L.notShared}</span>
              </li>
            )
          })}
        </ul>
      </section>
      <CrossCheck s={s} L={L} lang={lang} bizId={b.id} scopes={consent && consent.revokedAt === null ? consent.scopes : []} rec={loan.status === 'diajukan' ? (advice?.rec ?? null) : null} amount={loan.amount} max={advice?.maxAmount ?? loan.amount} />
      <section aria-labelledby="dk-ru-bd-photo" className="dk-ru-bd-photo" data-ru="bd-photo">
        <h3 id="dk-ru-bd-photo">{L.photo}</h3>
        <SimPhoto
          id="ru-tempat-usaha"
          fallback={<ShopFront label={L.photoAlt(b.name)} />}
          alt={L.photoAlt(b.name)}
          aspect={16 / 10}
          exif={{ at: timeText(loan.at, lang), place: kecLabel(s.region.kecamatan.find((k) => k.id === b.kecamatanId)?.name ?? '', b.kecamatanId) }}
          sizes="(max-width: 640px) 92vw, 480px"
        />
        <p className="dk-ru-muted">
          {L.photoFrom} · <span className={b.verified ? 'dk-ru-photo-ok' : 'dk-ru-photo-warn'}>{b.verified ? L.photoKyb : L.photoNoKyb}</span>
        </p>
      </section>
      <section aria-labelledby="dk-ru-bd-dec" className="dk-ru-decide">
        <h3 id="dk-ru-bd-dec">{L.decide}</h3>
        {loan.status === 'diajukan' && <p className="dk-ru-fine" data-ru="bd-slik">{L.slik}</p>}
        {loan.status === 'diajukan' ? (
          <>
            <div className="dk-ru-row is-wrap">
              <label className="dk-ru-field">
                <span>{L.approveAmt}</span>
                <MoneyInput value={amt} onChange={setAmt} aria-label={L.approveAmt} data-ru="approve-amount" />
              </label>
              <Button variant="primary" icon="check" onClick={approve} disabled={!!amtReason} data-ru="approve-btn">
                {L.approve}
              </Button>
              {amtReason && <span className="dk-ru-reason">{amtReason}</span>}
            </div>
            <div className="dk-ru-row is-wrap">
              <label className="dk-ru-field">
                <span>{L.reason}</span>
                <Select value={String(why)} onChange={(e) => setWhy(Number(e.target.value))} options={REASONS.map((r, i) => ({ value: String(i), label: r[lang] }))} aria-label={L.reason} />
              </label>
              <Button variant="secondary" icon="close" onClick={() => emit('loan.rejected', { loanId, reason: REASONS[why]! }, SLUG)} data-ru="reject-btn">
                {L.reject}
              </Button>
            </div>
            {!b.verified && (
              <div className="dk-ru-row is-wrap">
                <Button variant="secondary" icon="shield" disabled={kybReq} onClick={() => emit('verification.requested', { kind: 'kyb', subjectKind: 'business', subjectId: b.id, requestedBy: LENDER, priority: true }, SLUG)} data-ru="kyb-btn">
                  {L.kyb}
                </Button>
                {kybReq ? <span className="dk-ru-reason">{L.kybSent(openReq!.code)}</span> : openReq && <span className="dk-ru-muted">{L.kybQueued(openReq.code)}</span>}
              </div>
            )}
          </>
        ) : (
          <p className="dk-num" data-ru="bd-decided">
            {L.decided(LOAN_STATUS[loan.status][lang], timeText(loan.decidedAt ?? loan.at, lang))}
            {loan.status === 'disetujui' ? ` · ${L.approvedLine(rp(loan.decidedAmount ?? loan.amount, lang), rp(decidedInst, lang))}` : loan.reason ? ` · ${loan.reason[lang]}` : ''}
          </p>
        )}
        {stamp && (
          <span ref={stampRef} className="dk-ru-stamp" aria-hidden="true">
            <Icon name="stamp" size={16} /> {L.stamp}
          </span>
        )}
      </section>
      <div className="dk-ru-row is-wrap">
        <Button variant="quiet" icon="spark" onClick={() => setShowBrief(true)} onPointerEnter={() => void loadBrief()} onFocus={() => void loadBrief()} data-ru="brief-btn">
          {L.brief}
        </Button>
      </div>
      {showBrief && (
        <Suspense fallback={null}>
          <Brief loanId={loanId} />
        </Suspense>
      )}
      <p className="dk-ru-fine">{L.fair}</p>
    </div>
  )
}

/** the effective annual rate of a flat monthly rate over `n` months (the instalment P/n + P·r as an annuity; bisection on
 *  the monthly IRR): 1 %/month flat over 12 months ≈ 23,7 %/year effective (≈ 21,5 % nominal) */
function effRate(flatPct: number, n: number): number {
  const inst = 1 / n + flatPct / 100
  const pv = (i: number) => (i === 0 ? inst * n : (inst * (1 - (1 + i) ** -n)) / i)
  let lo = 0
  let hi = 1
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (pv(mid) > 1) lo = mid
    else hi = mid
  }
  return Math.round(((1 + lo) ** 12 - 1) * 1000) / 10
}

/** "Cek silang data": the shared turnover against the shared account inflow (a ≥ 1,5× gap is flagged with what to ask
 *  for) and, for "setujui bersyarat", the actual conditions derived from the same facts */
function CrossCheck({ s, L, lang, bizId, scopes, rec, amount, max }: { s: WorldState; L: L; lang: 'id' | 'en'; bizId: string; scopes: readonly ConsentScope[]; rec: string | null; amount: number; max: number }) {
  const b = s.businesses.byId[bizId]!
  const om = omzetByMonth(s, bizId)
  const months = Object.keys(om).sort().filter((m) => m < s.day.slice(0, 7)).slice(-3)
  const omAvg = months.length ? months.reduce((a, m) => a + om[m]!, 0) / months.length : b.monthlyRevenue
  const inflow = Math.round(b.monthlyRevenue * 0.96)
  const both = scopes.includes('omzet') && scopes.includes('mutasi')
  const ratio = inflow > 0 ? omAvg / inflow : 0
  const gap = both && ratio >= 1.5
  const per = months.length ? `${monthShort(months[0]!, lang)}–${monthShort(months[months.length - 1]!, lang)}` : ''
  const conds: string[] = []
  if (rec === 'setujui-bersyarat' || rec === 'tinjau-manual') {
    if (!b.verified) conds.push(L.condKyb)
    if (!b.taxTidy) conds.push(L.condTax)
    if (gap) conds.push(L.condBank)
    if (max < amount) conds.push(L.condCap(jt(max, lang)))
  }
  return (
    <section aria-labelledby="dk-ru-bd-check" className="dk-ru-bd-check" data-ru="bd-check" data-gap={gap ? '1' : '0'}>
      <h3 id="dk-ru-bd-check">{L.check}</h3>
      <p className={gap ? 'dk-ru-photo-warn' : 'dk-ru-muted'}>
        {!both ? L.gapNo : gap ? L.gap(jt(omAvg, lang), jt(inflow, lang), ratio.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', { maximumFractionDigits: 1 }), per) : L.gapOk(jt(omAvg, lang), jt(inflow, lang))}
      </p>
      {conds.length > 0 && (
        <>
          <h4>{L.cond}</h4>
          <ul className="dk-ru-reasons" data-ru="bd-conds">
            {conds.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** the offline / loading stand-in of the premises photo: a drawn shop front with a rolling door, no sign */
function ShopFront({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label={label} className="dk-ru-shopart">
      <rect width="320" height="200" fill="#d9d4c7" />
      <rect y="150" width="320" height="50" fill="#9c9486" />
      <polygon points="40,52 280,52 300,70 20,70" fill="#8a5a3c" />
      <rect x="40" y="70" width="240" height="80" fill="#efe9dc" />
      <rect x="62" y="80" width="120" height="70" fill="#b8bcc0" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x="62" y={84 + i * 9.5} width="120" height="2" fill="#9aa0a6" />
      ))}
      <rect x="200" y="84" width="60" height="40" fill="#7c8f9c" />
      <rect x="200" y="128" width="60" height="22" fill="#6b5a4a" />
    </svg>
  )
}

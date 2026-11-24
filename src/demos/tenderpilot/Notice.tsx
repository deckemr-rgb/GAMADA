/**
 * Notice.tsx (lazy, "Lihat pengumuman" in Detail) — the tender as the vendor would find it on a procurement portal:
 * a scanned-looking announcement page (vector, so it stays sharp; contract §5: tender documents stay vector scans).
 * Everything on it comes from the same world tender the feed, the gauge and the bid use (code, OPD, items × HPS,
 * schedule, requirements). No emblem, no real stamp, the official by title only, "SPESIMEN · SIMULASI" across the
 * page, and a footer naming the (simulated) source.
 */
import { useMemo } from 'react'
import { Button, Modal } from '../../demo-kit/ui'
import { terbilang } from '../../demo-kit/i18n/terbilang'
import { useWorld, type WorldState } from '../../demo-kit/world'
import { requirementsFor } from '../../demo-kit/world/usaha-pintar'
import { useI18n } from '../../lib/i18n'
import { dateText, deadlineText, rp, type Lang } from './model'
import { kecLabel } from '../../demo-kit/docs/units'

const S = {
  id: {
    title: 'Pengumuman tender',
    meta: 'Tampilan pindaian pengumuman dari portal pengadaan daerah. Spesimen simulasi: tanpa lambang, tanpa stempel asli.',
    gov: (r: string) => `Pemerintah ${r} (SIMULASI)`,
    heading: (m: string) => `Pengumuman ${m}`,
    no: (code: string, opd: string, y: number) => `Nomor: ${code}/${opd}/${y}`,
    intro: (opd: string) => `${opd} mengumumkan paket pengadaan berikut kepada penyedia barang/jasa yang memenuhi syarat:`,
    pkg: 'Nama paket',
    loc: 'Lokasi pengiriman',
    hps: 'Nilai HPS',
    words: 'Terbilang',
    rupiah: 'rupiah',
    posted: 'Tayang',
    due: 'Batas pemasukan penawaran',
    method: 'Metode',
    kbli: 'KBLI',
    cols: ['No.', 'Uraian', 'Volume', 'Satuan', 'HPS satuan', 'Jumlah'],
    total: 'Total HPS',
    reqs: 'Persyaratan penyedia',
    noItems: 'Rincian barang ada di dokumen pemilihan.',
    place: (kec: string, date: string) => `${kecLabel(kec)}, ${date}`,
    official: 'Pejabat Pembuat Komitmen',
    sign: 'ttd. (spesimen)',
    nip: 'NIP. — (spesimen)',
    foot: (at: string) => `Sumber: portal pengadaan daerah (simulasi), diambil TenderPilot ${at}. Dokumen ini spesimen dan bukan pengumuman resmi.`,
    mark: 'SPESIMEN · SIMULASI',
    close: 'Tutup',
    methods: { tender: 'Tender', 'tender-cepat': 'Tender cepat', 'pengadaan-langsung': 'Pengadaan langsung', 'e-katalog': 'E-katalog', darurat: 'Pengadaan darurat' } as Record<string, string>,
  },
  en: {
    title: 'Tender notice',
    meta: 'A scanned view of the notice on the regional procurement portal. Simulated specimen: no emblem, no real stamp.',
    gov: (r: string) => `Government of ${r} (SIMULATED)`,
    heading: (m: string) => `${m} notice`,
    no: (code: string, opd: string, y: number) => `No.: ${code}/${opd}/${y}`,
    intro: (opd: string) => `${opd} announces the following procurement package to qualified suppliers of goods and services:`,
    pkg: 'Package',
    loc: 'Delivery location',
    hps: 'Owner estimate (HPS)',
    words: 'In words',
    rupiah: 'rupiah',
    posted: 'Posted',
    due: 'Bid deadline',
    method: 'Method',
    kbli: 'KBLI',
    cols: ['No.', 'Item', 'Qty', 'Unit', 'Unit HPS', 'Amount'],
    total: 'Total HPS',
    reqs: 'Supplier requirements',
    noItems: 'The item breakdown is in the selection document.',
    place: (kec: string, date: string) => `${kec} district, ${date}`,
    official: 'Commitment Officer (PPK)',
    sign: 'signed (specimen)',
    nip: 'Staff ID — (specimen)',
    foot: (at: string) => `Source: regional procurement portal (simulated), fetched by TenderPilot ${at}. This document is a specimen, not an official notice.`,
    mark: 'SPECIMEN · SIMULATED',
    close: 'Close',
    methods: { tender: 'Tender', 'tender-cepat': 'Quick tender', 'pengadaan-langsung': 'Direct procurement', 'e-katalog': 'E-catalogue', darurat: 'Emergency procurement' } as Record<string, string>,
  },
}

const whole = (s: WorldState) => s

export default function Notice({ tenderId, onClose }: { tenderId: string; onClose: () => void }) {
  const { lang: l } = useI18n()
  const lang = l as Lang
  const L = S[lang]
  const s = useWorld(whole)
  const tender = s.tenders.byId[tenderId]
  const reqs = useMemo(() => (tender ? requirementsFor(s, tender.id, s.meta.shopId) : []), [s, tender])
  if (!tender) return null
  const opd = s.region.opd.find((o) => o.id === tender.opdId)
  const kec = s.region.kecamatan.find((k) => k.id === tender.kecamatanId)?.name ?? tender.kecamatanId
  const hps = tender.hps ?? tender.value
  const year = Number(s.day.slice(0, 4)) || new Date().getFullYear()
  const method = L.methods[tender.method] ?? tender.method
  const items = tender.items ?? []
  return (
    <Modal open onClose={onClose} title={L.title} description={L.meta} size="lg" footer={<Button variant="secondary" onClick={onClose}>{L.close}</Button>}>
      <div className="dk-tp-notice" data-tp="notice-doc">
        <div className="dk-tp-notice-frame">
          <article className="dk-tp-notice-paper" data-mark={L.mark} aria-label={`${L.heading(method)} · ${tender.code}`}>
            <header className="dk-tp-notice-head">
              <p className="dk-tp-notice-gov">{L.gov(s.region.name)}</p>
              <p>{opd?.name ?? tender.opdId}</p>
            </header>
            <h3 className="dk-tp-notice-title">{L.heading(method)}</h3>
            <p className="dk-tp-notice-no dk-num">{L.no(tender.code, opd?.short ?? tender.opdId, year)}</p>
            <p>{L.intro(opd?.name ?? tender.opdId)}</p>
            <dl>
              <dt>{L.pkg}</dt>
              <dd>{tender.title[lang]}</dd>
              <dt>{L.method}</dt>
              <dd>{method}</dd>
              <dt>{L.kbli}</dt>
              <dd className="dk-num">{tender.kbli}</dd>
              <dt>{L.loc}</dt>
              <dd>{L.place(kec, '').replace(/,\s*$/, '')}</dd>
              <dt>{L.posted}</dt>
              <dd>{deadlineText(s.day, tender.publishedAt, lang)}</dd>
              <dt>{L.due}</dt>
              <dd>{deadlineText(s.day, tender.deadlineAt, lang)}</dd>
            </dl>
            {items.length ? (
              <div className="dk-tp-notice-scroll">
                <table>
                  <thead>
                    <tr>
                      {L.cols.map((c, i) => (
                        <th key={c} scope="col" className={i >= 2 && i !== 3 ? 'dk-num' : undefined}>
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        <td>{it.name[lang]}</td>
                        <td className="dk-num">{it.qty.toLocaleString('id-ID')}</td>
                        <td>{it.unit}</td>
                        <td className="dk-num">{rp(it.hpsPrice)}</td>
                        <td className="dk-num">{rp(it.qty * it.hpsPrice)}</td>
                      </tr>
                    ))}
                    <tr>
                      <th scope="row" colSpan={5}>
                        {L.total}
                      </th>
                      <td className="dk-num">{rp(hps)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p>{L.noItems}</p>
            )}
            <dl>
              <dt>{L.hps}</dt>
              <dd className="dk-num" data-tp="notice-hps">
                {rp(hps)}
              </dd>
              <dt>{L.words}</dt>
              <dd>
                {terbilang(hps, lang)} {L.rupiah}
              </dd>
            </dl>
            <p>{L.reqs}:</p>
            <ol>
              {reqs.map((r) => (
                <li key={r.key}>{r.label[lang]}</li>
              ))}
            </ol>
            <div className="dk-tp-notice-sign">
              <p>{L.place(kec, dateText(s.day, tender.publishedAt, lang))}</p>
              <p>{L.official}</p>
              {/* a generic scribble, drawn here: no real signature, no stamp */}
              <svg viewBox="0 0 120 44" aria-hidden="true">
                <path d="M6 30c10-14 18-20 22-16s-8 18-2 18 14-22 20-20-4 16 2 16 10-12 16-12 2 10 8 10 14-8 20-12 10 4 18 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p>{L.sign}</p>
              <p>{L.nip}</p>
            </div>
            <p className="dk-tp-notice-foot">{L.foot(deadlineText(s.day, tender.publishedAt, lang))}</p>
          </article>
        </div>
      </div>
    </Modal>
  )
}

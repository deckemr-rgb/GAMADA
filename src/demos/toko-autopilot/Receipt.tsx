/**
 * Receipt — 58 mm thermal receipt of one sale (PaperFrame + printPaper), drawn as a vector print (contract §5: a
 * nota / struk is a vector "scan", never a photo): monospace print, dashed rules, the torn edge of the roll, the
 * date and time, the item count, the QRIS / transfer reference and a diagonal SIMULASI mark. Standalone: reads the
 * sale from the world. The newest Kasir notice (Pantau Merek announcement, C29) prints at the bottom. Not a tax
 * receipt; every name and number is simulated.
 */
import { useRef } from 'react'
import { PaperFrame, printPaper } from '../../demo-kit/frames'
import { Button } from '../../demo-kit/ui'
import { DAY_MIN, hhmm, rows, useWorld } from '../../demo-kit/world'
import { rp, tm, type Lang } from './strings'

const S = {
  id: {
    print: 'Cetak struk', disc: 'Diskon', total: 'Total', cash: 'Tunai diterima', change: 'Kembali', cashier: 'Kasir', foot: 'Data simulasi · bukan bukti pajak', label: 'Struk',
    pay: { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' } as Record<string, string>, items: (n: number) => `${n} barang`, ref: 'Ref', thanks: 'Terima kasih atas kunjungan Anda',
    keep: 'Simpan struk ini sebagai bukti pembelian', tx: 'No.',
  },
  en: {
    print: 'Print receipt', disc: 'Discount', total: 'Total', cash: 'Cash received', change: 'Change', cashier: 'Cashier', foot: 'Simulated data · not a tax document', label: 'Receipt',
    pay: { tunai: 'Cash', qris: 'QRIS', transfer: 'Transfer' } as Record<string, string>, items: (n: number) => `${n} items`, ref: 'Ref', thanks: 'Thank you for shopping with us',
    keep: 'Keep this receipt as proof of purchase', tx: 'No.',
  },
}

/** "21/11/2026" of a world minute (the world's day 0 is s.day) */
function dateOf(day: string, at: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + Math.floor(at / DAY_MIN))
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`
}
/** a 12-digit payment reference derived from the sale id (stable, fictional) */
function refOf(id: string): string {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return String(h >>> 0).padStart(10, '0').slice(0, 10) + String(id.length % 100).padStart(2, '0')
}

export default function Receipt({ saleId, lang }: { saleId: string; lang: Lang }) {
  const t = S[lang]
  const sale = useWorld((s) => s.sales.byId[saleId])
  const ctx = useWorld((s) => {
    const x = s.sales.byId[saleId]
    return x ? `${s.businesses.byId[x.businessId]?.name ?? ''}|${s.outlets.byId[x.outletId]?.name ?? ''}|${s.staff.byId[x.staffId ?? '']?.name ?? ''}|${s.day}` : '|||'
  })
  const notice = useWorld((s) => rows(s.posNotices).filter((n) => sale && n.outletIds.includes(sale.outletId)).sort((a, b) => b.at - a.at)[0])
  const products = useWorld((s) => s.products)
  const ref = useRef<HTMLDivElement>(null)
  if (!sale) return null
  const [biz, outlet, staff, day = ''] = ctx.split('|')
  const payments = sale.payments ?? [{ method: sale.payment, amount: sale.total }]
  const count = sale.items.reduce((a, i) => a + i.qty, 0)
  const digital = payments.some((p) => p.method !== 'tunai')
  return (
    <div className="dk-ta-rc">
      <div ref={ref}>
        <PaperFrame label={`${t.label} ${sale.code}`} size="auto" className="dk-ta-paper">
          <div className="dk-ta-rcp" data-ta="receipt">
            <span className="dk-ta-rcw" aria-hidden="true">SIMULASI</span>
            <b>{biz}</b>
            <span>{outlet}</span>
            <hr />
            <div className="dk-ta-rcr">
              <span className="dk-num">{day ? dateOf(day, sale.at) : ''}</span>
              <span className="dk-num">{tm(hhmm(sale.at), lang)}</span>
            </div>
            <div className="dk-ta-rcr">
              <span>{t.tx}</span>
              <span className="dk-num">{sale.code}</span>
            </div>
            {staff && <Row k={t.cashier} v={staff} />}
            <hr />
            {sale.items.map((it) => (
              <div key={it.productId} className="dk-ta-rcl">
                <span>{products.byId[it.productId]?.name ?? it.productId}</span>
                <span className="dk-num">
                  {it.qty} × {rp(it.price)}
                </span>
                <span className="dk-num">{rp(it.qty * it.price)}</span>
              </div>
            ))}
            <hr />
            <Row k={t.items(count)} v={rp(sale.items.reduce((a, i) => a + i.qty * i.price, 0))} />
            {!!sale.discount && <Row k={t.disc} v={`−${rp(sale.discount)}`} />}
            <Row k={t.total} v={rp(sale.total)} strong />
            {payments.map((p) => (
              <Row key={p.method} k={t.pay[p.method] ?? p.method} v={rp(p.amount)} />
            ))}
            {sale.cash && <Row k={t.cash} v={rp(sale.cash.given)} />}
            {sale.cash && <Row k={t.change} v={rp(sale.cash.change)} />}
            {digital && <Row k={t.ref} v={refOf(sale.id)} />}
            <hr />
            {notice && <p className="dk-ta-rcn">{notice.text[lang]}</p>}
            <span className="dk-ta-rcc">{t.thanks}</span>
            <span className="dk-ta-rcc">{t.keep}</span>
            <small>{t.foot}</small>
          </div>
        </PaperFrame>
      </div>
      <Button size="sm" variant="secondary" icon="print" onClick={() => ref.current && printPaper(ref.current.querySelector('.dk-paper') ?? ref.current)}>
        {t.print}
      </Button>
    </div>
  )
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`dk-ta-rcr${strong ? ' is-b' : ''}`}>
      <span>{k}</span>
      <span className="dk-num">{v}</span>
    </div>
  )
}

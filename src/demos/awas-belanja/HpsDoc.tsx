/**
 * HpsDoc.tsx (lazy, opened from "Dokumen HPS") — the package's HPS breakdown as the PPK uploaded it: a vector page
 * with a scanned look (slightly skewed, paper noise), the agency letterhead with a generic emblem, the item table, a
 * specimen signature and a SPESIMEN stamp, and the SIMULASI watermark (spec §8.2 / §8.3, contract §5: documents stay
 * vector so the AI's OCR boxes land exactly). Pressing "Baca dokumen" straightens it and the OCR boxes come in one by
 * one on every unit price and on the total; the side panel shows that every number read equals the HPS table.
 */
import { useMemo, useState } from 'react'
import { Badge, Button, Drawer, Icon } from '../../demo-kit/ui'
import { DocViewer, type DocViewerBox } from '../../demo-kit/docs/DocViewer'
import { DocBuilder, INK, MUTED, SEAL } from '../../demo-kit/docs/samples/builder'
import { pct as boxPct } from '../../demo-kit/docs/measure'
import { longDate } from '../../demo-kit/docs/nik'
import type { SampleDoc } from '../../demo-kit/docs/types'
import { useWorld, type Procurement, type WorldState } from '../../demo-kit/world'
import { opdName, rpFull } from './model'
import { useT } from './strings'

const W = 840
const H = 1188
const ML = 70
const MR = 770
const idr = (n: number) => n.toLocaleString('id-ID')

const METHOD: Record<Procurement['method'], string> = { tender: 'Tender', 'tender-cepat': 'Tender cepat', 'pengadaan-langsung': 'Pengadaan langsung', 'e-katalog': 'E-purchasing', darurat: 'Pengadaan darurat' }

/** the HPS breakdown page of a package (pure; same numbers as the world items) */
function hpsDoc(s: WorldState, p: Procurement): SampleDoc {
  const b = new DocBuilder(W, H, { font: 'serif', size: 15, fill: INK })
  const region = s.region.name
  const opd = opdName(s, p.opdId)
  b.shape({ t: 'emblem', x: ML, y: 40, size: 84 })
  const cx = (ML + 100 + MR) / 2
  b.text(cx, 72, `PEMERINTAH ${region.toUpperCase()}`, { size: 19, weight: 700, anchor: 'middle', ls: 0.02 })
  b.text(cx, 100, opd.toUpperCase(), { size: opd.length > 44 ? 15 : 18, weight: 700, anchor: 'middle' })
  b.text(cx, 124, `${s.region.shortName} · dokumen pengadaan`, { size: 12.5, anchor: 'middle', fill: MUTED })
  b.shape({ t: 'line', x1: ML, y1: 142, x2: MR, y2: 142, stroke: INK, sw: 3 })
  b.shape({ t: 'line', x1: ML, y1: 147, x2: MR, y2: 147, stroke: INK, sw: 1 })

  b.text(W / 2, 192, 'RINCIAN HARGA PERKIRAAN SENDIRI (HPS)', { size: 18, weight: 700, anchor: 'middle', ls: 0.03 })
  let y = 232
  const meta: [string, string][] = [
    ['Paket', p.name.id],
    ['Kode paket', p.code],
    ['Metode', METHOD[p.method] ?? p.method],
    ['Tahun anggaran', s.day.slice(0, 4)],
  ]
  for (const [k, v] of meta) {
    b.text(ML, y, k)
    b.text(ML + 132, y, ':')
    const runs = b.para(ML + 146, y, v, MR - ML - 146, { lh: 20, weight: k === 'Paket' ? 700 : 400 })
    if (k === 'Kode paket') b.fieldRuns('kode', { id: 'Kode paket', en: 'Package code' }, v, runs)
    y = (runs.at(-1)?.y ?? y) + 26
  }

  /* table */
  const cols = [ML, ML + 40, ML + 310, ML + 420, ML + 560, MR]
  const top = y + 6
  const rowH = 30
  b.shape({ t: 'rect', x: ML, y: top, w: MR - ML, h: rowH, fill: '#ecebe6', stroke: INK, sw: 1 })
  const head = ['No', 'Uraian', 'Volume', 'Harga satuan (Rp)', 'Jumlah (Rp)']
  head.forEach((h, i) => {
    const right = i >= 3
    b.text(right ? (cols[i + 1] ?? MR) - 8 : (cols[i] ?? ML) + 8, top + 20, h, { size: 13, weight: 700, font: 'sans', ...(right ? { anchor: 'end' as const } : {}) })
  })
  let ry = top + rowH
  p.items.forEach((it, i) => {
    b.shape({ t: 'rect', x: ML, y: ry, w: MR - ML, h: rowH, fill: 'none', stroke: INK, sw: 0.8 })
    b.text(cols[0]! + 8, ry + 20, String(i + 1), { size: 13.5 })
    const name = it.name.id.length > 36 ? `${it.name.id.slice(0, 35)}…` : it.name.id
    b.text(cols[1]! + 8, ry + 20, name, { size: 13.5 })
    b.text(cols[2]! + 8, ry + 20, `${idr(it.qty)} ${it.unit}`, { size: 13.5 })
    b.field(`hps-${i}`, { id: `Harga satuan · ${it.name.id}`, en: `Unit price · ${it.name.en}` }, String(it.hpsPrice), cols[4]! - 8, ry + 20, { size: 13.5, anchor: 'end', font: 'mono' }, { shown: idr(it.hpsPrice) })
    b.text(cols[5]! - 8, ry + 20, idr(it.hpsPrice * it.qty), { size: 13.5, anchor: 'end', font: 'mono' })
    ry += rowH
  })
  for (let i = 1; i < cols.length - 1; i++) b.shape({ t: 'line', x1: cols[i]!, y1: top, x2: cols[i]!, y2: ry, stroke: INK, sw: 0.8 })
  const total = p.items.reduce((a, it) => a + it.hpsPrice * it.qty, 0)
  b.shape({ t: 'rect', x: ML, y: ry, w: MR - ML, h: rowH, fill: '#f4f3ee', stroke: INK, sw: 1 })
  b.text(cols[4]! - 8, ry + 20, 'JUMLAH TOTAL HPS', { size: 13.5, weight: 700, anchor: 'end', font: 'sans' })
  b.field('total', { id: 'Total HPS', en: 'HPS total' }, String(total), cols[5]! - 8, ry + 20, { size: 14, weight: 700, anchor: 'end', font: 'mono' }, { shown: idr(total) })
  ry += rowH + 34

  const note = 'Harga satuan sudah termasuk PPN dan biaya kirim ke lokasi. Acuan: survei harga pasar setempat, kontrak sejenis tahun sebelumnya, dan daftar harga distributor (lampiran).'
  const nr = b.para(ML, ry, note, MR - ML, { size: 13, lh: 19, fill: MUTED })
  ry = (nr.at(-1)?.y ?? ry) + 54

  /* signature (title only), specimen */
  const sx = 600
  b.text(sx, ry, `${s.region.shortName}, ${longDate(s.day)}`, { anchor: 'middle' })
  b.text(sx, ry + 22, 'Pejabat Pembuat Komitmen', { anchor: 'middle' })
  b.shape({ t: 'signature', x: sx - 70, y: ry + 34, w: 150, h: 60, seed: p.code.length * 11 + p.items.length })
  b.over({ t: 'seal', cx: sx - 84, cy: ry + 62, r: 46, top: opd.length > 26 ? 'PEJABAT PEMBUAT KOMITMEN' : opd.toUpperCase(), center: 'SPESIMEN', tone: SEAL, rotate: -10, opacity: 0.75 })
  b.fieldBox('ttd', { id: 'Tanda tangan PPK', en: 'Signature of the commitment officer' }, 'ada', { x: sx - 140, y: ry + 26, w: 230, h: 96 }, { hard: true })
  b.text(sx, ry + 122, '( tanda tangan spesimen )', { anchor: 'middle', size: 12, fill: MUTED, italic: true })

  b.over({ t: 'watermark', text: 'SIMULASI', cx: W / 2, cy: H / 2 + 60, size: 120, angle: -28, opacity: 0.08, fill: '#b3261e' })
  b.text(W / 2, H - 22, 'Dokumen simulasi GAMADA · bukan dokumen resmi', { anchor: 'middle', size: 10, font: 'sans', fill: '#8c88a0' })

  return b.build({
    id: `hps-${p.id}`,
    kind: 'faktur',
    extractKind: 'document',
    title: { id: `Rincian HPS ${p.code}`, en: `HPS breakdown ${p.code}` },
    caption: { id: 'Pindaian unggahan PPK (simulasi)', en: 'Scan uploaded by the commitment officer (simulated)' },
    bg: 'paper',
    scan: { rotate: -1.3, skewX: 0.5, rotX: 4, scale: 0.97, noise: 0.3, shade: 0.3 },
    specimen: false,
    meta: {
      kind: 'faktur',
      merchant: opd,
      number: p.code,
      date: s.day,
      items: p.items.map((it) => ({ name: it.name.id, qty: it.qty, unit: it.unit, price: it.hpsPrice })),
      total,
      printedTotal: total,
      journal: { debit: '-', credit: '-', amount: total, memo: { id: '-', en: '-' } },
      edited: false,
    },
  })
}

const all = (s: WorldState) => s

export default function HpsDoc({ id, open, onClose }: { id: string; open: boolean; onClose: () => void }) {
  const { t, lang } = useT()
  const s = useWorld(all)
  const p = s.procurements.byId[id]
  const doc = useMemo(() => (p ? hpsDoc(s, p) : null), [s.procurements, s.region, s.day, id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [run, setRun] = useState(0)
  const [n, setN] = useState(0)
  const boxes = useMemo<DocViewerBox[]>(() => (doc ? doc.fields.map((f, i) => ({ key: f.key, label: f.label, value: f.value, confidence: f.hard ? 0.86 : 0.95 + ((i * 37) % 40) / 1000, box: boxPct(f.box, doc.w, doc.h) })) : []), [doc])
  if (!p || !doc) return null
  const prices = p.items.length
  const done = run > 0 && n >= boxes.length
  return (
    <Drawer open={open} onClose={onClose} title={t.docTitle} eyebrow={p.code} width={760} className="dk-ab-docov">
      <p className="dk-ab-muted">{t.docLead}</p>
      <div className="dk-ab-doc" data-ab="hps-doc-view">
        <DocViewer
          doc={doc}
          boxes={boxes}
          revealBoxes={run > 0}
          replay={run}
          onReveal={(c) => setN(c)}
          deskew={run > 0}
          height="clamp(320px, 62vh, 640px)"
          label={`${t.docTitle} ${p.code}`}
          toolbar={
            <Button size="sm" variant={run ? 'quiet' : 'primary'} icon={run ? 'refresh' : 'spark'} onClick={() => setRun((r) => r + 1)} busy={run > 0 && !done} data-ab="hps-doc-read">
              {run ? t.docReread : t.docRead}
            </Button>
          }
        />
      </div>
      <div className="dk-ab-docside" aria-live="polite">
        {run === 0 ? (
          <p className="dk-ab-faint">{t.docHint}</p>
        ) : !done ? (
          <p className="dk-ab-muted">{t.docReading(n, boxes.length)}</p>
        ) : (
          <p className="dk-ab-docok" role="status" data-ab="hps-doc-ok">
            <Icon name="check" size={16} />
            {t.docMatch(prices, rpFull(p.hps, lang))}
          </p>
        )}
        <Badge>{t.docSim}</Badge>
      </div>
    </Drawer>
  )
}

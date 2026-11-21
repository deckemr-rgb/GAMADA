/**
 * cek-berkas/permit.ts (lazy, extra.ts) — the business permit file of a fictional CV for the licensing desk: the
 * masked NPWP card and the deed of establishment, in the same specimen style as the kit's KYB specimens (SPESIMEN
 * watermark, "data fiktif" footer, a fictional notary's stamp, masked / invalid numbers). Its own small chunk, so the
 * KYB builders of Kenal Mitra never enter Cek Berkas' first load. The address uses the specimens' own places (Sranak,
 * Trucuk): the regional rewrite (regional.ts) moves it to the active region with the rest of the gallery.
 */
import { DocBuilder, INK, MUTED } from '../../demo-kit/docs/samples/builder'
import { longDate } from '../../demo-kit/docs/nik'
import type { BusinessMeta, SampleDoc } from '../../demo-kit/docs/types'

const CV = {
  id: 'cv-tirta-karya',
  name: 'CV Tirta Karya Mandiri',
  owner: 'Dimas Arifin',
  address: 'Desa Sranak, Kec. Trucuk',
  kecamatan: 'Trucuk',
  kbli: '46636',
  nib: '1203260045871',
  npwp: '0712 •••• •••• 1004',
  since: 2019,
  akta: { number: '27', date: '2019-04-08' },
} as const

const meta = (kind: BusinessMeta['kind'], extra: Partial<BusinessMeta> = {}): BusinessMeta => ({ kind, nib: CV.nib, name: CV.name.toUpperCase(), owner: CV.owner.toUpperCase(), kbli: CV.kbli, edited: false, ...extra })

function foot(b: DocBuilder, w: number, h: number): void {
  b.over({ t: 'watermark', text: 'SPESIMEN', cx: w / 2, cy: h / 2, size: Math.min(150, w / 5), angle: -28, opacity: 0.16, fill: '#b3261e' })
  b.text(w / 2, h - 18, 'SPESIMEN · data fiktif untuk demo GAMADA · bukan dokumen resmi', { anchor: 'middle', size: 10, fill: '#8c88a0' })
}

function npwpDoc(): SampleDoc {
  const W = 856
  const H = 540
  const b = new DocBuilder(W, H, { font: 'sans', size: 17, fill: INK })
  b.shape({ t: 'rect', x: 0, y: 0, w: W, h: 90, fill: '#2f3f6f' })
  b.text(36, 56, 'KARTU NPWP', { size: 28, weight: 700, fill: '#ffffff', ls: 0.05 })
  b.text(W - 36, 56, 'spesimen · bukan kartu resmi', { size: 14, anchor: 'end', fill: '#c9d2f0' })
  b.field('npwp', { id: 'NPWP', en: 'Tax ID (NPWP)' }, CV.npwp, 36, 170, { size: 34, weight: 700, font: 'mono', ls: 0.06 })
  b.field('nama_wp', { id: 'Nama wajib pajak', en: 'Taxpayer name' }, CV.name.toUpperCase(), 36, 240, { size: 24, weight: 700 })
  b.field('alamat', { id: 'Alamat', en: 'Address' }, CV.address, 36, 290, { size: 17 })
  b.text(36, 340, `Terdaftar: ${CV.since}`, { size: 15, fill: MUTED })
  foot(b, W, H)
  return b.build({
    id: `npwp-${CV.id}`,
    kind: 'npwp',
    extractKind: 'document',
    title: { id: `NPWP badan spesimen · ${CV.name}`, en: `Company tax ID specimen · ${CV.name}` },
    caption: { id: 'Kartu NPWP (tersamar) · berkas izin usaha', en: 'Tax ID card (masked) · business permit file' },
    bg: 'card',
    specimen: true,
    meta: meta('npwp', { npwp: CV.npwp, name: CV.name.toUpperCase() }),
  })
}

function aktaDoc(): SampleDoc {
  const W = 840
  const H = 1188
  const b = new DocBuilder(W, H, { font: 'serif', size: 16, fill: INK })
  b.text(W / 2, 140, 'SALINAN', { size: 18, anchor: 'middle', ls: 0.2, fill: MUTED })
  b.text(W / 2, 200, 'AKTA PENDIRIAN CV', { size: 26, weight: 700, anchor: 'middle' })
  b.field('nama_usaha', { id: 'Nama usaha', en: 'Business name' }, CV.name.toUpperCase(), W / 2, 244, { size: 22, weight: 700, anchor: 'middle' })
  b.field('nomor_akta', { id: 'Nomor akta', en: 'Deed number' }, `Nomor ${CV.akta.number}`, W / 2, 290, { size: 18, anchor: 'middle' })
  b.field('tanggal', { id: 'Tanggal', en: 'Date' }, CV.akta.date, W / 2, 318, { size: 16, anchor: 'middle' }, { shown: longDate(CV.akta.date) })
  b.para(96, 400, `Pada hari ini menghadap kepada Notaris (fiktif) para pendiri untuk mendirikan persekutuan komanditer dengan nama ${CV.name}, berkedudukan di ${CV.kecamatan}.`, 648, { lh: 28 })
  b.text(96, 540, 'Persero pengurus (direktur):')
  b.field('direktur', { id: 'Direktur', en: 'Director' }, CV.owner.toUpperCase(), 330, 540, { weight: 700 })
  b.text(96, 576, 'Maksud dan tujuan:')
  b.field('kbli', { id: 'KBLI', en: 'KBLI' }, `Perdagangan bahan bangunan (KBLI ${CV.kbli})`, 280, 576, { size: 15 })
  b.shape({ t: 'seal', cx: W - 200, cy: 900, r: 70, top: 'NOTARIS', center: 'FIKTIF', tone: '#2a3f9a', rotate: -10, opacity: 0.8 })
  b.fieldBox('ttd', { id: 'Tanda tangan notaris', en: 'Notary signature' }, 'ada', { x: W - 280, y: 820, w: 160, h: 160 }, { hard: true })
  foot(b, W, H)
  return b.build({
    id: `akta-${CV.id}`,
    kind: 'akta',
    extractKind: 'document',
    title: { id: `Akta pendirian spesimen · ${CV.name}`, en: `Deed of establishment specimen · ${CV.name}` },
    caption: { id: `Nomor ${CV.akta.number} · berkas izin usaha`, en: `No. ${CV.akta.number} · business permit file` },
    bg: 'paper',
    // a photocopy that was scanned slightly crooked
    scan: { rotate: 1.2, skewX: 0.4, scale: 0.98, noise: 0.32, shade: 0.2 },
    specimen: true,
    meta: meta('akta', { akta: CV.akta.number }),
  })
}

export const PERMIT_DOCS: SampleDoc[] = [npwpDoc(), aktaDoc()]

/**
 * demos/pajak-beres/story.ts — Mode Cerita of Pajak Beres (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * a shop owner closes the month without retyping anything, ±85 s at 1×. Lazy chunk (registry import.meta.glob);
 * imports only defineStory and types. Runs on a clean 'story' world; the visitor's sandbox comes back afterwards.
 *
 * The supplier's nota (a phone photo) is read into a balanced journal entry → the bank statement is imported, matched
 * rows are not posted twice and three unclear rows wait for review → the owner approves the AI suggestions and sees
 * the result in Jurnal → PPh 21 for the staff and the PPh Final UMKM are computed → the month is marked ready to file.
 *
 * Hooks are Pajak Beres's own data-pb / data-doc attributes; tabs are addressed by position in the tab list
 * (dokumen · jurnal · laporan · kalender · pph21 · ekspor).
 */
import { defineStory } from '../../demo-kit/story/define'

const tab = (n: number) => `.dk-pb-tabs .dk-tablist [role="tab"]:nth-of-type(${n})`

export default defineStory({
  id: 'pajak-beres-tutup-bulan',
  product: 'pajak-beres',
  title: { id: 'Tutup buku sebulan tanpa mengetik ulang', en: 'Closing the month without retyping' },
  summary: {
    id: 'Nota difoto jadi jurnal, mutasi bank dicocokkan, tiga baris ditinjau, lalu pajak bulan ini ditandai siap lapor.',
    en: 'A photographed invoice becomes a journal entry, the bank statement is matched, three rows are reviewed, then this month’s tax is marked ready to file.',
  },
  duration: 85,
  role: 'pemilik-toko',
  q: { tab: 'dokumen' },
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    owner: { name: { id: 'Pemilik toko', en: 'Shop owner' }, kind: 'citizen' },
    ai: { name: { id: 'Asisten AI Pajak Beres', en: 'Pajak Beres AI assistant' }, kind: 'ai' },
  },
  steps: [
    { k: 'beat', title: { id: 'Nota menumpuk', en: 'A pile of invoices' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Nota supplier, struk kasir dan mutasi bank menumpuk tiap bulan. Biasanya semuanya disalin ke buku satu per satu.',
        en: 'Supplier invoices, till receipts and bank statements pile up every month. Usually each one is copied into the books by hand.',
      },
      audio: 'pb-01',
      block: false,
    },
    { k: 'focus', sel: '.dk-pb-inbox' },
    { k: 'focus', sel: '.dk-pb-thumb' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Nota ini dikirim supplier lewat chat, hanya foto dari HP. Saya cukup tekan proses.', en: 'The supplier sent this invoice in a chat, just a phone photo. I only press process.' },
      audio: 'pb-02',
      block: false,
    },
    { k: 'click', sel: '[data-pb="process"]' },
    { k: 'await', sel: '[data-pb="entry"]', timeout: 10000 },
    { k: 'focus', sel: '[data-pb="entry"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Tanggal, supplier, barang dan total terbaca. Jurnalnya seimbang: persediaan di debit, pembayarannya di kredit.',
        en: 'Date, supplier, items and total are read. The entry balances: inventory on the debit side, the payment on the credit side.',
      },
      audio: 'pb-03',
    },

    { k: 'beat', title: { id: 'Mutasi bank', en: 'The bank statement' } },
    { k: 'click', sel: '[data-doc="pb-mutasi"]' },
    { k: 'click', sel: '[data-pb="import"]' },
    { k: 'await', sel: '[data-pb="review-open"]', timeout: 10000 },
    { k: 'focus', sel: '.dk-pb-mutasi-act' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Baris yang sudah ada di jurnal tidak dicatat dua kali. Tiga baris yang kategorinya belum jelas menunggu tinjauan.',
        en: 'Rows already in the journal are not posted twice. Three rows with an unclear category wait for review.',
      },
      audio: 'pb-04',
      block: false,
    },
    { k: 'click', sel: '[data-pb="review-open"]' },
    { k: 'await', sel: '[data-pb="review"]', timeout: 8000 },
    { k: 'focus', sel: '.dk-pb-review-row' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Tarik tunai bukan biaya, belanja online itu stok. Sarannya benar, saya setujui semua.', en: 'A cash withdrawal is not an expense, the online purchase is stock. The suggestions are right, I approve them all.' },
      audio: 'pb-05',
      block: false,
    },
    { k: 'click', sel: '[data-pb="approve-all"]' },
    { k: 'await', sel: '[data-pb="review-done"]', timeout: 8000 },
    { k: 'click', sel: '[data-pb="review-done"]' },
    { k: 'await', sel: '.dk-pb-journal', timeout: 8000 },
    { k: 'focus', sel: '.dk-pb-journal' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Jurnal bulan ini rapi: tidak ada lagi baris yang menunggu tinjauan, dan keputusannya tetap di tangan pemilik.', en: 'This month’s journal is tidy: nothing waits for review any more, and the decisions stayed with the owner.' },
      audio: 'pb-06',
    },

    { k: 'beat', title: { id: 'Pajak siap lapor', en: 'Tax ready to file' } },
    { k: 'click', sel: tab(5) },
    { k: 'click', sel: '[data-pb="pph21"]' },
    { k: 'focus', sel: '[data-pb="pph21-total"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: { id: 'PPh 21 lima karyawan dihitung dengan tarif efektif rata-rata, lengkap dengan dasar aturannya.', en: 'PPh 21 for five employees is computed with the average effective rate, with the rule it rests on.' },
      audio: 'pb-07',
      block: false,
    },
    { k: 'click', sel: tab(6) },
    { k: 'click', sel: '[data-pb="compute-final"]' },
    { k: 'focus', sel: '.dk-pb-check' },
    { k: 'click', sel: '[data-pb="ready"]' },
    { k: 'await', sel: '[data-pb="ready-done"]', timeout: 8000 },
    { k: 'focus', sel: '[data-pb="ready-done"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Dari foto nota sampai siap lapor dalam beberapa menit: tutup buku yang biasanya ±6 jam mengetik ulang tinggal ±15 menit meninjau. Pajak yang rapi juga membuka jalan ke tender daerah lewat TenderPilot. Pelaporannya tetap oleh pemilik atau konsultan pajak. Semua data simulasi, bukan nasihat pajak.',
        en: 'From an invoice photo to ready to file in minutes: a close that usually takes about 6 hours of re-typing becomes about 15 minutes of review. Tidy tax also opens the way to local tenders through TenderPilot. Filing stays with the owner or the tax consultant. All data is simulated, not tax advice.',
      },
      audio: 'pb-08',
    },
  ],
})

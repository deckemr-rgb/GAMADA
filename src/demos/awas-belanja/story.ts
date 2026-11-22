/**
 * demos/awas-belanja/story.ts — Mode Cerita of Awas Belanja (Tahap 13, contract docs/build/tahap13-contract.md §1,
 * §9.1): the procurement unit reviews the flood's emergency pump package before the contract, ±80 s at 1×. Lazy chunk
 * (registry import.meta.glob); imports only defineStory and types (§9.1 #2). Runs on a clean 'story' world; the
 * visitor's sandbox comes back afterwards.
 *
 * The flood warning creates the emergency pump package → HPS vs the market median, each median with its five dated
 * sources → the HPS document the commitment officer uploaded is read by the AI (OCR boxes, numbers = table) → seven
 * detectors in sequence → the affiliated bidders and their evidence → the AI memo proposes a corrected HPS; the
 * commitment officer (a person) decides.
 *
 * Hooks are Awas Belanja's own data-ab. The bidder graph's lines are SVG: the story clicks one by a synthetic event
 * (no pointerdown, so the "visitor touched the demo" pause stays off).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

async function tab(ctx: StoryCtx, id: 'hps' | 'bidders' | 'patterns' | 'memo'): Promise<void> {
  const sel = `.dk-ab-tabs [role="tab"][id$="-t-${id}"]`
  const el = await ctx.find(sel, 4000)
  if (el?.getAttribute('aria-selected') === 'true') return
  await ctx.click(sel)
}

/** close the HPS document drawer with its own close button (Esc would also close the story) */
async function closeDrawer(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('.dk-drawer .dk-ov-head', 800))) return
  await ctx.click('.dk-drawer .dk-ov-head .dk-ibtn')
  await ctx.delay(400)
}

/** pick the first affiliation line of the bidder graph and show its evidence */
async function edge(ctx: StoryCtx): Promise<void> {
  const line = await ctx.find('.dk-ab-bid-grid line.dk-viz-edgehit', 10000)
  if (!line) return ctx.fallback('edgehit')
  await ctx.focus('.dk-ab-bid-grid', 900)
  line.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  if (!(await ctx.find('.dk-ab-ev-pair', 4000))) ctx.fallback('.dk-ab-ev-pair')
}

export default defineStory({
  id: 'awas-belanja-pompa',
  product: 'awas-belanja',
  title: { id: 'Paket pompa darurat diperiksa sebelum kontrak', en: 'The emergency pump package, checked before the contract' },
  summary: {
    id: 'HPS dibanding median pasar beserta sumbernya, dokumen HPS dibaca AI, tujuh detektor menemukan peserta terafiliasi, lalu memo koreksi untuk PPK.',
    en: 'HPS against the market median and its sources, the HPS document read by the AI, seven detectors find affiliated bidders, then a correction memo for the commitment officer.',
  },
  duration: 80,
  role: 'ukpbj',
  // 07.01: the clock stays still (no autoplay); the flood shortcut raises the warning itself
  clock: '07:01',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    ukpbj: { name: { id: 'Analis UKPBJ', en: 'Procurement unit analyst' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Awas Belanja', en: 'Awas Belanja AI assistant' }, kind: 'ai' },
  },
  storageKeys: ['gamada:ab:autoplay'],
  steps: [
    { k: 'beat', title: { id: 'Paket darurat masuk', en: 'An emergency package arrives' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Peringatan banjir masuk. BPBD langsung mengajukan paket pengadaan pompa darurat, dan UKPBJ harus memeriksanya sebelum kontrak.',
        en: 'A flood warning comes in. The disaster agency (BPBD) files an emergency pump package at once, and the procurement unit must check it before the contract.',
      },
      audio: 'ab-01',
      block: false,
    },
    { k: 'click', sel: '.dk-ab [data-ab="flood-shortcut"]' },
    { k: 'await', sel: '.dk-ab-dtitle', timeout: 15000 },
    { k: 'focus', sel: '[data-ab="total-gap"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Total HPS paket ini jauh di atas median harga pasar. Selisihnya per item ada di tabel, dan grafiknya menandai item yang paling mahal.',
        en: "This package's HPS total sits well above the market median. The table shows the gap per item, and the chart marks the most overpriced ones.",
      },
      audio: 'ab-02',
    },
    { k: 'focus', sel: '[data-ab="sources"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Setiap median punya asal yang bisa dicek: penawaran UMKM lokal, survei harga, kontrak sejenis, distributor. Semuanya bertanggal.',
        en: 'Every median has a source you can check: local SME offers, a price survey, a similar contract, a distributor. All of them dated.',
      },
      audio: 'ab-03',
    },
    { k: 'click', sel: '[data-ab="hps-doc"]' },
    { k: 'await', sel: '[data-ab="hps-doc-read"]', timeout: 10000 },
    { k: 'click', sel: '[data-ab="hps-doc-read"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Ini dokumen HPS yang diunggah PPK. Saya luruskan pindaiannya dan membaca setiap harga satuan: semuanya sama dengan tabel.',
        en: 'This is the HPS document the commitment officer uploaded. I straighten the scan and read every unit price: all of them match the table.',
      },
      audio: 'ab-04',
      block: false,
    },
    { k: 'await', sel: '[data-ab="hps-doc-ok"]', timeout: 15000 },
    { k: 'focus', sel: '[data-ab="hps-doc-ok"]' },
    { k: 'run', label: 'close-doc', fn: closeDrawer },

    { k: 'beat', title: { id: 'Tujuh detektor', en: 'Seven detectors' } },
    { k: 'click', sel: '[data-ab="analyse"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Analisis menjalankan tujuh detektor satu per satu: harga, penawaran seragam, afiliasi, pemenang berulang, spesifikasi, jadwal, dan pemecahan paket.',
        en: 'The analysis runs seven detectors one by one: price, uniform bids, affiliation, repeat winners, specification, schedule and package splitting.',
      },
      audio: 'ab-05',
      block: false,
    },
    { k: 'await', event: 'procurement.flagged', timeout: 20000 },
    { k: 'await', sel: '.dk-ab-top', timeout: 8000 },
    { k: 'focus', sel: '.dk-ab-top' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Tiga temuan teratas, masing-masing dengan angka buktinya. Ini indikasi untuk diperiksa petugas, bukan vonis.',
        en: 'The top three findings, each with its evidence in numbers. These are indications for an officer to check, not a verdict.',
      },
      audio: 'ab-06',
    },

    { k: 'beat', title: { id: 'Peserta terafiliasi', en: 'Affiliated bidders' } },
    { k: 'run', label: 'tab-bidders', fn: (ctx) => tab(ctx, 'bidders') },
    { k: 'run', label: 'edge', fn: edge },
    {
      k: 'say',
      speaker: 'ukpbj',
      text: {
        id: 'Garis merah menghubungkan peserta yang berbagi alamat, direktur atau IP pendaftaran, lengkap dengan buktinya. Ini perlu diklarifikasi sebelum pemenang ditetapkan.',
        en: 'Red lines link bidders that share an address, a director or a registration IP, with the evidence. This needs clarifying before a winner is set.',
      },
      audio: 'ab-07',
    },

    { k: 'beat', title: { id: 'Rekomendasi untuk PPK', en: 'A recommendation for the commitment officer' } },
    { k: 'run', label: 'tab-hps', fn: (ctx) => tab(ctx, 'hps') },
    { k: 'click', sel: '[data-ab="recommend"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Saya susun memo: HPS dikoreksi ke median pasar ditambah margin wajar, angka yang sama persis dengan tabel, dan UMKM lokal diundang menawar.',
        en: 'I draft the memo: the HPS corrected to the market median plus a fair margin, the very numbers of the table, and local SMEs invited to bid.',
      },
      audio: 'ab-08',
      block: false,
    },
    { k: 'await', sel: '.dk-ab-memo-ok', timeout: 30000 },
    { k: 'focus', sel: '[data-ab="head-hps"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Keputusan tetap di tangan PPK, dan setiap langkah tercatat. Semua paket, perusahaan, harga dan dokumen di cerita ini simulasi.',
        en: 'The decision stays with the commitment officer, and every step is logged. All packages, companies, prices and documents in this story are simulated.',
      },
      audio: 'ab-09',
    },
  ],
})

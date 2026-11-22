/**
 * demos/tenderpilot/story.ts — Mode Cerita of TenderPilot (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * a building-supply shop owner wins time on an emergency tender, ±85 s at 1×. Lazy chunk (registry import.meta.glob);
 * never imports index.tsx or the world barrel (chunk cycle, §9.1 #2). Runs on a clean 'story' world; the visitor's
 * sandbox comes back afterwards.
 *
 * 07.00 quiet feed → the clock passes 07.06: the flood raises an emergency sandbag & tarp tender that matches the
 * shop's stock (banner, 78 %) → open it: win chance with 5 factors, the AI summary, the notice as published (scan) →
 * one requirement missing (tax): the connected Pajak Beres marks the period ready (the owner presses "Siapkan lewat Pajak Beres") →
 * the price advice → Dokumen: AI builds the 7 sections / 34 pages, the price list adds up with the amount in words →
 * sign (simulated) and send → the bid lands in Awas Belanja, the regional government's oversight desk.
 *
 * Hooks are TenderPilot's own data-tp. On the phone layout (< 640 px) Detail and Dokumen are tabs; the product's
 * own buttons switch them (Buka → Detail, Susun dokumen → Dokumen).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** close the notice dialog with its own close button (Esc would also close the story) */
async function closeNotice(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('[data-tp="notice-doc"]', 500))) return
  // the dialog is a portal: findHook already looks inside [role="dialog"]
  await ctx.click('.dk-ov-head .dk-ibtn')
  await ctx.delay(400)
}

/** the price list sits in the 'harga' section: open it unless it already is */
async function openPrices(ctx: StoryCtx): Promise<void> {
  const sel = '.dk-tp-sec[data-sec="harga"] .dk-tp-sec-h button'
  const btn = await ctx.find(sel, 3000)
  if (!btn) return ctx.fallback(sel)
  if (btn.getAttribute('aria-expanded') !== 'true') await ctx.click(sel)
}

export default defineStory({
  id: 'tenderpilot-darurat',
  product: 'tenderpilot',
  title: { id: 'Tender darurat banjir, dari pemberitahuan sampai penawaran terkirim', en: 'A flood emergency tender, from the alert to a bid sent' },
  summary: {
    id: 'Pemilik toko bangunan menerima tender karung pasir dan terpal yang cocok, melengkapi syarat pajak, lalu mengirim penawaran 34 halaman yang disusun AI.',
    en: 'A building-supply shop owner gets a matching sandbag and tarp tender, completes the tax requirement, then sends a 34-page bid drafted by AI.',
  },
  duration: 85,
  role: 'vendor',
  clock: '07:00',
  ecosystems: ['pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    owner: { name: { id: 'Pemilik toko bangunan', en: 'Building-supply shop owner' }, kind: 'citizen' },
    ai: { name: { id: 'Asisten AI TenderPilot', en: 'TenderPilot AI assistant' }, kind: 'ai' },
  },
  steps: [
    { k: 'beat', title: { id: 'Tender yang cocok datang sendiri', en: 'The matching tender finds the shop' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pukul tujuh pagi. Toko bahan bangunan ini biasanya baru tahu ada tender dari grup obrolan, sering sudah terlambat.',
        en: 'Seven in the morning. This building-supply shop usually hears about tenders from a chat group, often too late.',
      },
      audio: 'tp-01',
      block: false,
    },
    { k: 'setClock', t: '07:08' },
    { k: 'await', sel: '[data-tp="banner"]', timeout: 15000 },
    { k: 'focus', sel: '[data-tp="banner"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Banjir pagi ini memicu tender darurat karung pasir dan terpal. Cocok dengan barang yang dijual toko; peluang menang dan tenggatnya langsung terlihat.',
        en: 'This morning’s flood triggered an emergency tender for sandbags and tarps. It fits what the shop sells; the win chance and the deadline show at once.',
      },
      audio: 'tp-02',
    },
    { k: 'click', sel: '[data-tp="banner"] [data-hotspot="tp-open"]' },
    { k: 'await', sel: '.dk-tp-detail[data-method="darurat"]', timeout: 8000 },

    { k: 'beat', title: { id: 'Menilai peluang', en: 'Weighing the chance' } },
    { k: 'focus', sel: '[data-tp="score"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Peluangnya dihitung dari lima faktor yang terlihat: kecocokan KBLI, pengalaman, jarak ke posko, harga pokok, dan jumlah pesaing.',
        en: 'The chance comes from five visible factors: KBLI fit, experience, distance to the relief post, cost price and the number of competitors.',
      },
      audio: 'tp-03',
      block: false,
    },
    { k: 'click', sel: '[data-tp="notice"]' },
    { k: 'await', sel: '[data-tp="notice-doc"]', timeout: 8000 },
    { k: 'focus', sel: '[data-tp="notice-hps"]' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Pengumumannya sama dengan di portal: rincian barang, HPS, dan jadwal. Saya tidak perlu mengetik ulang.', en: 'The notice is the same as on the portal: items, the owner estimate and the schedule. No retyping for me.' },
      audio: 'tp-04',
    },
    { k: 'run', label: 'close-notice', fn: closeNotice },
    { k: 'click', sel: '[data-tp="summarize"]' },
    { k: 'await', sel: '[data-tp="ai-summary"][data-done="1"]', timeout: 15000 },
    { k: 'focus', sel: '[data-tp="ai-summary"]' },

    { k: 'beat', title: { id: 'Syarat dan harga', en: 'Requirements and price' } },
    { k: 'focus', sel: '[data-tp="checklist"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Satu syarat belum lengkap: status pajak. Pembukuan toko sudah tersambung ke Pajak Beres, jadi pemilik cukup menyiapkannya dari sini.',
        en: 'One requirement is missing: the tax status. The shop’s books are already connected to Pajak Beres, so the owner prepares it from here.',
      },
      audio: 'tp-05',
    },
    { k: 'click', sel: '[data-tp="tax-quick"]' },
    { k: 'await', sel: '[data-tp="checklist"] [data-req="pajak"].is-ok', timeout: 8000 },
    { k: 'focus', sel: '[data-tp="checklist"] [data-req="kapasitas"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Pajak beres. Satu catatan tetap kuning: stok karung baru 80 dari 2.000. Itu tidak menghalangi penawaran, tetapi PO ke supplier atau modal kerja harus siap sebelum kontrak dimulai.',
        en: 'Tax done. One note stays amber: only 80 of 2,000 sandbags in stock. It does not block the bid, but a supplier PO or working capital must be ready before the contract starts.',
      },
      audio: 'tp-05b',
      block: false,
    },
    { k: 'focus', sel: '[data-tp="price"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Saran harga di bawah HPS tetapi di atas harga pokok toko, dibandingkan dengan riwayat penawaran sebelumnya.',
        en: 'The suggested price sits below the owner estimate but above the shop’s cost price, set against earlier bids.',
      },
      audio: 'tp-06',
    },

    { k: 'beat', title: { id: 'Dokumen penawaran', en: 'The bid document' } },
    { k: 'click', sel: '[data-tp="to-doc"]' },
    { k: 'await', sel: '[data-tp="compose"]', timeout: 10000 },
    { k: 'click', sel: '[data-tp="compose"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Tujuh bagian disusun dari profil usaha, stok, dan syarat tender. Setiap bagian bisa dibandingkan sebelum dan sesudah, lalu diedit.',
        en: 'Seven sections are drafted from the business profile, the stock and the tender’s requirements. Each can be compared before and after, then edited.',
      },
      audio: 'tp-07',
      block: false,
    },
    { k: 'await', sel: '[data-tp="pages"][data-pages="34"]', timeout: 12000 },
    { k: 'run', label: 'open-prices', fn: openPrices },
    { k: 'focus', sel: '[data-tp="terbilang"]' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Totalnya sudah cocok dengan surat penawaran, lengkap dengan terbilangnya. Saya tanda tangani.', en: 'The total already matches the bid letter, with the amount in words. I sign it.' },
      audio: 'tp-08',
      block: false,
    },
    { k: 'click', sel: '[data-tp="sign"]' },
    { k: 'click', sel: '[data-tp="send"]' },
    { k: 'await', event: 'bid.submitted', timeout: 8000 },
    { k: 'await', sel: '[data-tp="sent"]', timeout: 8000 },
    { k: 'focus', sel: '[data-tp="sent"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Penawaran terkirim dan langsung tercatat di Awas Belanja, meja pengawasan pengadaan pemda. Bila menang, laba kotornya sekitar delapan juta rupiah, dan kontraknya bisa dibawa ke bank atau koperasi untuk modal kerja lewat Rapor Usaha. Semua data, dokumen, dan tanda tangan di cerita ini simulasi.',
        en: 'The bid is sent and lands straight in Awas Belanja, the regional government’s procurement oversight desk. If it wins, the gross profit is about eight million rupiah, and the contract can go to a bank or cooperative for working capital through Rapor Usaha. All data, documents and signatures in this story are simulated.',
      },
      audio: 'tp-09',
    },
  ],
})

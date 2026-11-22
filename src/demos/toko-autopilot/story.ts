/**
 * demos/toko-autopilot/story.ts — Mode Cerita of Toko Autopilot (Tahap 13, contract docs/build/tahap13-contract.md
 * §1, §9.1): one morning of a shop owner with three outlets, ±80 s at 1×. Lazy chunk (registry import.meta.glob);
 * imports only defineStory and types. Runs on a clean 'story' world; the visitor's sandbox comes back afterwards.
 *
 * Dasbor (three outlets, live KPIs) → a flood warning from Siaga Wilayah → Prediksi recalculates the flood goods and
 * says why (+340 %) → the auto-drafted PO is approved and the supplier answers in the chat with an ETA → at the Kasir
 * a customer buys sandbags and a tarp with QRIS → the thermal receipt prints and the sale is already journaled in
 * Pajak Beres.
 *
 * Hooks are Toko Autopilot's own data-ta / data-tour attributes; tabs are addressed by their ids (#dk-ta-tab-<id>).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** close the open drawer with its own close button (Esc would also close the story) */
async function closeDrawer(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('.dk-ov-head .dk-ibtn', 800))) return
  await ctx.click('.dk-ov-head .dk-ibtn')
  await ctx.delay(400)
}

/** set the Kasir search field (React reads the native input event) */
async function search(ctx: StoryCtx, value: string): Promise<void> {
  const el = await ctx.find('[data-ta="pos-search"]', 3000)
  const input = (el?.matches('input') ? el : el?.querySelector('input')) as HTMLInputElement | null
  if (!input) return ctx.fallback('pos-search')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await ctx.delay(300)
}

/** search, then add the first item that is in stock */
async function addItem(ctx: StoryCtx, q: string, times = 1): Promise<void> {
  await search(ctx, q)
  for (let i = 0; i < times; i++) await ctx.click('.dk-ta-items .dk-ta-item:not([disabled])')
}

export default defineStory({
  id: 'toko-autopilot-banjir',
  product: 'toko-autopilot',
  title: { id: 'Banjir datang, toko tetap siap', en: 'A flood is coming, the shop is ready' },
  summary: {
    id: 'Peringatan banjir mengubah prediksi stok, PO disetujui dua klik, dan pembeli pertama membayar dengan QRIS.',
    en: 'A flood warning changes the stock forecast, a PO is approved in two clicks, and the first customer pays by QRIS.',
  },
  duration: 85,
  role: 'pemilik-toko',
  clock: '09:00',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    owner: { name: { id: 'Pemilik toko', en: 'Shop owner' }, kind: 'citizen' },
    ai: { name: { id: 'Asisten AI Toko Autopilot', en: 'Toko Autopilot AI assistant' }, kind: 'ai' },
    supplier: { name: { id: 'Supplier', en: 'Supplier' }, kind: 'system' },
  },
  photos: ['kl-karung-pasir'],
  steps: [
    { k: 'beat', title: { id: 'Pagi di tiga outlet', en: 'Morning at three outlets' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pemilik toko ini mengurus toko bangunan, kedai kopi dan warung. Toko Autopilot merangkum ketiganya di satu dasbor.',
        en: 'This owner runs a hardware shop, a coffee bar and an eatery. Toko Autopilot puts all three on one dashboard.',
      },
      audio: 'ta-01',
      block: false,
    },
    {
      k: 'photo',
      asset: 'kl-karung-pasir',
      fallback: 'none',
      caption: { id: 'Karung pasir di gudang toko pagi ini. Ilustrasi AI, simulasi.', en: 'Sandbags in the shop storeroom this morning. AI illustration, simulated.' },
      hold: 600,
    },
    { k: 'focus', sel: '.dk-ta-kpis' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Omzet, transaksi dan margin per jam langsung terlihat, dibanding kemarin pada jam yang sama.', en: 'Revenue, transactions and margin show by the hour, against yesterday at the same time.' },
      audio: 'ta-02',
    },

    { k: 'beat', title: { id: 'Peringatan banjir', en: 'A flood warning' } },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Pukul sembilan, Siaga Wilayah mengeluarkan peringatan banjir untuk kecamatan di tepi sungai.', en: 'At nine, Siaga Wilayah issues a flood warning for the riverside districts.' },
      audio: 'ta-03',
      block: false,
    },
    { k: 'click', sel: '[data-ta="play-flood"]' },
    { k: 'await', sel: '[data-ta="to-forecast"]', timeout: 12000 },
    { k: 'focus', sel: '.dk-ta-flood' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Permintaan karung pasir, terpal dan pompa diperkirakan melonjak. Prediksi dihitung ulang dan draf PO sudah disiapkan.',
        en: 'Demand for sandbags, tarps and pumps is expected to jump. The forecast is recalculated and draft POs are ready.',
      },
      audio: 'ta-04',
      block: false,
    },
    { k: 'click', sel: '[data-ta="to-forecast"]' },
    {
      k: 'run',
      label: 'forecast',
      fn: async (ctx) => {
        // phones show the chart in a drawer: the first flood item opens it; wide screens already show it
        if (ctx.phone()) await ctx.click('.dk-ta-risk li:first-child [data-pid]', 5000)
        else await ctx.find('[data-tour="forecast-chart"]', 5000)
      },
    },
    { k: 'focus', sel: '[data-tour="forecast-chart"]' },
    { k: 'click', sel: '[data-ta="why-banjir"]' },
    { k: 'focus', sel: '[data-ta="why-note"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Angkanya bukan tebakan: faktor banjir tertulis beserta alasannya, dan stok yang akan habis tampil paling atas.',
        en: 'The number is not a guess: the flood factor is written down with its reason, and the items about to run out come first.',
      },
      audio: 'ta-05',
    },
    { k: 'run', label: 'close-chart', fn: async (ctx) => (ctx.phone() ? closeDrawer(ctx) : undefined) },

    { k: 'beat', title: { id: 'PO ke supplier', en: 'A PO to the supplier' } },
    { k: 'click', sel: '#dk-ta-tab-po' },
    { k: 'focus', sel: '[data-tour="po-approve"]' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Setiap baris menunjukkan rumus kekurangannya. Jumlahnya masuk akal, saya setujui dan kirim.', en: 'Each line shows its shortfall formula. The quantities make sense, so I approve and send.' },
      audio: 'ta-06',
      block: false,
    },
    { k: 'click', sel: '[data-tour="po-approve"]' },
    { k: 'await', sel: '[data-tour="po-chat"]', timeout: 8000 },
    { k: 'wait', ms: 1800 },
    { k: 'focus', sel: '[data-tour="po-chat"]' },
    {
      k: 'say',
      speaker: 'supplier',
      text: { id: 'Pesanan diterima, barang dikirim besok pagi. Notanya langsung masuk ke Pajak Beres.', en: 'Order received, the goods ship tomorrow morning. The invoice goes straight to Pajak Beres.' },
      audio: 'ta-07',
    },
    { k: 'run', label: 'close-chat', fn: closeDrawer },
    { k: 'focus', sel: '[data-ta="po-appr"]' },
    { k: 'wait', ms: 1200 },

    { k: 'beat', title: { id: 'Pembeli pertama', en: 'The first customer' } },
    { k: 'click', sel: '#dk-ta-tab-kasir' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Di kasir, seorang pembeli mengambil karung pasir dan terpal. Stok di semua layar langsung berkurang.', en: 'At the checkout a customer takes sandbags and a tarp. Stock drops on every screen at once.' },
      audio: 'ta-08',
      block: false,
    },
    { k: 'run', label: 'cart', fn: async (ctx) => {
      await addItem(ctx, 'karung', 2)
      await addItem(ctx, 'terpal')
      await search(ctx, '')
    } },
    {
      k: 'run',
      label: 'pay',
      fn: async (ctx) => {
        if (ctx.phone()) await ctx.click('[data-ta="cart-bar"]')
        await ctx.click('[data-ta="pay"]')
        await ctx.find('[data-ta="payment"]', 6000)
      },
    },
    { k: 'click', sel: '[data-ta="payment"] [role="radio"]:nth-of-type(2)' },
    { k: 'focus', sel: '[data-ta="qr"]' },
    { k: 'click', sel: '[data-ta="qris-pay"]' },
    { k: 'await', sel: '[data-ta="receipt"]', timeout: 8000 },
    { k: 'focus', sel: '[data-ta="receipt"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Pembayaran QRIS diterima dan struk tercetak. Penjualan ini sudah tercatat sebagai jurnal di Pajak Beres.',
        en: 'The QRIS payment is in and the receipt is printed. This sale is already a journal entry in Pajak Beres.',
      },
      audio: 'ta-09',
    },
    { k: 'click', sel: '[data-ta="new-sale"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Menghitung PO dengan tangan biasanya makan ±45 menit; di sini dua klik, dan persetujuan pemilik tercatat di daftar PO terkirim. Stok banjir aman sebelum pembeli datang, dan warga di tepi sungai bisa membeli karung pasir sebelum air naik. Semua data di cerita ini simulasi.',
        en: 'Working out a PO by hand usually takes about 45 minutes; here it is two clicks, and the owner’s approval is logged in the sent-PO list. Flood stock is safe before the customers come, and riverside residents can buy sandbags before the water rises. All data in this story is simulated.',
      },
      audio: 'ta-10',
    },
  ],
})

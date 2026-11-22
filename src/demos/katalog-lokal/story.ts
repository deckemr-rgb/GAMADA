/**
 * demos/katalog-lokal/story.ts — Mode Cerita of Katalog Lokal (Tahap 13, contract docs/build/tahap13-contract.md §1,
 * §9.1): an emergency purchase from local SMEs, from the need to the payment, ±90 s at 1×. Lazy chunk (registry
 * import.meta.glob); imports only defineStory and types. Runs on a clean 'story' world; the visitor's sandbox comes
 * back afterwards.
 *
 * The procurement officer types the need in plain words (2,000 sandbags and 50 tarps in two days) → the AI drafts the
 * specification with the reference price → published, it is matched only with verified local SMEs → two offers side
 * by side (storefront photos, price, stock, distance) → the officer picks and sends the order within the budget → on
 * the SME owner's phone the order arrives, is confirmed and shipped → back at the government side it is received and
 * paid; every step stays on the order's record.
 *
 * Hooks are Katalog Lokal's own data-kl / data-kl-* attributes. Run-time selectors (the cards of the need the story
 * just published, its order) go through ctx.click with ids read from ctx.world.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** the need this story published (the newest one the AI drafted) */
function storyNeed(ctx: StoryCtx): string | null {
  const s = ctx.world.get()
  let best: { at: number; id: string } | null = null
  for (const n of Object.values(s.catalogNeeds.byId)) if (n.by === 'ai' && (!best || n.at >= best.at)) best = { at: n.at, id: n.id }
  return best?.id ?? null
}
/** the order of that need the SME owner's phone shows: the one to the shop of Toko Autopilot (the split gives it its
 *  share), else the first */
function storyOrder(ctx: StoryCtx): string | null {
  const need = storyNeed(ctx)
  const s = ctx.world.get()
  const mine = Object.values(s.orders.byId).filter((x) => x.needId === need)
  return (mine.find((x) => x.businessId === s.meta.shopId) ?? mine[0])?.id ?? null
}
/** the business the story orders from: the shop of Toko Autopilot when it is on the board, else the first card */
let chosen: string | null = null

async function pickTwo(ctx: StoryCtx): Promise<void> {
  chosen = null
  const root = ctx.root()
  // the matches light up one by one: wait until two verified cards are on the board
  for (let i = 0; i < 30 && ctx.alive(); i++) {
    if ((root?.querySelectorAll('[data-kl-card]').length ?? 0) >= 2) break
    await ctx.delay(300)
  }
  const ids = [...(root?.querySelectorAll<HTMLElement>('[data-kl-card]') ?? [])].map((e) => e.getAttribute('data-kl-card') ?? '').filter(Boolean)
  if (ids.length < 2) return ctx.fallback('two match cards')
  const shop = ctx.world.get().meta.shopId
  chosen = ids.includes(shop) ? shop : ids[0]!
  const other = ids.find((x) => x !== chosen)!
  for (const id of [chosen, other]) await ctx.click(`[data-kl-card="${CSS.escape(id)}"] [data-kl="pick"]`)
}

/** no single UMKM holds the whole need: take the split suggestion (each UMKM gets at most its own stock, the rest is
 *  named as still missing); only when no split is offered, pick the offer */
async function order(ctx: StoryCtx): Promise<void> {
  if (!chosen) return ctx.fallback('no chosen offer')
  if (await ctx.find('[data-kl="split-use"]', 1500)) await ctx.click('[data-kl="split-use"]')
  else await ctx.click(`[data-kl-offer="${CSS.escape(chosen)}"] [data-kl="choose"]`)
  await ctx.click('[data-kl="next"]')
  await ctx.focus('[data-kl="pagu"]', 1200)
  await ctx.click('[data-kl="next"]')
  await ctx.click('[data-kl="order"]')
}

/** flip to the SME side and open the new order there */
async function toUmkm(ctx: StoryCtx): Promise<void> {
  await ctx.world.settled()
  if (ctx.phone() && (await ctx.find('[data-kl="new-order-pill"]', 2500))) await ctx.click('[data-kl="new-order-pill"]')
  else await ctx.click('[data-kl="side-toggle"]')
  if (!(await ctx.find('[data-kl="umkm"]', 15000))) return ctx.fallback('[data-kl="umkm"]')
  const id = storyOrder(ctx)
  if (!id) return ctx.fallback('story order')
  if (!(await ctx.find(`[data-kl-umkm-order="${CSS.escape(id)}"]`, 1500))) await ctx.click(`[data-kl-note="${CSS.escape(id)}"]`)
  await ctx.focus(`[data-kl-umkm-order="${CSS.escape(id)}"]`, 1200)
}

/** confirm in full when the stock covers it, else confirm the available part (the SME's own numbers) */
async function confirm(ctx: StoryCtx): Promise<void> {
  const id = storyOrder(ctx)
  if (!id) return ctx.fallback('story order')
  const od = `[data-kl-umkm-order="${CSS.escape(id)}"]`
  const full = await ctx.find(`${od} [data-kl="umkm-confirm"]`, 3000)
  if (full && !(full as HTMLButtonElement).disabled) await ctx.click(`${od} [data-kl="umkm-confirm"]`)
  else {
    await ctx.click(`${od} [data-kl="umkm-partial"]`)
    await ctx.click(`${od} [data-kl="umkm-confirm-partial"]`)
  }
  await ctx.world.settled()
}

async function pay(ctx: StoryCtx): Promise<void> {
  await ctx.click('[data-kl="side-toggle"]')
  if (!(await ctx.find('[data-kl-face-h="pemda"]', 10000))) return ctx.fallback('pemda face')
  const id = storyOrder(ctx)
  if (!id) return ctx.fallback('story order')
  await ctx.click(`[data-kl-order="${CSS.escape(id)}"] [data-kl="pay"]`, 6000)
  await ctx.world.settled()
  if (ctx.world.get().orders.byId[id]?.status !== 'dibayar') ctx.fallback('order not paid')
}

export default defineStory({
  id: 'katalog-lokal-darurat',
  product: 'katalog-lokal',
  title: { id: 'Belanja darurat dari UMKM lokal', en: 'An emergency purchase from local SMEs' },
  summary: {
    id: 'Kebutuhan karung pasir dan terpal ditulis biasa, dicocokkan dengan UMKM terverifikasi, dipesan, dikirim dan dibayar.',
    en: 'A need for sandbags and tarps is typed in plain words, matched with verified SMEs, ordered, shipped and paid.',
  },
  duration: 90,
  role: 'ukpbj',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    officer: { name: { id: 'Pejabat pengadaan', en: 'Procurement officer' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Katalog Lokal', en: 'Katalog Lokal AI assistant' }, kind: 'ai' },
    umkm: { name: { id: 'Pemilik UMKM', en: 'SME owner' }, kind: 'citizen' },
  },
  photos: ['kl-karung-pasir', 'kl-terpal'],
  steps: [
    { k: 'beat', title: { id: 'Kebutuhan darurat', en: 'An emergency need' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Sungai naik. BPBD butuh dua ribu karung pasir dan lima puluh terpal dalam dua hari, dan ingin uangnya berputar di daerah sendiri.',
        en: 'The river is rising. The disaster agency needs two thousand sandbags and fifty tarps in two days, and wants the money to stay in the region.',
      },
      audio: 'kl-01',
      block: false,
    },
    {
      k: 'photo',
      asset: 'kl-karung-pasir',
      fallback: 'none',
      caption: { id: 'Stok karung pasir di gudang UMKM. Ilustrasi AI, simulasi.', en: 'Sandbags in an SME warehouse. AI illustration, simulated.' },
      hold: 600,
    },
    { k: 'click', sel: '[data-hotspot="kl-example"]' },
    { k: 'await', sel: '[data-kl="spec"]', timeout: 10000 },
    { k: 'focus', sel: '[data-kl="spec"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Dari kalimat biasa, spesifikasi tersusun: barang, jumlah, kecamatan dan tenggat, ditandai darurat.',
        en: 'From a plain sentence the specification is drafted: items, quantities, district and deadline, flagged as an emergency.',
      },
      audio: 'kl-02',
      block: false,
    },
    { k: 'click', sel: '[data-kl="publish"]' },
    { k: 'await', sel: '[data-kl="match-board"]', timeout: 12000 },

    { k: 'beat', title: { id: 'UMKM lokal terverifikasi', en: 'Verified local SMEs' } },
    { k: 'focus', sel: '[data-kl="match-board"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Yang tampil hanya UMKM terverifikasi, masing-masing dengan skor kecocokan, jarak dan stok. Yang belum lolos verifikasi menunggu di Kenal Mitra.',
        en: 'Only verified SMEs show, each with its match score, distance and stock. Those not yet verified wait in Kenal Mitra.',
      },
      audio: 'kl-03',
      block: false,
    },
    { k: 'run', label: 'pick', fn: pickTwo },
    { k: 'click', sel: '[data-kl="compare"]' },
    { k: 'await', sel: '[data-kl="compare-drawer"]', timeout: 8000 },
    { k: 'focus', sel: '.dk-kl-cmp-cols' },
    { k: 'focus', sel: '[data-kl="split"]' },
    {
      k: 'say',
      speaker: 'officer',
      text: {
        id: 'Dua penawaran berdampingan: harga satuan, stok dan perkiraan kirim. Stok satu UMKM tidak cukup, jadi saya pakai usulan bagi pesanan: tiap UMKM sebanyak stoknya, sisanya tercatat untuk dibeli terpisah. Lalu cek pagunya.',
        en: "Two offers side by side: unit price, stock and delivery estimate. No single SME has enough stock, so I use the split suggestion: each SME up to its own stock, the rest noted to buy separately. Then I check the budget.",
      },
      audio: 'kl-04',
      block: false,
    },
    { k: 'run', label: 'order', fn: order },
    { k: 'await', event: 'order.created', timeout: 8000 },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Pesanan ke tiap UMKM dikirim dalam pagu anggaran. Keputusannya tetap pada pejabat pengadaan.', en: 'An order goes to each SME within the budget. The decision stays with the procurement officer.' },
      audio: 'kl-05',
      block: false,
    },

    { k: 'beat', title: { id: 'Di HP pemilik UMKM', en: "On the SME owner's phone" } },
    { k: 'run', label: 'umkm', fn: toUmkm },
    {
      k: 'say',
      speaker: 'umkm',
      text: { id: 'Ada pesanan dari Pemda, sebanyak stok yang saya punya. Saya konfirmasi lalu kirim hari ini juga.', en: 'An order from the local government, as much as I have in stock. I confirm it and ship it today.' },
      audio: 'kl-06',
      block: false,
    },
    { k: 'run', label: 'confirm', fn: confirm },
    { k: 'focus', sel: '[data-kl="receivable"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pesanan resmi yang sudah dikonfirmasi tercatat sebagai piutang dari Pemda. Pemiliknya bisa memakai pesanan ini untuk mengajukan modal kerja di Rapor Usaha.',
        en: 'A confirmed official order is recorded as a receivable from the government. The owner can use it to apply for working capital in Rapor Usaha.',
      },
      audio: 'kl-06b',
      block: false,
    },
    { k: 'run', label: 'ship', fn: async (ctx) => {
      const id = storyOrder(ctx)
      if (!id) return ctx.fallback('story order')
      await ctx.click(`[data-kl-umkm-order="${CSS.escape(id)}"] [data-kl="umkm-ship"]`)
      await ctx.world.settled()
    } },
    {
      k: 'photo',
      asset: 'kl-terpal',
      fallback: 'none',
      caption: { id: 'Terpal siap dikirim. Ilustrasi, simulasi.', en: 'Tarps ready to ship. Illustration, simulated.' },
      hold: 600,
    },

    { k: 'beat', title: { id: 'Diterima dan dibayar', en: 'Received and paid' } },
    { k: 'run', label: 'pay', fn: pay },
    { k: 'focus', sel: '[data-kl="outcome"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Bagian UMKM ini diterima dan dibayar; pesanan ke UMKM lain berjalan dengan cara yang sama. Kartu hasil menunjukkan berapa rupiah tinggal di daerah, ke berapa UMKM lokal di berapa kecamatan, dan jejak siapa memutuskan apa dan kapan. Semua data dan foto di cerita ini simulasi.',
        en: "This SME's share is received and paid; the order to the other SME runs the same way. The result card shows how many rupiah stay in the region, with how many local SMEs in how many districts, and the trail of who decided what and when. All data and photos in this story are simulated.",
      },
      audio: 'kl-07',
    },
  ],
})

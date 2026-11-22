/**
 * demos/pantau-merek/story.ts — Mode Cerita of Pantau Merek (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * one flood morning of the shop, ±90 s at 1×. Lazy chunk (registry import.meta.glob); imports only defineStory + types.
 *
 * The flood cuts the roads → delivery complaints spike across marketplace, map reviews and social channels (handles
 * masked) → the alert names the cause → the AI groups the complaints → the brand manager drafts a notice with free
 * delivery, which needs the owner → the owner sees the affected orders and approves → the notice goes out on every
 * channel (also the Kasir receipt of Toko Autopilot) → five personal replies at once → the reputation score recovers.
 *
 * Hooks are Pantau Merek's own data-pm (plus the offer chip class); the sheet closes with its own close button (Esc
 * would also close the story).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** close the open sheet (Cluster / announcement drawer, a dialog portal) with its own close button */
async function closeSheet(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('[data-pm="clusters"], [data-pm="announce"], [data-pm="announce-published"]', 600))) return
  await ctx.click('.dk-ov-head .dk-ibtn')
  await ctx.delay(500)
}

/** a tab of the product (Pantauan · Ulasan · Kompetitor) */
const tab = (id: 'pantauan' | 'ulasan' | 'kompetitor') => `.dk-pm-tabs [role="tab"][id$="-t-${id}"]`

export default defineStory({
  id: 'pantau-merek-banjir',
  product: 'pantau-merek',
  title: { id: 'Lonjakan keluhan saat banjir, ditangani dalam satu pagi', en: 'A flood-day complaint spike, handled in one morning' },
  summary: {
    id: 'Keluhan pengiriman melonjak karena banjir; AI mengelompokkannya, pemilik menyetujui gratis ongkir, lima balasan personal terkirim, reputasi pulih.',
    en: 'Delivery complaints spike with the flood; the AI groups them, the owner approves free delivery, five personal replies go out and the reputation recovers.',
  },
  duration: 90,
  role: 'brand-manager',
  q: { tab: 'pantauan' },
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    ai: { name: { id: 'Analis AI Pantau Merek', en: 'Pantau Merek AI analyst' }, kind: 'ai' },
    manager: { name: { id: 'Brand manager toko', en: 'Shop brand manager' }, kind: 'officer' },
    owner: { name: { id: 'Pemilik toko', en: 'Shop owner' }, kind: 'leader' },
  },
  photos: ['pm-ulasan-kemasan-rusak'],
  // the first-visit clock autoplay flag never lands on the visitor's session (storage guard)
  storageKeys: ['gamada:pm:autoplay'],
  steps: [
    { k: 'beat', title: { id: 'Pagi banjir, keluhan naik', en: 'A flood morning, complaints rise' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pantau Merek membaca sebutan toko dari marketplace, ulasan peta, Instagram, X dan TikTok dalam satu aliran. Nama akun pelanggan selalu disamarkan.',
        en: 'Pantau Merek reads what people say about the shop on marketplaces, map reviews, Instagram, X and TikTok in one stream. Customer handles are always masked.',
      },
      audio: 'pm-01',
      block: false,
    },
    { k: 'focus', sel: '[data-pm="stream"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Banjir pukul 07.06 menutup jalan ke beberapa desa. Kita lompat ke saat keluhan pengiriman menumpuk.', en: 'The 07:06 flood closes the roads to several villages. We jump to the moment delivery complaints pile up.' },
      audio: 'pm-02',
    },
    { k: 'click', sel: '[data-pm="jump-spike"]' },
    { k: 'await', sel: '[data-pm="alert"]', timeout: 12000 },
    { k: 'focus', sel: '[data-pm="alert-meta"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Lonjakan terdeteksi: keluhan pengiriman jauh di atas pola dua jam biasanya. Penyebabnya banjir di jalur kirim, bukan layanan toko.',
        en: 'Spike detected: delivery complaints far above the usual two-hour pattern. The cause is the flood on the delivery routes, not the shop service.',
      },
      audio: 'pm-03',
    },
    {
      k: 'photo',
      asset: 'pm-ulasan-kemasan-rusak',
      fallback: 'none',
      caption: { id: 'Foto dari ulasan pelanggan: kardus kiriman penyok. Ilustrasi AI, simulasi.', en: 'Photo from a customer review: a dented delivery box. AI illustration, simulated.' },
      hold: 600,
    },

    { k: 'beat', title: { id: 'Kelompokkan, lalu umumkan', en: 'Group, then announce' } },
    { k: 'click', sel: '[data-pm="cluster"]' },
    { k: 'await', sel: '.dk-pm-cl', timeout: 12000 },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Keluhan saya kelompokkan per masalah, lengkap dengan contoh ulasan dan jumlahnya. Satu pengumuman bisa menjawab semuanya.',
        en: 'I grouped the complaints by issue, each with sample reviews and a count. One notice can answer all of them.',
      },
      audio: 'pm-04',
      block: false,
    },
    { k: 'focus', sel: '[data-pm="clusters"]' },
    { k: 'click', sel: '[data-pm="announce-suggest"]' },
    { k: 'await', sel: '[data-pm="announce-text"]', timeout: 12000 },
    { k: 'say', speaker: 'manager', text: { id: 'Untuk pesanan yang tertahan, saya tawarkan gratis ongkir.', en: 'For the delayed orders I offer free delivery.' }, audio: 'pm-05', block: false },
    { k: 'click', sel: '.dk-pm-offer.is-gratis-ongkir' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Gratis ongkir memotong margin, jadi sistem meminta persetujuan pemilik. AI tidak menerbitkan apa pun sendiri.', en: 'Free delivery cuts the margin, so the system asks the owner first. The AI never publishes anything by itself.' },
      audio: 'pm-06',
    },
    { k: 'click', sel: '[data-pm="ask-owner"]' },
    { k: 'run', label: 'close-sheet', fn: closeSheet },

    { k: 'beat', title: { id: 'Pemilik memutuskan', en: 'The owner decides' } },
    { k: 'await', sel: '[data-pm="owner-approve"]', timeout: 12000 },
    { k: 'focus', sel: '[data-pm="owner-orders"]' },
    {
      k: 'say',
      speaker: 'owner',
      text: { id: 'Pesanan dan nilai yang tertahan banjir terlihat di sini. Gratis ongkir saya setujui.', en: 'The orders and value held up by the flood are right here. I approve free delivery.' },
      audio: 'pm-07',
      block: false,
    },
    { k: 'click', sel: '[data-pm="owner-approve"]' },
    { k: 'click', sel: '[data-pm="announce-publish"]' },
    { k: 'await', sel: '[data-pm="announce-published"]', timeout: 10000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pengumuman terbit di marketplace, media sosial, ulasan peta, status WA, sampai struk kasir toko. Persetujuan pemilik tercatat.',
        en: "The notice goes out on marketplaces, social media, map reviews, WA status and even the shop's till receipts. The owner's approval is on record.",
      },
      audio: 'pm-08',
    },
    { k: 'run', label: 'close-sheet', fn: closeSheet },

    { k: 'beat', title: { id: 'Lima balasan sekaligus', en: 'Five replies at once' } },
    { k: 'click', sel: tab('ulasan') },
    { k: 'await', sel: '[data-pm="reviews"]', timeout: 10000 },
    { k: 'click', sel: '[data-pm="select-alert-5"]' },
    { k: 'click', sel: '[data-pm="bulk-open"]' },
    { k: 'await', sel: '.dk-pm-draft:nth-child(5) [data-pm="draft"]', timeout: 10000 },
    { k: 'focus', sel: '[data-pm="drafts"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Lima draf, masing-masing menyebut nomor pesanan, barang dan desanya sendiri. Sapaannya tetap "Kak" dengan nama akun yang disamarkan.',
        en: 'Five drafts, each naming its own order number, item and village. The greeting stays personal, with the masked handle.',
      },
      audio: 'pm-09',
    },
    { k: 'click', sel: '[data-pm="bulk-send"]' },
    { k: 'await', event: 'brand.replied', timeout: 8000 },

    { k: 'beat', title: { id: 'Reputasi mulai pulih', en: 'The reputation starts to recover' } },
    { k: 'click', sel: tab('pantauan') },
    { k: 'click', sel: '[data-pm="ahead30"]' },
    { k: 'click', sel: '[data-pm="ahead30"]' },
    { k: 'focus', sel: '[data-pm="rep-chart"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Satu jam kemudian keluhan berhenti dan skor reputasi kembali ke angka akhir kemarin. Lima balasan personal tadi selesai dalam semenit; satu per satu biasanya ±40 menit kerja staf. Semua akun, ulasan dan foto di cerita ini simulasi.',
        en: 'An hour later the complaints stop and the reputation score is back at last night’s level. Those five personal replies took a minute; one by one they usually take about 40 minutes of staff time. Every account, review and photo in this story is simulated.',
      },
      audio: 'pm-10',
    },
  ],
})

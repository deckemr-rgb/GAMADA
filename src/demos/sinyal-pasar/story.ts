/**
 * demos/sinyal-pasar/story.ts — Mode Cerita of Sinyal Pasar (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * one flood morning on the price desk, ±85 s at 1×. Lazy chunk (registry import.meta.glob); imports only defineStory +
 * types.
 *
 * Daily prices against their seasonal band → the flood cuts supply → an anomaly with its 14-day forecast, broken down
 * by factor, backed by the enumerator's stall photo → the Trade Office recommends a market operation (effect and
 * subsidy computed) and sends it to Meja Pimpinan (the head decides) → the operation simulator flattens the curve →
 * a subscribed shop owner gets the early warning before restocking.
 *
 * Hooks are Sinyal Pasar's own data-sp / data-tour; the drawer closes through its own "Lihat di Operasi Pasar" button.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** the first line of the "Anomali harga" card (its own open button) */
const ANOM = '[data-tour="sp-anomaly"] .dk-sp-alert'

/** a shop owner with a matching SKU prepares the purchase order early; otherwise the alert itself is the point */
async function preparePo(ctx: StoryCtx): Promise<void> {
  if (await ctx.find('[data-sp="prepare-po"]', 1500)) await ctx.click('[data-sp="prepare-po"]')
}

export default defineStory({
  id: 'sinyal-pasar-banjir',
  product: 'sinyal-pasar',
  title: { id: 'Harga cabai naik karena banjir, terbaca sebelum melonjak', en: 'Flood pushes chilli prices up, read before the spike' },
  summary: {
    id: 'Anomali harga sesudah banjir, prakiraan 14 hari dengan bukti survei lapak, rekomendasi operasi pasar ke pimpinan, dan peringatan dini untuk UMKM.',
    en: 'A price anomaly after the flood, a 14-day forecast backed by a stall survey, a market operation recommended to the head, and an early warning for SMEs.',
  },
  duration: 85,
  role: 'disperindag',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    ai: { name: { id: 'Analis AI Sinyal Pasar', en: 'Sinyal Pasar AI analyst' }, kind: 'ai' },
    kabid: { name: { id: 'Kepala Bidang Perdagangan, Disperindag', en: 'Head of Trade, Trade & Industry Office' }, kind: 'officer' },
    warung: { name: { id: 'Pemilik warung makan', en: 'Food stall owner' }, kind: 'citizen' },
  },
  photos: ['sp-pasar-lapak', 'sp-pasar-cabai'],
  // the first-visit clock autoplay flag of the story canvas never lands on the visitor's session (storage guard)
  storageKeys: ['gamada:sp:autoplay'],
  steps: [
    { k: 'beat', title: { id: 'Harga pagi ini', en: "This morning's prices" } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pukul 07.00. Sinyal Pasar membaca harga harian bahan pokok di setiap pasar, lalu membandingkannya dengan pola musimannya.',
        en: 'It is 07:00. Sinyal Pasar reads the daily staple prices at every market and compares them with their seasonal pattern.',
      },
      audio: 'sp-01',
      block: false,
    },
    { k: 'focus', sel: '.dk-sp-boardbox' },

    { k: 'beat', title: { id: 'Banjir dan anomali', en: 'Flood and anomaly' } },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Banjir memutus jalan dari sentra cabai dan sawah. Dampaknya ke harga terbaca dalam hitungan menit.', en: 'The flood cuts the roads from the chilli farms and rice fields. Its effect on prices shows within minutes.' },
      audio: 'sp-02',
      block: false,
    },
    { k: 'click', sel: '[data-sp="play-flood"]' },
    { k: 'await', event: 'flood.alert', timeout: 10000 },
    { k: 'setClock', t: '07:05' },
    { k: 'await', sel: ANOM, timeout: 12000 },
    { k: 'focus', sel: '[data-tour="sp-anomaly"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Anomali: harga di pasar yang terdampak sudah keluar dari pita musimannya. Prakiraan puncaknya beberapa hari lagi.',
        en: 'Anomaly: prices at the affected markets have left their seasonal band. The forecast peak is a few days away.',
      },
      audio: 'sp-03',
    },
    { k: 'click', sel: `${ANOM} button` },
    { k: 'await', sel: '[data-sp="detail"]', timeout: 10000 },
    { k: 'focus', sel: '[data-sp="survey-photo"]' },
    {
      k: 'photo',
      asset: 'sp-pasar-lapak',
      fallback: 'none',
      caption: { id: 'Foto survei lapak dari petugas pencatat harga. Ilustrasi AI, simulasi.', en: "The price enumerator's stall survey photo. AI illustration, simulated." },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Setiap angka punya jejak: jam catat, nama pasar, dan foto lapak dari petugas di lapangan.', en: 'Every number has a trail: the time it was recorded, the market, and the stall photo from the field.' },
      audio: 'sp-04',
      block: false,
    },
    { k: 'focus', sel: '[data-sp="factor-sum"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: { id: 'Prakiraan 14 hari ini saya urai per faktor, jadi kenaikannya bisa dijelaskan di rapat, bukan sekadar ditebak.', en: 'I break this 14-day forecast down by factor, so the rise can be explained in a meeting instead of guessed.' },
      audio: 'sp-05',
    },

    { k: 'beat', title: { id: 'Rekomendasi ke pimpinan', en: 'A recommendation for the head' } },
    { k: 'click', sel: '[data-tour="sp-recommend"]' },
    { k: 'await', sel: '[data-sp="rekom-effect"]', timeout: 8000 },
    { k: 'focus', sel: '[data-sp="rekom-effect"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Operasi pasar dihitung langsung: efeknya ke harga, puncak sebelum dan sesudah, dan biaya subsidinya.', en: 'The market operation is costed on the spot: its price effect, the peak before and after, and the subsidy.' },
      audio: 'sp-06',
      block: false,
    },
    { k: 'click', sel: '[data-sp="send-meja"]' },
    { k: 'await', sel: '[data-sp="rekom-status"]', timeout: 8000 },
    {
      k: 'say',
      speaker: 'kabid',
      text: { id: 'Saya kirim ke Meja Pimpinan. Keputusannya tetap di pimpinan, dan angka ini jadi bahan rapat pengendalian inflasi.', en: 'I send it to Meja Pimpinan. The decision stays with the head, and these numbers go to the inflation control meeting.' },
      audio: 'sp-07',
    },

    { k: 'beat', title: { id: 'Efeknya terukur', en: 'The effect, measured' } },
    { k: 'click', sel: '[data-sp="open-ops"]' },
    { k: 'await', sel: '[data-sp="simulate"]', timeout: 10000 },
    { k: 'click', sel: '[data-sp="simulate"]' },
    { k: 'await', sel: '[data-sp="sim-result"]', timeout: 8000 },
    { k: 'focus', sel: '[data-tour="sp-simulate"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Simulasi menunjukkan garis harga melandai sesudah operasi pasar. Angka yang sama dibaca Indeks Ekonomi.', en: 'The simulation shows the price line flattening after the market operation. Indeks Ekonomi reads the same numbers.' },
      audio: 'sp-08',
    },

    { k: 'beat', title: { id: 'UMKM ikut tahu', en: 'Small shops hear it too' } },
    { k: 'role', role: 'pemilik-toko' },
    { k: 'await', sel: '[data-tour="sp-umkm-alert"] .dk-sp-bubble', timeout: 15000 },
    { k: 'focus', sel: '[data-tour="sp-umkm-alert"] .dk-sp-bubble' },
    {
      k: 'say',
      speaker: 'warung',
      text: { id: 'Peringatannya masuk sebelum saya belanja stok. Saya siapkan pesanan lebih awal, secukupnya.', en: 'The warning arrives before I restock. I prepare my order early, only what I need.' },
      audio: 'sp-09',
      block: false,
    },
    { k: 'run', label: 'prepare-po', fn: preparePo },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Satu sinyal menggerakkan pemda dan pedagang kecil sekaligus. Semua harga, pasar, dan foto di cerita ini simulasi.', en: 'One signal moves the government and small traders at once. Every price, market figure and photo in this story is simulated.' },
      audio: 'sp-10',
    },
  ],
})

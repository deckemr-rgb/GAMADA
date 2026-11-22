/**
 * demos/indeks-ekonomi/story.ts — Mode Cerita of Indeks Ekonomi (Tahap 13, contract docs/build/tahap13-contract.md §1,
 * §9.1): the regional head's ten minutes on the economy after a flood, ±85 s at 1×. Lazy chunk (registry
 * import.meta.glob); imports only defineStory + types.
 *
 * One index per kecamatan from registered business turnover (small ones hidden) → the flood drops the flooded
 * kecamatan → its drawer: field photo of the delayed harvest, 12-month trend with event markers → a past market
 * operation measured with difference-in-differences (numbers that hold up) → the head issues a recovery instruction
 * to three offices (Meja Pimpinan + Naskah Pintar pick it up) → the policy briefing is ready to export.
 *
 * Hooks are Indeks Ekonomi's own data-ie and tab ids; the drawer closes with its own close button (Esc would also
 * close the story).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** the flooded kecamatan the banner selected, in the ranking list */
const PICKED = '[data-ie="rank"] li.is-sel'

/** close the kecamatan drawer (a dialog portal) with its own close button */
async function closeDrawer(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('[data-ie="drawer"]', 600))) return
  await ctx.click('.dk-ov-head .dk-ibtn')
  await ctx.delay(500)
}

export default defineStory({
  id: 'indeks-ekonomi-banjir',
  product: 'indeks-ekonomi',
  title: { id: 'Sepuluh menit kepala daerah: ekonomi sesudah banjir', en: "The regional head's ten minutes: the economy after a flood" },
  summary: {
    id: 'Banjir menekan indeks kecamatan; bukti lapangan dan tren 12 bulan menjelaskannya; program lalu terukur; kepala daerah memberi instruksi pemulihan.',
    en: 'The flood pulls a district index down; field evidence and a 12-month trend explain it; a past programme is measured; the head issues a recovery instruction.',
  },
  duration: 85,
  role: 'kepala-daerah',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    head: { name: { id: 'Kepala daerah', en: 'Regional head' }, kind: 'leader' },
    ai: { name: { id: 'Ekonom AI Indeks Ekonomi', en: 'Indeks Ekonomi AI economist' }, kind: 'ai' },
  },
  photos: ['ie-panen-padi'],
  // the first-visit clock autoplay flag of the story canvas never lands on the visitor's session (storage guard)
  storageKeys: ['gamada:ie:autoplay'],
  steps: [
    { k: 'beat', title: { id: 'Ekonomi daerah dalam satu layar', en: 'The regional economy on one screen' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Indeks Ekonomi merangkum omzet usaha terdaftar per kecamatan menjadi satu indeks bulanan. Kecamatan dengan kurang dari 10 usaha disembunyikan.',
        en: 'Indeks Ekonomi turns registered business turnover per district into one monthly index. Districts with fewer than 10 businesses stay hidden.',
      },
      audio: 'ie-01',
      block: false,
    },
    { k: 'focus', sel: '.dk-ie-kpis' },
    {
      k: 'say',
      speaker: 'head',
      text: { id: 'Waktu saya sepuluh menit. Mana yang turun, kenapa, dan apa yang perlu saya putuskan?', en: 'I have ten minutes. What went down, why, and what do I need to decide?' },
      audio: 'ie-02',
    },

    { k: 'beat', title: { id: 'Banjir menekan omzet', en: 'The flood hits turnover' } },
    { k: 'click', sel: '[data-ie="play-flood"]' },
    { k: 'await', sel: '[data-ie="flood-banner"]', timeout: 12000 },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Banjir masuk. Indeks kecamatan yang tergenang turun dan tercatat sebagai kejadian ekonomi hari ini.', en: "The flood comes in. The flooded districts' index drops and is logged as today's economic event." },
      audio: 'ie-03',
      block: false,
    },
    { k: 'click', sel: '[data-ie="flood-banner"]' },
    { k: 'await', sel: `${PICKED} button`, timeout: 15000 },
    { k: 'focus', sel: PICKED },
    { k: 'click', sel: `${PICKED} button` },
    { k: 'await', sel: '[data-ie="drawer-photo"]', timeout: 10000 },
    { k: 'focus', sel: '[data-ie="drawer-photo"]' },
    {
      k: 'photo',
      asset: 'ie-panen-padi',
      fallback: 'none',
      caption: { id: 'Foto lapangan: sawah siap panen di kecamatan yang tergenang. Ilustrasi, simulasi.', en: 'Field photo: ripe rice fields in a flooded district. Illustration, simulated.' },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Panen di kecamatan ini tertunda, jadi omzet UMKM bulan ini turun. Grafik 12 bulan menandai peringatan banjir hari ini, jadi penurunannya terbaca bersama penyebabnya.',
        en: "The harvest here is delayed, so this month's small business turnover drops. The 12-month chart marks today's flood warning, so the drop reads together with its cause.",
      },
      audio: 'ie-04',
      block: false,
    },
    { k: 'focus', sel: '[data-ie="drawer-index"]' },
    { k: 'run', label: 'close-drawer', fn: closeDrawer },

    { k: 'beat', title: { id: 'Program yang terbukti', en: 'A programme that worked' } },
    { k: 'click', sel: '#dk-ie-tab-dampak' },
    { k: 'await', sel: '[data-ie="measure"]', timeout: 10000 },
    { k: 'click', sel: '[data-ie="measure"]' },
    { k: 'await', sel: '[data-ie="impact"]', timeout: 8000 },
    { k: 'focus', sel: '[data-ie="impact"] .dk-ie-stats' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Operasi pasar sebelumnya diukur dengan selisih-ganda: pasar yang mendapat operasi dibandingkan dengan pasar lain. Angka seperti ini bisa dipertanggungjawabkan.',
        en: 'The earlier market operation is measured with difference-in-differences: the markets that got it against the others. Numbers like these hold up to scrutiny.',
      },
      audio: 'ie-05',
    },
    { k: 'focus', sel: '[data-ie="pretrend"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Tren sebelum program ikut diperiksa. Bila kedua kelompok sudah bergerak berbeda sebelum operasi, layar menandainya, bukan menyembunyikannya.',
        en: 'The trend before the programme is checked too. If the two groups already moved apart before the operation, the screen flags it instead of hiding it.',
      },
      audio: 'ie-05b',
      block: false,
    },

    { k: 'beat', title: { id: 'Keputusan pimpinan', en: "The head's decision" } },
    { k: 'click', sel: '#dk-ie-tab-ringkasan' },
    { k: 'await', sel: '[data-ie="instruct"]', timeout: 12000 },
    { k: 'click', sel: '[data-ie="instruct"]' },
    { k: 'await', sel: '[data-ie="instruct-dialog"]', timeout: 8000 },
    {
      k: 'say',
      speaker: 'head',
      text: { id: 'Dinas Koperasi, Disperindag dan Bappeda: siapkan langkah pemulihan untuk kecamatan dengan indeks terendah.', en: 'Cooperatives Office, Trade Office and Bappeda: prepare recovery steps for the district with the lowest index.' },
      audio: 'ie-06',
      block: false,
    },
    { k: 'focus', sel: '[data-ie="instruct-dialog"]' },
    { k: 'click', sel: '[data-ie="instruct-send"]' },
    { k: 'await', sel: '[data-ie="briefing"]', timeout: 10000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Instruksi tercatat dan masuk ke Meja Pimpinan; Naskah Pintar menyiapkan suratnya. Briefing kebijakan siap diekspor. Semua angka dan foto di cerita ini simulasi.',
        en: 'The instruction is on record and reaches Meja Pimpinan; Naskah Pintar prepares the letter. The policy briefing is ready to export. Every number and photo in this story is simulated.',
      },
      audio: 'ie-07',
    },
  ],
})

/**
 * demos/cek-berkas/story.ts — Mode Cerita of Cek Berkas (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * one morning at two desks, ±80 s at 1×. Lazy chunk (registry import.meta.glob); imports only defineStory and types
 * (§9.1 #2). Runs on a clean 'story' world; the visitor's sandbox comes back afterwards.
 *
 * Licensing desk: a specimen ID card is read field by field (confidence, NIK vs birth date, name vs family card) →
 * a business permit file (the fictional CV's deed of establishment) is read the same way → the deliberately edited ID
 * card lights up the tamper heatmap and goes to a manual check (the officer decides). Social Affairs: 50 flood-aid
 * applicant files in seconds, duplicate NIKs and addresses outside the flood zone flagged.
 *
 * Hooks: the gallery's data-doc, the kit hotspot data-hotspot="cek-go" (verify / run) and the mode switch
 * data-tour="cb-bulk". The clock starts at 07.01, so the demo's own 07.00 autoplay stays off during the story.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** pick a specimen in the gallery and wait for its verdict (the old verdict leaves first) */
async function verify(ctx: StoryCtx, doc: string): Promise<void> {
  const sel = `.dk-cb-gallery [data-doc="${doc}"]`
  if (!(await ctx.click(sel, 6000))) return
  if (!(await ctx.find(`${sel}[aria-pressed="true"]`, 4000))) ctx.fallback(`${sel} pressed`)
  await ctx.delay(300)
  if (!(await ctx.find('.dk-cb-verdict', 15000))) ctx.fallback('.dk-cb-verdict')
}

export default defineStory({
  id: 'cek-berkas-loket',
  product: 'cek-berkas',
  title: { id: 'Berkas warga diperiksa dalam hitungan detik', en: 'Citizen files checked in seconds' },
  summary: {
    id: 'KTP dan berkas izin usaha dibaca per isian, KTP yang diedit tertangkap peta panas, lalu 50 berkas bansos banjir diperiksa sekaligus.',
    en: 'An ID card and a business permit file are read field by field, an edited ID card is caught by the heatmap, then 50 flood-aid files are checked at once.',
  },
  duration: 80,
  role: 'perizinan',
  clock: '07:01',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    loket: { name: { id: 'Petugas loket perizinan', en: 'Licensing desk officer' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Cek Berkas', en: 'Cek Berkas AI assistant' }, kind: 'ai' },
  },
  // the demo's own session memory (checks, bulk run, mode, autoplay flag) stays apart from the visitor's
  storageKeys: ['gamada:cb:session', 'gamada:cb:mode', 'gamada:cb:autoplay'],
  steps: [
    { k: 'beat', title: { id: 'Loket perizinan', en: 'The licensing desk' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Loket perizinan pagi ini. Pemohon menyerahkan KTP dan berkas izin usaha. Petugas tidak perlu mengetik ulang apa pun.',
        en: 'The licensing desk this morning. An applicant hands in an ID card and a business permit file. The officer retypes nothing.',
      },
      audio: 'cb-01',
      block: false,
    },
    { k: 'click', sel: '[data-hotspot="cek-go"]' },
    { k: 'await', sel: '.dk-cb-verdict', timeout: 15000 },
    { k: 'focus', sel: '.dk-cb-verdict' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Setiap isian terbaca lengkap dengan tingkat keyakinannya. NIK cocok dengan tanggal lahir dan nama tercantum di KK: berkas lengkap.',
        en: 'Every field is read with its confidence. The NIK matches the birth date and the name is on the family card: the file is complete.',
      },
      audio: 'cb-02',
    },
    { k: 'run', label: 'akta', fn: (ctx) => verify(ctx, 'akta-cv-tirta-karya') },
    { k: 'focus', sel: '.dk-cb-verdict' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Bukan hanya KTP. Akta pendirian dan kartu NPWP badan dari berkas izin usaha dibaca dengan cara yang sama.',
        en: 'Not only ID cards. The deed of establishment and the company tax card in a permit file are read the same way.',
      },
      audio: 'cb-03',
    },
    { k: 'run', label: 'edited', fn: (ctx) => verify(ctx, 'ktp-siti-edit') },
    { k: 'await', sel: '.dk-cb-verdict.is-cek-manual', timeout: 8000 },
    { k: 'focus', sel: '.dk-cb-single .dk-doc' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'KTP ini sengaja diedit: tanggal lahirnya tidak cocok dengan kode di NIK, dan peta panas menandai area yang ditempel. Statusnya Perlu Cek Manual.',
        en: 'This ID card was deliberately edited: the birth date does not match the code in the NIK, and the heatmap marks the pasted area. Status: Needs manual check.',
      },
      audio: 'cb-04',
    },
    {
      k: 'say',
      speaker: 'loket',
      text: { id: 'AI tidak memvonis. Saya yang memanggil pemohon dan meminta dokumen aslinya.', en: 'The AI does not pass judgement. I call the applicant in and ask for the original document.' },
      audio: 'cb-05',
    },

    { k: 'beat', title: { id: 'Dinas Sosial: 50 berkas sekaligus', en: 'Social Affairs: 50 files at once' } },
    { k: 'role', role: 'dinsos' },
    { k: 'await', sel: '.dk-cb-bulk [data-hotspot="cek-go"]', timeout: 12000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Di Dinas Sosial, 50 berkas pendaftar bansos banjir masuk sekaligus. Satu tombol memeriksa semuanya.',
        en: 'At Social Affairs, 50 flood-aid applicant files arrive at once. One button checks them all.',
      },
      audio: 'cb-06',
      block: false,
    },
    { k: 'click', sel: '.dk-cb-bulk [data-hotspot="cek-go"]' },
    // the run is done when the export button leads (about 8 s for the 50 cards)
    { k: 'await', sel: '.dk-cb-bulk [data-cb="csv"]', timeout: 30000 },
    { k: 'focus', sel: '.dk-cb-card.is-ganda' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Selesai dalam hitungan detik. Pasangan NIK ganda dan alamat di luar zona banjir Siaga Wilayah ditandai untuk diperiksa petugas.',
        en: "Done in seconds. Pairs that share a NIK and addresses outside Siaga Wilayah's flood zone are flagged for an officer to check.",
      },
      audio: 'cb-07',
    },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Setiap hasil tercatat di log audit dan bisa diekspor. Semua KTP, NIK dan berkas di cerita ini spesimen simulasi.',
        en: 'Every result is logged for audit and can be exported. All ID cards, NIKs and files in this story are simulated specimens.',
      },
      audio: 'cb-08',
    },
  ],
})

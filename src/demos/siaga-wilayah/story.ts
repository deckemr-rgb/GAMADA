/**
 * demos/siaga-wilayah/story.ts — Mode Cerita of Siaga Wilayah (Tahap 13, contract docs/build/tahap13-contract.md §9.1):
 * one flood morning seen from the disaster agency (BPBD) desk, ±85 s at 1×. Lazy chunk (registry import.meta.glob).
 *
 * The gauge camera shows the river high → the 6-hour forecast runs on the map → the AI drafts the early warning
 * (regional-language line included) → it goes out to district / village heads and residents (read ticks, chain
 * effects) → the field teams leave with their ETAs → half an hour later the citizens' photo reports confirm the
 * forecast on the ground.
 *
 * Imports: defineStory and types only (contract §9.1 #2). Hooks are the product's own data-sw / data-sg.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** a flood report with a photo (the newest on screen), clicked in the reports list: the map card shows its photo */
async function openPhotoReport(ctx: StoryCtx): Promise<void> {
  const ids = Object.values(ctx.world.get().complaints.byId)
    .filter((c) => c.category === 'banjir' && !!c.photo)
    .sort((a, b) => b.at - a.at)
    .map((c) => `.dk-sg-reports li[data-id="${CSS.escape(c.id)}"] button`)
  const onScreen = () => ids.find((x) => !!ctx.root()?.querySelector(x))
  // the list shows six rows until "show all" is pressed
  if (!onScreen() && ctx.root()?.querySelector('[data-sw="reports-more"][aria-expanded="false"]')) await ctx.click('[data-sw="reports-more"]')
  const sel = onScreen()
  if (!sel) return ctx.fallback('photo report')
  await ctx.click(sel)
  if (!(await ctx.find('.dk-sg [data-evidence]', 8000))) ctx.fallback('report evidence')
}

export default defineStory({
  id: 'siaga-wilayah-banjir',
  product: 'siaga-wilayah',
  title: { id: 'Sungai naik: dari kamera pos pantau sampai tim di lapangan', en: 'The river rises: from the gauge camera to teams on the ground' },
  summary: {
    id: 'BPBD melihat sungai naik, menjalankan prediksi 6 jam, mengirim peringatan dini, memberangkatkan tim, lalu laporan warga berfoto mengonfirmasinya.',
    en: 'The disaster agency sees the river rising, runs the 6-hour forecast, sends the early warning, dispatches teams, then photo reports from citizens confirm it.',
  },
  duration: 85,
  role: 'bpbd',
  clock: '07:00',
  ecosystems: ['usaha-pintar', 'pasar-daerah'],
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    officer: { name: { id: 'Petugas pusdalops BPBD', en: 'BPBD operations officer' }, kind: 'officer' },
    ai: { name: { id: 'Geo-AI Siaga Wilayah', en: 'Siaga Wilayah Geo-AI' }, kind: 'ai' },
  },
  photos: ['sg-cctv-sungai-siaga-{region}', 'sw-genangan-{region}'],
  steps: [
    { k: 'beat', title: { id: 'Pagi di pos pantau', en: 'Morning at the river gauge' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pukul tujuh pagi, sesudah hujan semalam. Petugas BPBD membuka Siaga Wilayah: peta, muka air sungai dan laporan warga dalam satu layar.',
        en: "Seven in the morning, after a night of rain. The disaster agency's officer opens Siaga Wilayah: the map, the river level and citizen reports on one screen.",
      },
      audio: 'sg-01',
      block: false,
    },
    { k: 'click', sel: '[data-sw="cctv"]' },
    { k: 'await', sel: '[data-sw="cctv-still"]', timeout: 8000 },
    { k: 'focus', sel: '.dk-sg-gauge' },
    {
      k: 'photo',
      asset: 'sg-cctv-sungai-siaga-{region}',
      caption: { id: 'Kamera pos pantau sungai: air cokelat naik mendekati tanggul. Ilustrasi AI, simulasi.', en: 'The river gauge camera: brown water rising towards the embankment. AI illustration, simulated.' },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'officer',
      text: { id: 'Muka air di atas batas siaga dan terus naik. Saya jalankan prediksi enam jam ke depan.', en: 'The level is above the watch mark and still rising. I run the six-hour forecast.' },
      audio: 'sg-02',
    },

    { k: 'beat', title: { id: 'Prediksi enam jam', en: 'Six-hour forecast' } },
    { k: 'click', sel: '[data-sw="cta"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Sel hujan bergerak di peta, genangan meluas jam demi jam, dan desa yang akan terendam menyala satu per satu, lengkap dengan perkiraan jam tiba air.',
        en: 'Rain cells move across the map, the flood spreads hour by hour, and the villages that will go under light up one by one, each with the time the water arrives.',
      },
      audio: 'sg-03',
      block: false,
    },
    { k: 'await', sel: '[data-sg-h="6"]', timeout: 20000 },
    { k: 'focus', sel: '.dk-sg-timeline' },

    { k: 'beat', title: { id: 'Peringatan dini', en: 'Early warning' } },
    { k: 'click', sel: '[data-sw="cta"]' },
    { k: 'await', sel: '[data-sw="bc-send"]', timeout: 10000 },
    { k: 'click', sel: '[data-sw="bc-ai"]' },
    { k: 'await', sel: '.dk-sg-aiadd', timeout: 12000 },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Draf peringatan terisi dari model: level, kecamatan, jam tiba air per desa, posko terdekat, dan satu kalimat bahasa daerah untuk warga.',
        en: 'The warning draft fills in from the model: level, districts, the water arrival time per village, the nearest shelter, and one line in the regional language.',
      },
      audio: 'sg-04',
    },
    { k: 'click', sel: '[data-sw="bc-send"]' },
    { k: 'await', sel: '[data-sw="bc-done"]', timeout: 15000 },
    { k: 'focus', sel: '.dk-sg-ticks' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Terkirim ke camat, kepala desa dan HP warga di zona. Centang dibaca menyusul, dan efek berantainya sampai ke Meja Pimpinan, Sapa Warga dan Radar Isu.',
        en: 'Sent to district heads, village heads and residents in the zone. Read ticks follow, and the chain reaches Meja Pimpinan, Sapa Warga and Radar Isu.',
      },
      audio: 'sg-05',
      block: false,
    },
    { k: 'focus', sel: '.dk-sg-chain' },
    { k: 'click', sel: '[data-sw="bc-done"]' },

    { k: 'beat', title: { id: 'Tim berangkat', en: 'Teams on the way' } },
    { k: 'await', sel: '[data-sw="response"]', timeout: 8000 },
    { k: 'focus', sel: '[data-sw="response"]' },
    {
      k: 'say',
      speaker: 'officer',
      text: {
        id: 'Tim reaksi cepat dengan perahu karet ke desa yang paling dulu tergenang, pompa ke desa terpadat, dapur umum ke posko. ETA tiap tim terlihat di sini.',
        en: 'The rapid response team takes a rubber boat to the first village to flood, pumps go to the most crowded one, the field kitchen to the shelter. Each ETA shows here.',
      },
      audio: 'sg-06',
    },
    { k: 'beat', title: { id: 'Warga mengonfirmasi', en: 'Citizens confirm' } },
    { k: 'click', sel: '[data-sw="cta"]' },
    { k: 'await', sel: '.dk-sg-alert .dk-sg-okbadge', timeout: 12000 },
    { k: 'run', label: 'photo-report', fn: openPhotoReport },
    {
      k: 'photo',
      asset: 'sw-genangan-{region}',
      caption: { id: 'Foto warga lewat Sapa Warga, di dalam zona peringatan. Ilustrasi AI, simulasi.', en: 'A citizen photo via Sapa Warga, inside the warning zone. AI illustration, simulated.' },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Lima laporan berdekatan, sebagian berfoto, mengonfirmasi prediksi di lapangan.',
        en: 'Five reports close together, some with photos, confirm the forecast on the ground.',
      },
      audio: 'sg-07',
    },
    { k: 'setClock', t: '08:00' },
    { k: 'focus', sel: '[data-sw="response"]' },
    { k: 'say', speaker: 'narr', text: { id: 'Satu jam kemudian: tim tiba atau hampir tiba di lokasi. Semua data, foto dan pembacaan di cerita ini simulasi.', en: 'An hour later: the teams are on site or about to arrive. All data, photos and readings in this story are simulated.' }, audio: 'sg-08' },
  ],
})

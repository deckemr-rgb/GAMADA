/**
 * demos/juara-jualan/story.ts — Mode Cerita of Juara Jualan (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * one weak sales call to a coached, practised agent, ±85 s at 1×. Lazy chunk (registry import.meta.glob); imports only
 * defineStory and types (contract §1.2), the world comes through ctx.world.
 *
 * The supervisor of a three-branch building-supplies shop opens the day's lowest call → the red moment (an objection
 * left unanswered) with the AI's "should have" line → the masked, consented recording → "Tugaskan coaching" with the
 * three weakest criteria prefilled → as the agent: the new coaching card → a roleplay with the simulated customer,
 * always the good suggestion → the score above the baseline.
 *
 * Hooks are Juara Jualan's own data-jj / data-hotspot / data-coaching. On a phone the list's red "Momen" chip opens
 * the detail drawer at the problem second (same hotspot as the waveform marker on a wide screen).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** open the practice of the coaching card the story just assigned (the agent's newest "baru" card) */
async function openPractice(ctx: StoryCtx): Promise<void> {
  const s = ctx.world.get()
  let best: { at: number; id: string } | null = null
  for (const id of s.coachings.ids) {
    const c = s.coachings.byId[id]
    if (c && c.status === 'baru' && (!best || c.at > best.at || (c.at === best.at && c.id > best.id))) best = { at: c.at, id: c.id }
  }
  if (!best) return ctx.fallback('new coaching card')
  await ctx.click(`[data-coaching="${CSS.escape(best.id)}"] [data-jj="practice"]`, 5000)
}

/** answer the simulated customer with the good suggestion until the practice is scored (6–8 turns) */
async function roleplay(ctx: StoryCtx): Promise<void> {
  for (let i = 0; i < 8 && ctx.alive(); i++) {
    if (await ctx.find('.dk-jj-result', 0)) return
    const chat = await ctx.find('.dk-jj-chat[data-good-chip]', 4000)
    const n = Number(chat?.getAttribute('data-good-chip') ?? 0)
    if (!n) return ctx.fallback('good chip')
    await ctx.click(`.dk-jj-chat .dk-chat-quick .dk-chat-chip:nth-of-type(${n})`, 4000)
  }
  if (!(await ctx.find('.dk-jj-result', 4000))) ctx.fallback('.dk-jj-result')
}

export default defineStory({
  id: 'juara-jualan-coaching',
  product: 'juara-jualan',
  title: { id: 'Satu panggilan lemah jadi coaching yang tepat', en: 'One weak call turned into the right coaching' },
  summary: {
    id: 'Supervisor menemukan detik masalah di rekaman, menugaskan coaching tiga fokus, lalu agen berlatih sampai skornya naik.',
    en: 'The supervisor finds the problem second in the recording, assigns a three-point coaching, and the agent practises until the score goes up.',
  },
  duration: 85,
  role: 'supervisor-sales',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    sup: { name: { id: 'Supervisor penjualan', en: 'Sales supervisor' }, kind: 'officer' },
    agent: { name: { id: 'Agen sales', en: 'Sales agent' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Juara Jualan', en: 'Juara Jualan AI assistant' }, kind: 'ai' },
  },
  steps: [
    { k: 'beat', title: { id: 'Pagi di toko bangunan', en: 'Morning at the building-supplies shop' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Usaha dengan tiga outlet; ini tim penjualan toko bangunannya. Setiap telepon dan chat WA tim penjualan masuk ke sini dan dinilai AI dengan enam kriteria yang sama.',
        en: 'A business with three outlets; this is its building-supplies sales team. Every phone call and WA chat of the sales team lands here and is scored by AI on the same six criteria.',
      },
      audio: 'jj-01',
      block: false,
    },
    { k: 'focus', sel: '.dk-jj-kpis' },
    { k: 'focus', sel: '[data-jj="value"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Untuk pemilik, skor diterjemahkan ke uang: tiap kenaikan sepuluh poin kira-kira menambah dua poin closing, dan baris ini menghitung rupiahnya per bulan. Modelnya ilustrasi, datanya simulasi.',
        en: 'For the owner the score is translated into money: every ten points adds roughly two points of closing, and this line works out the rupiah per month. The model is illustrative, the data simulated.',
      },
      audio: 'jj-01b',
      block: false,
    },
    { k: 'say', speaker: 'sup', text: { id: 'Saya mulai dari percakapan dengan skor terendah hari ini.', en: "I start with today's lowest-scored conversation." }, audio: 'jj-02', block: false },
    { k: 'await', sel: '[data-hotspot="jj-marker-danger"]', timeout: 10000 },
    { k: 'click', sel: '[data-hotspot="jj-marker-danger"]' },
    { k: 'await', sel: '.dk-jj-detail .dk-jj-quote.is-miss' },
    { k: 'focus', sel: '.dk-jj-detail .dk-jj-quote.is-miss' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Di detik ini pelanggan menyampaikan keberatan dan agen tidak menjawabnya. Saya tandai detiknya dan tulis kalimat yang seharusnya.',
        en: 'At this second the customer raises an objection and the agent does not answer it. I mark the second and write what should have been said.',
      },
      audio: 'jj-03',
    },
    { k: 'focus', sel: '.dk-jj-detail [data-jj="rec-meta"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Nomor pelanggan disamarkan, dan pelanggan diberi tahu sejak awal bahwa percakapan direkam.',
        en: 'The customer number is masked, and the customer is told at the start that the conversation is recorded.',
      },
      audio: 'jj-04',
    },

    { k: 'beat', title: { id: 'Coaching tepat sasaran', en: 'Coaching on target' } },
    { k: 'click', sel: '.dk-jj-detail [data-jj="assign"]' },
    { k: 'await', sel: '[data-jj="assign-send"]' },
    { k: 'focus', sel: '.dk-jj-assign' },
    {
      k: 'say',
      speaker: 'sup',
      text: {
        id: 'Tiga fokus terlemah sudah terisi, lengkap dengan contoh kalimat untuk tiap fokus. Tinggal saya kirim.',
        en: 'The three weakest focus areas are filled in, with a model sentence for each. I just send it.',
      },
      audio: 'jj-05',
    },
    { k: 'click', sel: '[data-jj="assign-send"]' },
    { k: 'await', event: 'coaching.assigned' },

    { k: 'beat', title: { id: 'Agen berlatih', en: 'The agent practises' } },
    { k: 'role', role: 'agen-sales' },
    { k: 'await', sel: '[data-jj="practice"]', timeout: 10000 },
    {
      k: 'say',
      speaker: 'agent',
      text: { id: 'Kartu coaching saya masuk. Saya latihan dulu dengan pelanggan simulasi sebelum telepon berikutnya.', en: 'My coaching card is in. I practise with a simulated customer before the next call.' },
      audio: 'jj-06',
      block: false,
    },
    { k: 'run', label: 'open-practice', fn: openPractice },
    { k: 'await', sel: '.dk-jj-chat[data-good-chip]', timeout: 10000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pelanggan simulasi ragu soal harga. Agen menjawab keberatannya, menawarkan manfaat, lalu menutup dengan langkah berikutnya.',
        en: 'The simulated customer hesitates over the price. The agent answers the objection, offers the benefit, then closes with a next step.',
      },
      audio: 'jj-07',
      block: false,
    },
    { k: 'run', label: 'roleplay', fn: roleplay },
    { k: 'focus', sel: '.dk-jj-result' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Skor latihan di atas baseline agen. Hasilnya tercatat di kartu coaching dan papan tim, jadi supervisor melihat coaching itu berhasil, dan pemilik melihat perkiraan tambahan omzetnya di Tim.',
        en: "The practice score is above the agent's baseline. It is recorded on the coaching card and the team board, so the supervisor sees the coaching worked and the owner sees the estimated extra revenue under Team.",
      },
      audio: 'jj-08',
    },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Semua percakapan, nomor dan skor di cerita ini simulasi.', en: 'All conversations, numbers and scores in this story are simulated.' },
      audio: 'jj-09',
    },
  ],
})

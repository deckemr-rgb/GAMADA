/**
 * demos/radar-isu/story.ts — Mode Cerita of Radar Isu (Tahap 13, contract docs/build/tahap13-contract.md §9.1): a viral
 * "the dam has burst" claim handled by the Comms Office (Humas), ±85 s at 1×. Lazy chunk (registry import.meta.glob).
 *
 * The burst of look-alike posts → detected, "perlu verifikasi" (the AI never calls it a hoax by itself) → the
 * comparison evidence: the dam gauge and its camera still vs the citizens' flood photo → who spreads it and where →
 * the AI drafts a counter-message with the comparison photo attached → the head of the office approves it → it goes
 * out on the official channels and sentiment recovers.
 *
 * Imports: defineStory and types only (contract §9.1 #2). Radar Isu is at its size limit: the hooks are the classes
 * and data-testid the product already carries (no new attributes in its first-load chunk), data-ri in the lazy drawer.
 */
import { defineStory } from '../../demo-kit/story/define'

export default defineStory({
  id: 'radar-isu-bendungan',
  product: 'radar-isu',
  title: { id: 'Klaim viral "bendungan jebol": dicek, dibuktikan, diluruskan', en: 'A viral "the dam burst" claim: checked, evidenced, corrected' },
  summary: {
    id: 'Humas melihat klaim menyebar, membandingkannya dengan pos pantau dan foto warga, lalu menerbitkan klarifikasi berfoto yang disetujui atasan.',
    en: 'The Comms Office sees a claim spread, compares it with the gauge and citizen photos, then publishes a clarification with a photo, approved by its head.',
  },
  duration: 85,
  role: 'humas',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    humas: { name: { id: 'Staf Humas Diskominfo', en: 'Comms Office staff' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Radar Isu', en: 'Radar Isu AI assistant' }, kind: 'ai' },
  },
  photos: ['ri-bendungan-normal', 'sw-genangan-{region}'],
  steps: [
    { k: 'beat', title: { id: 'Klaim mulai menyebar', en: 'A claim starts to spread' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pagi hari banjir. Di media sosial dan grup percakapan muncul klaim bahwa bendungan jebol. Staf Humas memantau Radar Isu.',
        en: 'A flood morning. On social media and chat groups a claim appears that the dam has burst. The Comms Office is watching Radar Isu.',
      },
      audio: 'ri-01',
      block: false,
    },
    { k: 'click', sel: '.dk-ri-hoax-cta' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Unggahan dengan kalimat mirip bermunculan dari beberapa akun dalam hitungan menit. Pola ini dihitung sebagai lonjakan.',
        en: 'Posts with near-identical wording appear from several accounts within minutes. The pattern counts as a burst.',
      },
      audio: 'ri-02',
      block: false,
    },
    { k: 'await', sel: '.dk-ri-hoax.is-active', timeout: 25000 },
    { k: 'focus', sel: '.dk-ri-hoax-claim' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Klaim ini perlu verifikasi. Radar Isu tidak memvonis; Humas yang meninjau, dengan bukti di bawahnya.',
        en: 'This claim needs verification. Radar Isu does not pass a verdict; the Comms Office reviews it, with the evidence below.',
      },
      audio: 'ri-03',
    },

    { k: 'beat', title: { id: 'Bukti pembanding', en: 'Comparison evidence' } },
    { k: 'focus', sel: '.dk-ri-evid' },
    { k: 'await', sel: '[data-evidence-compare]', timeout: 10000 },
    { k: 'focus', sel: '[data-evidence-compare]' },
    {
      k: 'photo',
      asset: 'ri-bendungan-normal',
      caption: { id: 'Kamera pos pantau bendungan: muka air normal. Ilustrasi AI, simulasi.', en: 'The dam gauge camera: water at a normal level. AI illustration, simulated.' },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'humas',
      text: {
        id: 'Pos pantau bendungan normal, tidak ada lonjakan. Genangan di foto warga datang dari luapan sungai dan saluran, bukan dari bendungan.',
        en: 'The dam gauge is normal, no surge. The flooding in the citizen photos comes from the river and drains, not from the dam.',
      },
      audio: 'ri-04',
    },
    { k: 'click', sel: '.dk-ri-hoax [data-testid="ri-hoax-sources"]' },
    { k: 'await', sel: '.dk-ov-head', timeout: 10000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Siapa yang menyebarkan, di platform apa, sejak jam berapa. Akun warga biasa disamarkan.',
        en: 'Who spreads it, on which platforms, since when. Ordinary citizens’ accounts are masked.',
      },
      audio: 'ri-05',
    },
    { k: 'click', sel: '.dk-ov-head .dk-ibtn' },
    { k: 'await', sel: '.dk-ov-head', gone: true, timeout: 6000 },

    { k: 'beat', title: { id: 'Kontra-narasi', en: 'Counter-message' } },
    { k: 'click', sel: '.dk-ri-hoax.is-active .dk-ri-hoax-act .dk-btn--primary' },
    { k: 'await', sel: '[data-ri="attach"]', timeout: 15000 },
    { k: 'focus', sel: '.dk-ri-draft' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Draf klarifikasi: rilis pers, caption media sosial dan poin infografis, dengan angka pos pantau dan foto pembanding terlampir.',
        en: 'The clarification draft: a press release, a social caption and infographic points, with the gauge figures and the comparison photo attached.',
      },
      audio: 'ri-06',
    },
    { k: 'focus', sel: '[data-ri="attach"]' },
    { k: 'click', sel: '[data-testid="ri-publish"]' },
    { k: 'say', speaker: 'humas', text: { id: 'Saya ajukan ke Kepala Diskominfo untuk disetujui.', en: 'I send it to the head of the office for approval.' }, audio: 'ri-07', block: false },
    { k: 'await', sel: '.dk-ri-hoax.is-done', timeout: 15000 },
    { k: 'focus', sel: '.dk-ri-hoax.is-done .dk-ri-hoax-body' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Disetujui, lalu terbit di kanal resmi. Jejak persetujuannya tercatat di laporan.',
        en: 'Approved, then out on the official channels. The approval trail is recorded in the report.',
      },
      audio: 'ri-08',
    },

    { k: 'beat', title: { id: 'Sentimen pulih', en: 'Sentiment recovers' } },
    { k: 'click', sel: '.dk-ri-hoax.is-done .dk-ri-hoax-act .dk-btn' },
    { k: 'await', sel: '.dk-ri-recov-v', timeout: 10000 },
    { k: 'focus', sel: '.dk-ri-recov' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Tiga puluh menit kemudian, sentimen naik kembali. Semua akun, unggahan, data dan foto di cerita ini simulasi.',
        en: 'Thirty minutes later, sentiment is back up. All accounts, posts, data and photos in this story are simulated.',
      },
      audio: 'ri-09',
    },
  ],
})

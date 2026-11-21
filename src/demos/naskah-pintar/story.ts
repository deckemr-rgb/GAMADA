/**
 * demos/naskah-pintar/story.ts — Mode Cerita of Naskah Pintar (Tahap 13, contract docs/build/tahap13-contract.md §1,
 * §9.1): the Secretariat's morning, ±85 s at 1×. Lazy chunk (registry import.meta.glob); imports only defineStory and
 * types (§9.1 #2). Runs on a clean 'story' world; the visitor's sandbox comes back afterwards.
 *
 * The flood meeting plays and writes its own minutes and follow-ups (PIC + deadline per agency) → a village's request
 * arrives as a crooked phone scan with a specimen signature and stamp → the AI straightens and reads it, summarises it
 * in three lines and drafts the disposition → the Secretariat submits, the Regional Secretary approves (maker ≠
 * checker) → the digital disposition stamp lands and every agency gets its task → an overdue follow-up gets a
 * WhatsApp-style reminder drafted by the AI.
 *
 * Hooks are Naskah Pintar's own data-np (+ data-np-wow, the letter the Surat Masuk tab opens first). The phone layout
 * (< 640 px) shows the inbox list first, so the story opens that letter itself there.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** a Naskah Pintar tab (the tab ids end in -t-rapat | -t-surat | -t-tindak) */
async function tab(ctx: StoryCtx, id: 'rapat' | 'surat' | 'tindak'): Promise<void> {
  const sel = `.dk-np-tabs [role="tab"][id$="-t-${id}"]`
  const el = await ctx.find(sel, 3000)
  if (el?.getAttribute('aria-selected') === 'true') return
  await ctx.click(sel)
}

/** open the urgent scanned letter (desktop already shows it; the phone list needs a tap) */
async function openScan(ctx: StoryCtx): Promise<void> {
  const box = await ctx.find('[data-np-wow]', 8000)
  const id = box?.getAttribute('data-np-wow')
  if (!id) return ctx.fallback('[data-np-wow]')
  if (!(await ctx.find('.dk-np-ldetail [data-np="read-side"]', 600))) await ctx.click(`.dk-np-lbox .dk-inbox-li[data-id="${CSS.escape(id)}"] button`, 5000)
  if (!(await ctx.find('.dk-np-ldetail [data-np="read-side"]', 5000))) ctx.fallback('read-side')
}

/** open the reminder of an overdue follow-up (its card is in view on every layout), else of the first one */
async function remind(ctx: StoryCtx): Promise<void> {
  const late = '.dk-np-follow [data-np="remind"][data-np-late]'
  await ctx.click((await ctx.find(late, 2500)) ? late : '.dk-np-follow [data-np="remind"]', 4000)
}

/** close the reminder dialog with its own close button (Esc would also close the story) */
async function closeDialog(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('.dk-modal .dk-ov-head', 800))) return
  await ctx.click('.dk-modal .dk-ov-head .dk-ibtn')
  await ctx.delay(400)
}

export default defineStory({
  id: 'naskah-pintar-pagi',
  product: 'naskah-pintar',
  title: { id: 'Dari rapat dan surat pindaian sampai tugas OPD', en: 'From a meeting and a scanned letter to agency tasks' },
  summary: {
    id: 'Notulen rapat banjir menulis sendiri, surat desa berupa pindaian dibaca AI dan didisposisi lewat persetujuan Sekda, lalu PIC diingatkan.',
    en: 'The flood meeting writes its own minutes, a scanned village letter is read by the AI and dispositioned through the Regional Secretary, then the PIC is reminded.',
  },
  duration: 85,
  role: 'sekretariat',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    staf: { name: { id: 'Staf Sekretariat Daerah', en: 'Regional Secretariat staff' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Naskah Pintar', en: 'Naskah Pintar AI assistant' }, kind: 'ai' },
    sekda: { name: { id: 'Sekretaris Daerah', en: 'Regional Secretary' }, kind: 'leader' },
  },
  // the meeting's region binding and the letter trail live in module memory only; nothing of the UI is stored
  steps: [
    { k: 'beat', title: { id: 'Rapat menjadi notulen', en: 'The meeting becomes minutes' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pukul tujuh pagi. Rapat siaga banjir baru selesai dan rekamannya sudah ada. Staf sekretariat cukup memutarnya.',
        en: 'Seven in the morning. The flood-alert meeting has just ended and its recording is in. The secretariat staff only has to play it.',
      },
      audio: 'np-01',
      block: false,
    },
    { k: 'click', sel: '[data-np="play"]' },
    { k: 'wait', ms: 5000 },
    { k: 'focus', sel: '.dk-np-lanes' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Setiap keputusan rapat langsung saya catat sebagai tindak lanjut: OPD mana, siapa PIC-nya, dan kapan tenggatnya.',
        en: 'Every decision in the meeting becomes a follow-up at once: which agency, who is in charge and when it is due.',
      },
      audio: 'np-02',
    },
    { k: 'click', sel: '[data-np="skip"]' },
    { k: 'await', event: 'meeting.transcribed', timeout: 15000 },
    { k: 'focus', sel: '.dk-np-acts' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Enam tindak lanjut tercatat lengkap dengan penanggung jawab dan tenggat. Notulen format tata naskah dinas tinggal dicetak.',
        en: 'Six follow-ups are recorded with an owner and a deadline each. The minutes in the official memo format are ready to print.',
      },
      audio: 'np-03',
    },

    { k: 'beat', title: { id: 'Surat masuk berupa pindaian', en: 'A letter arrives as a scan' } },
    { k: 'run', label: 'tab-surat', fn: (ctx) => tab(ctx, 'surat') },
    { k: 'run', label: 'open-scan', fn: openScan },
    { k: 'focus', sel: '.dk-np-lpane .dk-doc' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Surat segera dari wilayah datang sebagai pindaian HP: miring, berbayang, bertanda tangan dan berstempel. Tanda tangan dan stempelnya spesimen.',
        en: 'An urgent letter from the field arrives as a phone scan: skewed, shadowed, signed and stamped. The signature and the stamp are specimens.',
      },
      audio: 'np-04',
      block: false,
    },
    { k: 'click', sel: '.dk-np-ldetail [data-np="read-side"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Surat saya catat dengan nomor agenda, pindaiannya saya luruskan, lalu nomor, perihal, tenggat dan tanda tangannya saya baca dan ringkas jadi tiga baris dengan usulan disposisi.',
        en: 'I register the letter with an agenda number, straighten the scan, read its number, subject, deadline and signature, and sum it up in three lines with a proposed disposition.',
      },
      audio: 'np-05',
      block: false,
    },
    { k: 'focus', sel: '.dk-np-lpane .dk-np-agenda .dk-stamp' },
    { k: 'await', sel: '.dk-np-ldetail [data-np="approve"]', timeout: 25000 },
    { k: 'focus', sel: '.dk-np-ldetail .dk-np-draft' },
    {
      k: 'say',
      speaker: 'staf',
      text: { id: 'Ringkasan dan OPD tujuannya sudah tepat. Saya ajukan ke Sekda.', en: 'The summary and the recipient agencies are right. I submit it to the Regional Secretary.' },
      audio: 'np-06',
    },
    { k: 'click', sel: '.dk-np-ldetail [data-np="approve"]' },
    { k: 'await', sel: '.dk-np-ldetail [data-np="sekda-approve"]', timeout: 10000 },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pembuat dan pemeriksa tidak pernah orang yang sama. Draf menunggu persetujuan Sekretaris Daerah.',
        en: 'Maker and checker are never the same person. The draft waits for the Regional Secretary.',
      },
      audio: 'np-07',
      block: false,
    },
    { k: 'click', sel: '.dk-np-ldetail [data-np="sekda-approve"]' },
    { k: 'await', event: 'letter.dispositioned', timeout: 10000 },
    { k: 'focus', sel: '.dk-np-lpane .dk-stamp:not(.dk-np-agenda .dk-stamp)' },
    {
      k: 'say',
      speaker: 'sekda',
      text: { id: 'Disetujui. Langsung ditindaklanjuti sesuai disposisi.', en: 'Approved. Act on it as the disposition says.' },
      audio: 'np-08',
    },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Stempel disposisi digital mendarat, dan setiap OPD tujuan langsung mendapat tugas di papan tindak lanjut.', en: 'The digital disposition stamp lands, and every recipient agency gets its task on the follow-up board at once.' },
      audio: 'np-09',
      block: false,
    },

    { k: 'beat', title: { id: 'Tidak ada yang terlupa', en: 'Nothing is forgotten' } },
    { k: 'run', label: 'tab-tindak', fn: (ctx) => tab(ctx, 'tindak') },
    { k: 'focus', sel: '.dk-np-follow .dk-np-kpis' },
    { k: 'run', label: 'remind', fn: remind },
    { k: 'await', sel: '[data-np="send-reminder"]', timeout: 8000 },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Untuk tugas yang lewat tenggat, saya susun pesan pengingat WhatsApp ke PIC-nya: sopan, singkat, menyebut tenggatnya.',
        en: 'For an overdue task I draft a WhatsApp reminder to its owner: polite, short, naming the deadline.',
      },
      audio: 'np-10',
    },
    { k: 'click', sel: '[data-np="send-reminder"]' },
    { k: 'await', event: 'actionItem.reminded', timeout: 15000 },
    { k: 'run', label: 'close-reminder', fn: closeDialog },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Rapat, surat dan tindak lanjut ada di satu jejak yang bisa diaudit. Semua data, surat, tanda tangan dan stempel di cerita ini simulasi.',
        en: 'The meeting, the letter and the follow-ups share one auditable trail. All data, letters, signatures and stamps in this story are simulated.',
      },
      audio: 'np-11',
    },
  ],
})

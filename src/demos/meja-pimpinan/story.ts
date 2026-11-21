/**
 * demos/meja-pimpinan/story.ts — Mode Cerita of Meja Pimpinan (Tahap 13, contract docs/build/tahap13-contract.md §9.1):
 * the regional head's morning, ±85 s at 1×. Lazy chunk (registry import.meta.glob).
 *
 * The morning briefing assembles itself from the other products → one item is drilled down to the citizens' photo
 * evidence on the map → a data question answered with a chart → an instruction from that item (AI suggestion,
 * agencies, deadline) becomes a disposition letter and agency tasks → the agency head's view receives the task.
 *
 * Imports: defineStory and types only (contract §9.1 #2). Hooks are the product's own data-mp.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** phones (< 768 px) show the panels as tabs: open one (no-op on the wall screen) */
async function tab(ctx: StoryCtx, id: 'briefing' | 'ask'): Promise<void> {
  const sel = `.dk-mp-tabs [role="tab"][id$="-t-${id}"]`
  const el = ctx.root()?.querySelector<HTMLElement>(sel)
  if (!el || el.getAttribute('aria-selected') === 'true') return
  await ctx.click(sel)
  await ctx.delay(300)
}

/**
 * the briefing item the story drills into: the one citing flood reports with a photo (a flood cluster, or the morning's
 * flood complaints), else the first item that has "Bukti foto" at all. Its `li` selector.
 */
function floodItem(ctx: StoryCtx): string | null {
  const s = ctx.world.get()
  const b = Object.values(s.briefings.byId).filter((x) => x.at >= 0).sort((x, y) => y.at - x.at)[0]
  const flood = (r: string) => {
    const [t, id] = [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 1)]
    if (t === 'clusters') return !!s.clusters.byId[id]?.complaintIds.some((c) => s.complaints.byId[c]?.category === 'banjir' && !!s.complaints.byId[c]?.photo)
    return t === 'complaints' && s.complaints.byId[id]?.category === 'banjir' && !!s.complaints.byId[id]?.photo
  }
  const i = b ? b.items.findIndex((it) => it.refs.some(flood)) : -1
  const li = i >= 0 ? `.dk-mp-items > li:nth-child(${i + 1})` : '.dk-mp-items > li:has([data-mp="evidence"])'
  return ctx.root()?.querySelector(`${li} [data-mp="evidence"]`) ? li : null
}

/** the agency head's view: pick the agency the new instruction went to, when the picker shows another one */
async function opdOfInstruction(ctx: StoryCtx): Promise<void> {
  const s = ctx.world.get()
  const ins = Object.values(s.instructions.byId).sort((a, b) => b.at - a.at)[0]
  const sel = ctx.root()?.querySelector<HTMLSelectElement>('.dk-mp-opdpick select')
  if (!ins || !sel) return ctx.fallback('opd picker')
  if (ins.opdIds.includes(sel.value)) return
  const want = ins.opdIds[0]
  if (!want) return
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(sel, want)
  sel.dispatchEvent(new Event('change', { bubbles: true }))
  await ctx.delay(400)
}

export default defineStory({
  id: 'meja-pimpinan-pagi',
  product: 'meja-pimpinan',
  title: { id: 'Pagi Kepala Daerah: dari briefing ke instruksi', en: "The regional head's morning: from briefing to instruction" },
  summary: {
    id: 'Briefing pagi tersusun sendiri, satu butir digali sampai foto warga, lalu menjadi instruksi yang langsung diterima OPD.',
    en: 'The morning briefing assembles itself, one item is drilled down to citizen photos, then becomes an instruction the agency receives at once.',
  },
  duration: 85,
  role: 'kepala-daerah',
  clock: '07:00',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    leader: { name: { id: 'Kepala Daerah', en: 'Regional head' }, kind: 'leader' },
    ai: { name: { id: 'Asisten AI Meja Pimpinan', en: 'Meja Pimpinan AI assistant' }, kind: 'ai' },
    opd: { name: { id: 'Kepala OPD', en: 'Agency head' }, kind: 'officer' },
  },
  photos: ['sw-genangan-{region}'],
  steps: [
    { k: 'beat', title: { id: 'Briefing pagi', en: 'Morning briefing' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pukul tujuh pagi, sebelum rapat. Kepala Daerah membuka Meja Pimpinan untuk melihat apa yang terjadi semalam di seluruh daerah.',
        en: 'Seven in the morning, before the first meeting. The regional head opens Meja Pimpinan to see what happened overnight across the region.',
      },
      audio: 'mp-01',
      block: false,
    },
    { k: 'click', sel: '[data-mp="compose"]' },
    { k: 'await', sel: '.dk-mp-items', timeout: 12000 },
    { k: 'focus', sel: '.dk-mp-items' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Briefing tersusun sendiri dari produk lain: aduan warga, sungai, isu publik, pengadaan dan harga pasar. Setiap butir menyebut sumbernya dan bisa dibuka.',
        en: 'The briefing assembles itself from the other products: citizen complaints, the river, public issues, procurement and market prices. Each item names its source and opens it.',
      },
      audio: 'mp-02',
    },

    { k: 'beat', title: { id: 'Menggali sampai bukti', en: 'Down to the evidence' } },
    { k: 'say', speaker: 'leader', text: { id: 'Laporan banjir ini, mana buktinya?', en: 'These flood reports: where is the evidence?' }, audio: 'mp-03', block: false },
    {
      k: 'run',
      label: 'evidence',
      fn: async (ctx) => {
        const li = floodItem(ctx)
        if (!li) return ctx.fallback('briefing item with photos')
        await ctx.click(`${li} [data-mp="evidence"]`)
      },
    },
    { k: 'await', sel: '.dk-mp-evidence [data-evidence]', timeout: 10000 },
    { k: 'focus', sel: '.dk-mp-evidence' },
    {
      k: 'photo',
      asset: 'sw-genangan-{region}',
      caption: { id: 'Foto warga di balik butir itu, lengkap dengan jam dan lokasi. Ilustrasi AI, simulasi.', en: 'A citizen photo behind that item, with its time and place. AI illustration, simulated.' },
      hold: 600,
    },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Dari satu baris di briefing ke peta, lalu ke foto warga yang dikirim lewat Sapa Warga. Angka di layar punya bukti di baliknya.',
        en: 'From one line of the briefing to the map, then to the citizen photos sent through Sapa Warga. The numbers on screen have evidence behind them.',
      },
      audio: 'mp-04',
    },

    { k: 'beat', title: { id: 'Tanya data', en: 'Ask the data' } },
    { k: 'run', label: 'tab-ask', fn: (ctx) => tab(ctx, 'ask') },
    { k: 'click', sel: '.dk-mp-ask .dk-mp-qchip' },
    { k: 'await', sel: '.dk-mp-qres', timeout: 15000 },
    { k: 'focus', sel: '.dk-mp-qres' },
    {
      k: 'say',
      speaker: 'ai',
      text: { id: 'Pertanyaan biasa, jawaban dengan grafik dan peta, dihitung dari data yang sama dengan briefing.', en: 'A plain question, an answer with a chart and the map, counted from the same data as the briefing.' },
      audio: 'mp-05',
    },

    { k: 'beat', title: { id: 'Instruksi', en: 'Instruction' } },
    { k: 'run', label: 'tab-briefing', fn: (ctx) => tab(ctx, 'briefing') },
    {
      k: 'run',
      label: 'instruct',
      fn: async (ctx) => {
        const li = floodItem(ctx)
        if (!li) return ctx.fallback('briefing item with photos')
        await ctx.click(`${li} [data-mp="item-instruct"]`)
      },
    },
    { k: 'await', sel: '[data-mp="send-instruction"]', timeout: 10000 },
    { k: 'focus', sel: '.dk-mp-ideas' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Saran dari butir itu sudah terisi: apa yang dikerjakan, OPD tujuan dan tenggatnya. Keputusan tetap di tangan Kepala Daerah.',
        en: 'The suggestion from that item is filled in: what to do, which agencies, and the deadline. The decision stays with the regional head.',
      },
      audio: 'mp-06',
    },
    { k: 'click', sel: '[data-mp="send-instruction"]' },
    { k: 'await', sel: '.dk-mp-sent', timeout: 10000 },
    { k: 'focus', sel: '.dk-mp-sent' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Instruksi tercatat dengan jamnya, menjadi surat disposisi di Naskah Pintar dan satu tugas untuk setiap OPD.',
        en: 'The instruction is logged with its time, becomes a disposition letter in Naskah Pintar and one task for each agency.',
      },
      audio: 'mp-07',
    },
    { k: 'click', sel: '[data-mp="ins-done"]' },

    { k: 'beat', title: { id: 'Diterima OPD', en: 'The agency receives it' } },
    { k: 'role', role: 'kepala-opd' },
    { k: 'await', sel: '.dk-mp-tasks', timeout: 10000 },
    { k: 'run', label: 'opd', fn: opdOfInstruction },
    { k: 'focus', sel: '.dk-mp-task-list li.is-ins' },
    { k: 'say', speaker: 'opd', text: { id: 'Tugas dari pimpinan masuk paling atas. Saya mulai kerjakan sekarang.', en: 'The task from the head comes in on top. I start on it now.' }, audio: 'mp-08', block: false },
    { k: 'click', sel: '.dk-mp-task-list li.is-ins .dk-btn' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Dari briefing ke bukti, ke instruksi, ke tugas OPD, semuanya tercatat. Semua data dan foto di cerita ini simulasi.',
        en: 'From briefing to evidence, to instruction, to agency task, all of it on record. All data and photos in this story are simulated.',
      },
      audio: 'mp-09',
    },
  ],
})

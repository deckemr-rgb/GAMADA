/**
 * demos/sapa-warga/story.ts — Mode Cerita of Sapa Warga (Tahap 13, contract docs/build/tahap13-contract.md §1): one
 * flood report from the citizen's phone to a closed ticket, ±90 s at 1×. Lazy chunk (registry import.meta.glob);
 * never imports index.tsx. Runs on a clean 'story' world and the visitor's sandbox comes back afterwards.
 *
 * Ibu Siti sends a flood photo + her location (messaging look) → ticket + AI classification → a voice note in the
 * regional language → the officer console verifies and forwards it to the agency → the field crew's ETA on her phone → the
 * crew finishes with an "after" photo → she rates it → five similar reports form a cluster that reaches Meja
 * Pimpinan, Siaga Wilayah and Radar Isu.
 *
 * Hooks are Sapa Warga's own data-sw (lane B, contract §6). Run-time selectors (the row of the ticket the story just
 * created) go through ctx.click; the phone layout (< 640 px) switches the HP Warga | Konsol tabs in between.
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/*
 * No runtime imports besides defineStory, on purpose (contract §1.2): whatever this file imports is listed in the
 * eager registry's preload list and splits Sapa Warga's own chunk. The world comes through ctx.world; the steps use
 * the product's own buttons only.
 */

/** the HP Warga | Konsol Petugas tabs exist only on the phone layout */
async function tab(ctx: StoryCtx, side: 'left' | 'right'): Promise<void> {
  if (!ctx.phone()) return
  const sel = `.dk-sw-split .dk-split-tabs [role="tab"]:nth-of-type(${side === 'left' ? 1 : 2})`
  const el = await ctx.find(sel, 1500)
  if (el?.getAttribute('aria-selected') === 'true') return
  await ctx.click(sel)
}

/** the ticket of the photo report the story sent (Ibu Siti's newest non-voice flood complaint) */
function photoTicket(ctx: StoryCtx): string | null {
  const s = ctx.world.get()
  const siti = s.meta.personas.siti
  let best: { at: number; ticketId: string } | null = null
  for (const c of Object.values(s.complaints.byId)) if (c.citizenId === siti && c.category === 'banjir' && c.channel !== 'voice' && c.ticketId && (!best || c.at > best.at)) best = { at: c.at, ticketId: c.ticketId }
  return best?.ticketId ?? null
}

/** open that ticket in the officer console (inbox view) */
async function openTicket(ctx: StoryCtx): Promise<void> {
  const id = photoTicket(ctx)
  if (!id) return ctx.fallback('photo ticket')
  await tab(ctx, 'right')
  const inbox = '.dk-sw-console .dk-seg [role="radio"]:nth-of-type(1)'
  if ((await ctx.find(inbox, 1500))?.getAttribute('aria-checked') !== 'true') await ctx.click(inbox)
  await ctx.click(`.dk-sw-console .dk-inbox-li[data-id="${CSS.escape(id)}"] button`, 5000)
  if (!(await ctx.find('.dk-sw-detail', 5000))) ctx.fallback('.dk-sw-detail')
}

/** close the ticket drawer (its own close button: Esc would also close the story) */
async function closeTicket(ctx: StoryCtx): Promise<void> {
  if (!(await ctx.find('.dk-sw-detail', 500))) return
  // the drawer is a dialog portal: findHook looks inside [role="dialog"]
  await ctx.click('.dk-ov-head .dk-ibtn')
  await ctx.delay(500)
}

export default defineStory({
  id: 'sapa-warga-banjir',
  product: 'sapa-warga',
  title: { id: 'Satu laporan banjir, dari HP warga sampai tuntas', en: 'One flood report, from a citizen phone to resolved' },
  summary: {
    id: 'Ibu Siti mengirim foto, lokasi dan voice note; petugas meneruskannya ke OPD; laporan ditutup dengan foto sesudah dan rating.',
    en: 'Mrs Siti sends a photo, her location and a voice note; the officer forwards it to the agency; it closes with an after photo and a rating.',
  },
  duration: 90,
  role: 'warga',
  q: { tab: 'left' },
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    siti: { name: { id: 'Ibu Siti (warga)', en: 'Mrs Siti (citizen)' }, kind: 'citizen' },
    ai: { name: { id: 'Asisten AI Sapa Warga', en: 'Sapa Warga AI assistant' }, kind: 'ai' },
    officer: { name: { id: 'Petugas layanan', en: 'Service officer' }, kind: 'officer' },
  },
  photos: ['sw-genangan-{region}', 'sw-surut-{region}'],
  // the phone threads and the clock flag of the story canvas never land on the visitor's (storage guard)
  storageKeys: ['gamada:sw-convs:*', 'gamada:sw-clock-run'],
  steps: [
    { k: 'beat', title: { id: 'Laporan masuk', en: 'A report comes in' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pagi sesudah hujan deras. Jalan depan SD tergenang, dan Ibu Siti melapor dari HP-nya lewat Sapa Warga.',
        en: 'The morning after heavy rain. The road by the school is flooded, and Mrs Siti reports it from her phone through Sapa Warga.',
      },
      audio: 'sw-01',
      block: false,
    },
    { k: 'click', sel: '[data-sw="persona-siti"]' },
    { k: 'click', sel: '[data-sw="quick-photo"]' },
    {
      k: 'photo',
      asset: 'sw-genangan-{region}',
      fallback: 'genangan',
      caption: { id: 'Foto Ibu Siti: genangan setinggi lutut. Ilustrasi AI, simulasi.', en: "Mrs Siti's photo: knee-deep water. AI illustration, simulated." },
      hold: 600,
    },
    { k: 'focus', sel: '.dk-sw-staged' },
    { k: 'say', speaker: 'siti', text: { id: 'Motor tidak bisa lewat. Saya kirim foto dan lokasinya.', en: 'Motorbikes cannot pass. I am sending the photo and the location.' }, audio: 'sw-02' },
    { k: 'click', sel: '[data-sw="send"]' },
    { k: 'await', event: 'complaint.created' },
    { k: 'focus', sel: '[data-sw="loc-pin"]' },

    { k: 'beat', title: { id: 'Tiket dan klasifikasi AI', en: 'Ticket and AI classification' } },
    { k: 'await', sel: '[data-sw="ticket-card"]', timeout: 12000 },
    { k: 'focus', sel: '[data-sw="ai-class"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Tiket dibuat. Kategori banjir, urgensi tinggi, langsung diarahkan ke OPD yang menangani. Nomor tiketnya dikirim balik ke Ibu Siti.',
        en: 'Ticket created. Category flood, high urgency, routed straight to the agency in charge. The ticket number goes back to Mrs Siti.',
      },
      audio: 'sw-03',
    },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Ibu Siti menambah voice note dalam bahasa daerah. AI menuliskan dan menerjemahkannya.', en: 'Mrs Siti adds a voice note in the regional language. The AI transcribes and translates it.' },
      audio: 'sw-04',
      block: false,
    },
    { k: 'click', sel: '[data-sw="quick-voice"]' },
    { k: 'await', event: 'complaint.created', timeout: 15000 },
    { k: 'wait', ms: 1600 },

    { k: 'beat', title: { id: 'Konsol petugas', en: 'Officer console' } },
    { k: 'run', label: 'open-ticket', fn: openTicket },
    {
      k: 'say',
      speaker: 'officer',
      text: { id: 'Laporan berfoto dan berlokasi, jadi bisa langsung saya verifikasi dan teruskan ke OPD terkait.', en: 'It has a photo and a location, so I can verify it at once and forward it to the agency.' },
      audio: 'sw-05',
      block: false,
    },
    { k: 'click', sel: '[data-sw="verify"]' },
    { k: 'click', sel: '[data-sw="forward"]' },
    { k: 'run', label: 'close-ticket', fn: closeTicket },
    { k: 'run', label: 'phone', fn: (ctx) => tab(ctx, 'left') },
    { k: 'focus', sel: '[data-sw="officer-eta"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Di HP Ibu Siti muncul petugas lapangan yang menuju lokasi, lengkap dengan perkiraan jam tiba.', en: "Mrs Siti's phone now shows the field crew on its way, with an estimated arrival time." },
      audio: 'sw-06',
    },

    { k: 'beat', title: { id: 'Ditangani sampai tuntas', en: 'Handled to the end' } },
    { k: 'run', label: 'open-ticket', fn: openTicket },
    { k: 'click', sel: '[data-sw="process"]' },
    { k: 'click', sel: '[data-sw="after-photo"]' },
    {
      k: 'photo',
      asset: 'sw-surut-{region}',
      fallback: 'surut',
      caption: { id: 'Foto sesudah dari petugas: air sudah surut. Ilustrasi AI, simulasi.', en: "The crew's after photo: the water has gone down. AI illustration, simulated." },
      hold: 600,
    },
    { k: 'say', speaker: 'officer', text: { id: 'Air sudah surut. Saya tutup tiketnya dengan foto sesudah.', en: 'The water has gone down. I close the ticket with the after photo.' }, audio: 'sw-07', block: false },
    { k: 'click', sel: '[data-sw="finish"]' },
    { k: 'run', label: 'close-ticket', fn: closeTicket },
    { k: 'run', label: 'phone', fn: (ctx) => tab(ctx, 'left') },
    { k: 'focus', sel: '[data-sw="after-bubble"]' },
    { k: 'say', speaker: 'siti', text: { id: 'Cepat sekali, terima kasih. Saya beri lima bintang.', en: 'That was quick, thank you. I give it five stars.' }, audio: 'sw-08', block: false },
    { k: 'click', sel: '[data-sw="rate-5"]' },

    { k: 'beat', title: { id: 'Rantai ke OPD lain', en: 'On to the other agencies' } },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Tetangga melaporkan genangan yang sama. Lima laporan berdekatan menjadi satu klaster.', en: 'Neighbours report the same flooding. Five reports close together become one cluster.' },
      audio: 'sw-09',
      block: false,
    },
    {
      k: 'run',
      label: 'cluster',
      fn: async (ctx) => {
        await tab(ctx, 'right')
        const view = '.dk-sw-console .dk-seg [role="radio"]:nth-of-type(3)'
        if ((await ctx.find(view, 1500))?.getAttribute('aria-checked') !== 'true') await ctx.click(view)
        // usually the morning's reports already formed the cluster; otherwise the panel's "neighbour report" button
        const tk = photoTicket(ctx)
        const clustered = () => !!Object.values(ctx.world.get().complaints.byId).find((x) => x.ticketId === tk)?.clusterId
        for (let i = 0; i < 6 && !clustered(); i++) {
          if (!(await ctx.find('[data-sw="neighbour"]', 2500))) break
          await ctx.click('[data-sw="neighbour"]')
          await ctx.world.settled()
          await ctx.delay(400)
        }
        if (!clustered()) ctx.fallback('cluster not formed')
      },
    },
    { k: 'click', sel: '[data-sw="cluster"]' },
    { k: 'focus', sel: '.dk-sw-clmore .dk-sw-links' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Klaster itu langsung sampai ke Meja Pimpinan, Siaga Wilayah dan Radar Isu. Semua data dan foto di cerita ini simulasi.',
        en: 'That cluster reaches Meja Pimpinan, Siaga Wilayah and Radar Isu at once. All data and photos in this story are simulated.',
      },
      audio: 'sw-10',
    },
  ],
})

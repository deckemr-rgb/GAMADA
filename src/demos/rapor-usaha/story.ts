/**
 * demos/rapor-usaha/story.ts — Mode Cerita of Rapor Usaha (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * from a business score to approved working capital, both sides of the table, ±85 s at 1×. Lazy chunk (registry
 * import.meta.glob); imports only defineStory and types (contract §1.2).
 *
 * The shop owner sees the score and why it moved (one factor's evidence) → tidies three journal entries (+10 each) →
 * shares only the data the cooperative needs, for a set time → applies for working capital → "Buka sebagai Koperasi"
 * (a real role switch): the credit analyst sees the same instalment, only the consented data and the premises photo
 * sent with the application → approves; the stamp flies to the owner's side.
 *
 * Hooks are Rapor Usaha's own data-ru and its tab ids. Drawers are closed with their own close button (Esc would
 * also close the story).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** close the drawer that holds `inner` with its own close button (findHook already looks inside dialog portals) */
async function closeDrawer(ctx: StoryCtx, inner: string): Promise<void> {
  const body = await ctx.find(inner, 1500)
  if (!body) return ctx.fallback(`${inner} (not open)`)
  const btn = body.closest('[role="dialog"]')?.querySelector<HTMLElement>('.dk-ov-head .dk-ibtn')
  if (!btn) return ctx.fallback(`${inner} close button`)
  btn.setAttribute('data-ru-story-close', '')
  await ctx.click('[data-ru-story-close]')
  btn.removeAttribute('data-ru-story-close')
  if (await ctx.find(inner, 0)) {
    // the exit animation keeps it a moment: wait until it is gone
    for (let i = 0; i < 20 && (await ctx.find(inner, 0)); i++) await ctx.delay(100)
    if (await ctx.find(inner, 0)) ctx.fallback(`${inner} still open`)
  }
}

export default defineStory({
  id: 'rapor-usaha-modal',
  product: 'rapor-usaha',
  title: { id: 'Dari skor usaha sampai modal kerja disetujui', en: 'From a business score to approved working capital' },
  summary: {
    id: 'Pemilik toko merapikan jurnal sampai skornya naik, membagikan data seperlunya, mengajukan modal, lalu analis koperasi menyetujuinya.',
    en: 'The shop owner tidies the books until the score rises, shares only the data needed, applies for capital, and the cooperative analyst approves it.',
  },
  duration: 85,
  role: 'pemilik-toko',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    owner: { name: { id: 'Pemilik toko', en: 'Shop owner' }, kind: 'citizen' },
    analyst: { name: { id: 'Analis kredit koperasi', en: 'Cooperative credit analyst' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Rapor Usaha', en: 'Rapor Usaha AI assistant' }, kind: 'ai' },
  },
  photos: ['ru-tempat-usaha'],
  steps: [
    { k: 'beat', title: { id: 'Skor usaha', en: 'The business score' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Skor kesehatan usaha toko bangunan ini dihitung dari penjualan, pembukuan, pajak dan tagihan pemasoknya sendiri, bukan dari tumpukan berkas.',
        en: "This building-supplies shop's health score comes from its own sales, books, tax and supplier bills, not from a stack of paperwork.",
      },
      audio: 'ru-01',
      block: false,
    },
    { k: 'await', sel: '[data-ru="score"]', timeout: 10000 },
    { k: 'focus', sel: '.dk-ru-dialcard' },
    { k: 'click', sel: '[data-ru="factor"]' },
    { k: 'await', sel: '[data-ru="factor-drawer"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Setiap faktor bisa dibuka sampai buktinya: berapa poinnya dan dari data apa. Tidak ada angka tanpa asal.',
        en: 'Every factor opens down to its evidence: how many points and from which data. No number without a source.',
      },
      audio: 'ru-02',
    },
    { k: 'run', label: 'close-factor', fn: (ctx) => closeDrawer(ctx, '[data-ru="factor-drawer"]') },

    { k: 'beat', title: { id: 'Naikkan skor', en: 'Raise the score' } },
    { k: 'say', speaker: 'owner', text: { id: 'Ada tiga jurnal yang salah akun. AI sudah memberi saran, saya tinggal setujui.', en: 'Three journal entries sit in the wrong account. The AI suggests the fix; I only approve.' }, audio: 'ru-03', block: false },
    { k: 'click', sel: '[data-ru="fix"]' },
    { k: 'await', sel: '[data-ru="approve-reviews"]' },
    { k: 'focus', sel: '.dk-ru-review-list' },
    { k: 'click', sel: '[data-ru="approve-reviews"]' },
    { k: 'await', sel: '[data-ru="review"] .dk-ru-ok', timeout: 8000 },
    { k: 'run', label: 'close-review', fn: (ctx) => closeDrawer(ctx, '[data-ru="review"]') },
    { k: 'focus', sel: '.dk-ru-dialcard' },
    { k: 'say', speaker: 'ai', text: { id: 'Skor naik tiga puluh poin, langsung terlihat oleh pemilik.', en: 'The score rises by thirty points, right in front of the owner.' }, audio: 'ru-04' },

    { k: 'beat', title: { id: 'Bagikan data, ajukan modal', en: 'Share data, apply for capital' } },
    { k: 'click', sel: '#dk-ru-tab-modal' },
    { k: 'await', sel: '[data-ru="grant"]', timeout: 10000 },
    { k: 'focus', sel: '[data-ru="share"]' },
    {
      k: 'say',
      speaker: 'owner',
      text: {
        id: 'Saya pilih data yang boleh dilihat koperasi dan berapa lama. Aksesnya bisa saya cabut kapan saja.',
        en: 'I choose which data the cooperative may see and for how long. I can revoke the access at any time.',
      },
      audio: 'ru-05',
      block: false,
    },
    { k: 'click', sel: '[data-ru="grant"]' },
    { k: 'await', sel: '[data-ru="consent-ok"]' },
    { k: 'focus', sel: '[data-ru="installment"]' },
    { k: 'click', sel: '[data-ru="apply-btn"]' },
    { k: 'await', event: 'loan.applied' },

    { k: 'beat', title: { id: 'Sisi koperasi', en: "The cooperative's side" } },
    { k: 'click', sel: '[data-ru="open-bank"]' },
    { k: 'await', sel: '[data-ru="bank-drawer"]', timeout: 10000 },
    { k: 'focus', sel: '[data-ru="bd-installment"]' },
    {
      k: 'say',
      speaker: 'analyst',
      text: {
        id: 'Cicilannya sama dengan simulasi pemilik. Saya hanya melihat data yang dibagikan, ditambah foto tempat usaha dari pengajuan.',
        en: "The instalment is the same as the owner's simulation. I only see the shared data, plus the premises photo from the application.",
      },
      audio: 'ru-06',
      block: false,
    },
    { k: 'focus', sel: '[data-ru="bd-photo"]' },
    {
      k: 'photo',
      asset: 'ru-tempat-usaha',
      caption: { id: 'Foto tempat usaha kiriman pemilik. Ilustrasi AI, simulasi.', en: 'Premises photo sent by the owner. AI illustration, simulated.' },
      hold: 600,
    },
    { k: 'focus', sel: '.dk-ru-scopedata' },
    { k: 'focus', sel: '[data-ru="bd-check"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Omzet yang dibagikan dicocokkan dengan arus rekening; selisih besar ditandai lengkap dengan apa yang perlu diminta. SLIK OJK dan agunan tetap diperiksa di sistem koperasi sendiri.',
        en: 'The shared turnover is matched against the account inflow; a large gap is flagged with what to ask for. SLIK OJK and collateral are still checked in the cooperative’s own system.',
      },
      audio: 'ru-06b',
      block: false,
    },
    { k: 'say', speaker: 'analyst', text: { id: 'Rekomendasinya layak. Keputusannya tetap di saya: setujui.', en: 'The recommendation says it qualifies. The decision is still mine: approve.' }, audio: 'ru-07', block: false },
    { k: 'click', sel: '[data-ru="approve-btn"]' },
    { k: 'await', event: 'loan.approved' },
    { k: 'focus', sel: '[data-ru="bd-decided"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Pengajuan diputus dalam hitungan menit, dengan jejak persetujuan di kedua sisi. Skor, plafon, bunga dan foto di cerita ini simulasi.',
        en: 'The application is decided in minutes, with an approval trail on both sides. The score, limit, rate and photo in this story are simulated.',
      },
      audio: 'ru-08',
    },
  ],
})

/**
 * demos/kenal-mitra/story.ts — Mode Cerita of Kenal Mitra (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1):
 * a new cooperative customer verified from his phone, then a supplier whose site photo gives it away, ±90 s at 1×.
 * Lazy chunk (registry import.meta.glob); imports only defineStory and types (contract §1.2), the world comes through
 * ctx.world.
 *
 * KYC: the 07.01 request of Pak Joko → his phone (form → KTP specimen photo → selfie → liveness → Kirim) → the analyst
 * reads the KTP specimen, the checks and the risk gauge, the AI suggests, the analyst decides. KYB: the tarp supplier
 * whose NPWP name differs → "Mulai verifikasi" → "Cek lokasi": the site photo's GPS sits in another kecamatan → the
 * analyst marks it for a manual check (a mismatch never passes).
 *
 * Hooks are Kenal Mitra's own data-km / data-req / data-hotspot. The KYB case is opened from its Antrian card, which
 * works on every width (the case list is a select on phones). The phone layout's HP Nasabah | Analis tabs switch
 * by themselves (sending from the phone opens the analyst side).
 */
import { defineStory } from '../../demo-kit/story/define'
import type { StoryCtx } from '../../demo-kit/story/types'

/** the open KYB request of the scenario's mismatch supplier, opened from its Antrian card */
async function openMismatch(ctx: StoryCtx): Promise<void> {
  const s = ctx.world.get()
  const biz = s.meta.facts.up?.kenalMitra.mismatchBusinessId
  let req: string | null = null
  for (const id of s.verificationRequests.ids) {
    const r = s.verificationRequests.byId[id]
    if (r && r.kind === 'kyb' && r.subjectId === biz && r.status !== 'selesai') req = r.id
  }
  if (!req) return ctx.fallback('mismatch request')
  const tab = '.dk-km-tabs [role="tab"][id$="-t-antrian"]'
  if ((await ctx.find(tab, 1500))?.getAttribute('aria-selected') !== 'true') await ctx.click(tab)
  await ctx.click(`.dk-km-queue [data-req="${CSS.escape(req)}"]`, 5000)
  if (!(await ctx.find('[data-km="start"]', 8000))) ctx.fallback('[data-km="start"]')
}

export default defineStory({
  id: 'kenal-mitra-verifikasi',
  product: 'kenal-mitra',
  title: { id: 'Nasabah lolos dalam menit, mitra janggal tertahan', en: 'A customer cleared in minutes, an odd supplier held back' },
  summary: {
    id: 'Pak Joko verifikasi dari HP-nya dan analis menyetujuinya; pemasok terpal tertahan karena GPS foto lokasinya ada di kecamatan lain.',
    en: 'Pak Joko verifies from his phone and the analyst approves him; a tarp supplier is held back because its site photo GPS is in another district.',
  },
  duration: 90,
  role: 'analis-kyc',
  clock: '07:05',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    joko: { name: { id: 'Pak Joko (calon nasabah)', en: 'Pak Joko (new customer)' }, kind: 'citizen' },
    analyst: { name: { id: 'Analis verifikasi', en: 'Verification analyst' }, kind: 'officer' },
    ai: { name: { id: 'Asisten AI Kenal Mitra', en: 'Kenal Mitra AI assistant' }, kind: 'ai' },
  },
  photos: ['kl-karung-pasir'],
  steps: [
    { k: 'beat', title: { id: 'Nasabah baru dari HP', en: 'A new customer, from his phone' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Koperasi mitra meminta verifikasi calon nasabah. Tanpa fotokopi dan antre di kantor: Pak Joko cukup memakai HP-nya.',
        en: 'A partner cooperative asks to verify a new customer. No photocopies, no queue at the office: Pak Joko only needs his phone.',
      },
      audio: 'km-01',
      block: false,
    },
    { k: 'await', sel: '[data-hotspot="km-first-request"]', timeout: 10000 },
    { k: 'click', sel: '[data-hotspot="km-first-request"]' },
    { k: 'await', sel: '[data-km="kyc-next"]', timeout: 10000 },
    { k: 'say', speaker: 'joko', text: { id: 'Data saya sudah terisi dari permintaan koperasi. Tinggal foto KTP.', en: 'My details are already filled in from the cooperative request. Just a photo of my ID card.' }, audio: 'km-02', block: false },
    { k: 'click', sel: '[data-km="kyc-next"]' },
    { k: 'click', sel: '[data-km="kyc-next"]' },
    { k: 'focus', sel: '.dk-km-ktpshot' },
    { k: 'click', sel: '[data-km="kyc-next"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Lalu swafoto dan uji liveness: kedip dan menoleh, supaya yang dikirim orang sungguhan, bukan foto dari foto.',
        en: 'Then a selfie and a liveness check: blink and turn, so a real person is sending it, not a photo of a photo.',
      },
      audio: 'km-03',
      block: false,
    },
    { k: 'click', sel: '[data-km="kyc-next"]' },
    { k: 'await', sel: '[data-km="kyc-send"]:not([disabled])', timeout: 12000 },
    { k: 'click', sel: '[data-km="kyc-send"]' },

    { k: 'beat', title: { id: 'Analis memutuskan', en: 'The analyst decides' } },
    { k: 'await', sel: '[data-km="kyc-decide"]:not([disabled])', timeout: 15000 },
    { k: 'focus', sel: '.dk-km-checks' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'NIK, tanggal lahir, nama, liveness dan wajah cocok dengan KTP. Satu catatan: RT di formulir beda satu dengan KTP, itu menambah 8 poin. Total risiko 18, masih rendah; saran saya setujui, alamatnya dikonfirmasi saat analis menelepon.',
        en: "NIK, date of birth, name, liveness and face match the ID card. One note: the form's RT differs by one from the ID card, which adds 8 points. Total risk 18, still low; my suggestion is approve, with the address confirmed on the analyst's call.",
      },
      audio: 'km-04',
    },
    {
      k: 'say',
      speaker: 'analyst',
      text: { id: 'AI hanya menyarankan; saya yang memutuskan, dan keputusan beserta alasannya tercatat.', en: 'The AI only suggests; I decide, and the decision and its reasons are logged.' },
      audio: 'km-05',
      block: false,
    },
    { k: 'click', sel: '[data-km="kyc-decide"]' },
    { k: 'await', event: 'partner.verified' },

    { k: 'beat', title: { id: 'Mitra yang alamatnya janggal', en: 'A supplier with an odd address' } },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Berikutnya pemasok terpal yang ingin masuk katalog daerah.', en: 'Next, a tarp supplier that wants to join the regional catalogue.' },
      audio: 'km-06',
      block: false,
    },
    { k: 'run', label: 'open-kyb', fn: openMismatch },
    { k: 'click', sel: '[data-km="start"]' },
    { k: 'await', sel: '[data-km="map-check"]:not([disabled])', timeout: 12000 },
    { k: 'focus', sel: '.dk-km-matrix' },
    {
      k: 'say',
      speaker: 'ai',
      text: { id: 'NIB, NPWP dan akta dibaca bersilang. Nama di NPWP tidak sama dengan nama di NIB.', en: 'The NIB, NPWP and deed are cross-checked. The name on the NPWP differs from the NIB.' },
      audio: 'km-07',
    },
    { k: 'click', sel: '[data-km="map-check"]' },
    { k: 'await', sel: '[data-km="site-photo"]', timeout: 20000 },
    {
      k: 'photo',
      asset: 'kl-karung-pasir',
      caption: { id: 'Foto gudang kiriman pemasok terpal dan karung pasir. Ilustrasi AI, simulasi.', en: 'Storeroom photo sent by the tarp and sandbag supplier. AI illustration, simulated.' },
      hold: 600,
    },
    { k: 'focus', sel: '[data-km="distance"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'GPS di foto lokasi jauh dari alamat NIB, di kecamatan lain. Mitra ini tidak bisa langsung disetujui.',
        en: 'The site photo GPS is far from the NIB address, in another district. This supplier cannot be approved straight away.',
      },
      audio: 'km-08',
    },
    {
      k: 'say',
      speaker: 'analyst',
      text: { id: 'Saya tandai cek manual. Petugas mengunjungi alamatnya dulu sebelum mitra ini masuk katalog, dan toko yang meminta menahan uang mukanya, sekitar sembilan juta rupiah.', en: 'I mark it for a manual check. An officer visits the address before this supplier joins the catalogue, and the requesting shop holds its down payment, about nine million rupiah.' },
      audio: 'km-09',
      block: false,
    },
    { k: 'click', sel: '[data-km="manual"]' },
    { k: 'await', event: 'partner.verified' },
    { k: 'focus', sel: '[data-km="money-hold"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Verifikasi dalam hitungan menit, dengan jejak keputusan yang bisa diaudit. Semua identitas, dokumen dan foto di cerita ini spesimen dan simulasi.',
        en: 'Verification in minutes, with an auditable decision trail. All identities, documents and photos in this story are specimens and simulated.',
      },
      audio: 'km-10',
    },
  ],
})

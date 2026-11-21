/**
 * demos/inti/story.ts — Mode Cerita of GAMADA Inti (Tahap 13, contract docs/build/tahap13-contract.md §1, §9.1): what
 * the shared platform under the 17 products shows a regional head and a partner bank, ±75 s at 1×. Lazy chunk
 * (registry import.meta.glob); never imports index.tsx or the world barrel (chunk cycle, §9.1 #2). Runs on a clean
 * 'story' world; the visitor's sandbox comes back afterwards.
 *
 * Inti Data: one citizen complaint lights 6 products in order (each node = one Audit Log row) → a node opens its
 * audit row → Audit Log: the hash chain is re-checked (no row changed quietly) → Inti Agen: one request fans out to
 * several products, with the reasoning trace → Inti ID: viewing as the partner bank shows only what that role may
 * open. Hooks are Inti's own data-in and the module tabs (#dk-in-tab-…).
 */
import { defineStory } from '../../demo-kit/story/define'

export default defineStory({
  id: 'inti-jejak',
  product: 'inti',
  title: { id: 'Satu aduan, enam produk, satu jejak audit', en: 'One complaint, six products, one audit trail' },
  summary: {
    id: 'Jejak data aduan warga melintasi enam produk, rantai audit diperiksa ulang, agen AI menunjukkan jejak berpikirnya, dan akses mengikuti peran.',
    en: 'A citizen complaint’s data trail crosses six products, the audit chain is re-checked, the AI agent shows its reasoning, and access follows the role.',
  },
  duration: 75,
  role: 'kepala-daerah',
  clock: '07:00',
  speakers: {
    narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' },
    lead: { name: { id: 'Kepala daerah', en: 'Regional head' }, kind: 'leader' },
    ai: { name: { id: 'Orkestrator AI Inti', en: 'Inti AI orchestrator' }, kind: 'ai' },
  },
  // the role-preview history of Inti ID (sessionStorage) never lands on the visitor's
  storageKeys: ['gamada:in:roles'],
  steps: [
    { k: 'beat', title: { id: 'Satu aduan, enam produk', en: 'One complaint, six products' } },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'GAMADA Inti adalah lapisan bersama di bawah semua produk: satu data, satu akun, satu jejak audit. Kita ikuti satu aduan banjir.',
        en: 'GAMADA Inti is the shared layer under every product: one data set, one account, one audit trail. Let us follow one flood complaint.',
      },
      audio: 'in-01',
      block: false,
    },
    { k: 'click', sel: '[data-in="play"]' },
    { k: 'await', sel: '[data-in="trail-status"][data-complete="1"]', timeout: 30000 },
    { k: 'focus', sel: '[data-in="trail"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Aduan Ibu Siti menyalakan enam produk berurutan: laporan warga, peringatan dini, meja pimpinan, surat instruksi, pengadaan, sampai UMKM lokal.',
        en: 'Mrs Siti’s complaint lights six products in turn: the citizen report, the early warning, the leader’s desk, the instruction letter, procurement and local SMEs.',
      },
      audio: 'in-02',
    },

    { k: 'beat', title: { id: 'Jejak yang bisa diperiksa', en: 'A trail anyone can check' } },
    { k: 'click', sel: '[data-in="node"][data-i="1"]' },
    { k: 'await', sel: '[data-in="to-audit"]', timeout: 8000 },
    {
      k: 'say',
      speaker: 'narr',
      text: { id: 'Setiap simpul adalah satu baris Audit Log: kapan, oleh siapa, dan kejadian apa yang memicunya.', en: 'Each node is one Audit Log row: when, by whom, and which event caused it.' },
      audio: 'in-03',
    },
    { k: 'click', sel: '[data-in="to-audit"]' },
    { k: 'await', sel: '[data-in="verify"]', timeout: 10000 },
    { k: 'click', sel: '[data-in="verify"]' },
    { k: 'await', sel: '[data-in="verify-result"][data-ok="1"]', timeout: 8000 },
    { k: 'focus', sel: '[data-in="verify-result"]' },
    {
      k: 'say',
      speaker: 'lead',
      text: {
        id: 'Jadi kalau inspektorat bertanya, saya bisa tunjukkan bahwa tidak ada catatan yang diubah diam-diam.',
        en: 'So when the inspectorate asks, I can show that no record was changed quietly.',
      },
      audio: 'in-04',
    },

    { k: 'beat', title: { id: 'Agen AI dengan jejak berpikir', en: 'An AI agent that shows its reasoning' } },
    { k: 'click', sel: '#dk-in-tab-agen' },
    { k: 'await', sel: '[data-in="chip-flood"]', timeout: 10000 },
    { k: 'click', sel: '[data-in="chip-flood"]' },
    { k: 'await', sel: '[data-in="plan"]', timeout: 25000 },
    { k: 'focus', sel: '[data-in="plan"]' },
    {
      k: 'say',
      speaker: 'ai',
      text: {
        id: 'Satu permintaan saya pecah menjadi langkah di beberapa produk. Setiap langkah, data yang dipakai, dan durasinya tercatat di jejak berpikir.',
        en: 'I split one request into steps across several products. Every step, the data it used and its timing are kept in the reasoning trace.',
      },
      audio: 'in-05',
    },

    { k: 'beat', title: { id: 'Akses sesuai peran', en: 'Access follows the role' } },
    { k: 'click', sel: '#dk-in-tab-id' },
    { k: 'await', sel: '[data-in="as-bank-mitra"]', timeout: 10000 },
    { k: 'click', sel: '[data-in="as-bank-mitra"]' },
    { k: 'focus', sel: '[data-in="as-count"]' },
    {
      k: 'say',
      speaker: 'narr',
      text: {
        id: 'Dilihat sebagai bank mitra, hanya produk pembiayaan dan verifikasi usaha yang terbuka. Data pemda tetap tertutup. Semua data di cerita ini simulasi.',
        en: 'Viewed as the partner bank, only the financing and business-verification products open. Government data stays closed. All data in this story is simulated.',
      },
      audio: 'in-06',
    },
  ],
})

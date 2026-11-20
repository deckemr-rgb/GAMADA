/**
 * faq.ts — the shared FAQ entries (home preview + the /faq page), ID + EN.
 * Ids are stable (deep links: /faq#biaya). Answers are plain strings so /faq search can highlight
 * them; paragraphs are separate strings. Framed on the ecosystem (GAMADA Inti + the three ecosystems). No prices
 * or durations are invented here: estimates are written after the free consultation, numbers come from SITE.
 */
import type { Lang } from '../lib/i18n'
import { SITE } from './site'

export type FaqId = 'beda' | 'biaya' | 'teknis' | 'purnajual' | 'keamanan-data'

export interface FaqEntry {
  id: FaqId
  q: string
  /** One string per paragraph. */
  a: string[]
}

const H = SITE.stats.responseHours

const FAQ: Record<Lang, FaqEntry[]> = {
  id: [
    {
      id: 'beda',
      q: 'Apa bedanya dengan membeli aplikasi satu per satu?',
      a: [
        'Semua produk GAMADA berdiri di atas GAMADA Inti: satu akun, satu data, dan satu jejak audit. Aduan warga yang masuk di Sapa Warga bisa muncul di meja pimpinan, peringatan banjir bisa menggerakkan stok toko, dan belanja pemda bisa mengalir ke UMKM lokal tanpa input ulang.',
        'Setiap produk punya demo yang bisa dicoba sekarang di browser, dan tur "Satu Hari di Bojonegoro" menunjukkan semuanya bekerja bersama dalam satu hari.',
      ],
    },
    {
      id: 'biaya',
      q: 'Berapa biaya dan berapa lama pemasangannya?',
      a: [
        'Tergantung jumlah produk, luas wilayah atau jumlah outlet, dan sistem yang perlu disambungkan. Karena itu kami tidak memasang daftar harga.',
        'Setelah konsultasi gratis, Anda menerima estimasi biaya dan jadwal secara tertulis, lengkap dengan rincian produk, tahapan pemasangan, dan termin pembayarannya. Banyak instansi dan usaha memulai dari satu produk dulu, lalu menambah produk lain setelah hasilnya terlihat.',
      ],
    },
    {
      id: 'teknis',
      q: 'Tim kami tidak paham teknis. Bagaimana?',
      a: [
        'Tidak masalah, justru itu tugas kami. Ceritakan alur kerja di instansi atau usaha Anda hari ini dan bagian mana yang paling merepotkan; kami yang memetakan ke produk dan peran yang tepat.',
        'Setiap peran (petugas, kepala dinas, kasir, pemilik toko, dan lainnya) mendapat tampilan yang sesuai tugasnya. Kami menyiapkan panduan singkat dan pendampingan saat produk mulai dipakai.',
      ],
    },
    {
      id: 'purnajual',
      q: 'Setelah terpasang, apakah masih didampingi?',
      a: [
        'Masih. Ada garansi perbaikan setelah pemasangan; durasinya dituliskan di penawaran supaya jelas sejak awal.',
        `Setelah masa garansi, Anda bisa lanjut dengan paket perawatan (pembaruan, pemantauan, penyesuaian kecil) atau memanggil kami per kebutuhan. Pertanyaan lewat WhatsApp kami balas paling lambat ${H} jam.`,
      ],
    },
    {
      id: 'keamanan-data',
      q: 'Bagaimana keamanan data dan hak aksesnya?',
      a: [
        'Data tetap milik instansi atau usaha Anda. Produk dapat dipasang di server dalam negeri atau on-premise, setiap peran hanya melihat yang menjadi tugasnya, dan setiap tindakan tercatat di jejak audit GAMADA Inti.',
        'Kami menerapkan praktik dasar yang wajib: koneksi HTTPS, kata sandi yang di-hash, cadangan data rutin, dan penanganan data pribadi yang memperhatikan UU Pelindungan Data Pribadi. Semua data di demo adalah simulasi. Kebutuhan khusus seperti audit keamanan atau perjanjian kerahasiaan (NDA) bisa dibahas saat konsultasi.',
      ],
    },
  ],
  en: [
    {
      id: 'beda',
      q: 'How is this different from buying separate apps?',
      a: [
        'Every GAMADA product stands on GAMADA Inti: one account, one data layer and one audit trail. A citizen complaint in Sapa Warga can reach the leader’s desk, a flood warning can move a shop’s stock, and government purchasing can flow to local SMEs with no re-typing.',
        'Every product has a demo you can try right now in the browser, and the tour "A Day in Bojonegoro" shows them all working together over one day.',
      ],
    },
    {
      id: 'biaya',
      q: 'How much does it cost, and how long does installation take?',
      a: [
        'It depends on the number of products, the size of the region or the number of outlets, and the systems that need to be connected. That is why we do not publish a price list.',
        'After the free consultation you get a written estimate of cost and timeline, with the products, installation steps and payment milestones spelled out. Many agencies and businesses start with one product and add others once the results show.',
      ],
    },
    {
      id: 'teknis',
      q: 'Our team is not technical. Is that a problem?',
      a: [
        'Not at all, that part is our job. Tell us how your agency or business works today and what slows you down; we map it to the right products and roles.',
        'Each role (officer, department head, cashier, shop owner and more) gets a view that fits its job. We prepare a short guide and hands-on help when the products go live.',
      ],
    },
    {
      id: 'purnajual',
      q: 'Do you still help after installation?',
      a: [
        'Yes. Every installation comes with a fix warranty; its length is written into the proposal so it is clear from the start.',
        `After the warranty you can continue with a maintenance plan (updates, monitoring, small adjustments) or call us in when you need us. We answer WhatsApp messages within ${H} hours at the latest.`,
      ],
    },
    {
      id: 'keamanan-data',
      q: 'How are data and access kept safe?',
      a: [
        'Your data stays with your agency or business. The products can run on servers in Indonesia or on-premise, each role only sees what its job needs, and every action is logged in the GAMADA Inti audit trail.',
        'We apply the essential practices: HTTPS everywhere, hashed passwords, regular backups and personal data handled with Indonesia’s Personal Data Protection Law in mind. All data in the demos is simulated. Special requirements such as a security audit or a non-disclosure agreement can be discussed in the consultation.',
      ],
    },
  ],
}

/** All FAQ entries in one language, in display order. */
export function faqFor(lang: Lang): FaqEntry[] {
  return FAQ[lang]
}

/** One entry by id. */
export function faqEntry(lang: Lang, id: FaqId): FaqEntry | undefined {
  return FAQ[lang].find((e) => e.id === id)
}

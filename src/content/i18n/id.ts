/**
 * id.ts — Indonesian copy (source of truth for the dictionary shape; en.ts must match it).
 * Global shell (nav, footer, WhatsApp, page shells) + the home sections (./home/*).
 */
import { scenes } from './home/scenes'
import { stats } from './home/stats'
import { about } from './home/about'
import { services } from './home/services'
import { portfolio } from './home/portfolio'
import { ecosystem } from './home/ecosystem'
import { security } from './home/security'
import { why } from './home/why'
import { testimonials } from './home/testimonials'
import { faqPreview } from './home/faqPreview'
import { contact } from './home/contact'

export const id = {
  langName: 'Bahasa Indonesia',
  meta: {
    siteTitle: 'GAMADA — Ekosistem produk AI untuk pemerintah daerah dan bisnis',
    description:
      'GAMADA Inti dan 17 produk AI dalam 3 ekosistem: Satu Daerah untuk pemerintah daerah, Usaha Pintar untuk bisnis, dan Pasar Daerah yang menjembatani keduanya. Semua demo bisa dicoba langsung di browser.',
  },
  a11y: {
    skip: 'Lewati ke konten utama',
    home: 'GAMADA, ke beranda',
    mainNav: 'Navigasi utama',
    openMenu: 'Buka menu',
    closeMenu: 'Tutup menu',
    menu: 'Menu',
    language: 'Bahasa',
    readingProgress: 'Progres membaca',
    loading: 'Memuat halaman',
    sound: 'Suara',
    soundOn: '(menyala)',
    soundOff: '(mati)',
    sceneNav: 'Navigasi adegan',
    goToScene: 'Ke adegan',
    langFailed: 'Versi bahasa Inggris belum bisa dimuat. Periksa koneksi, lalu coba lagi.',
  },
  error: {
    title: 'Ups, halaman gagal dimuat.',
    body: 'Mungkin koneksi terputus atau situs baru saja diperbarui. Coba muat ulang halaman ini.',
    reload: 'Muat ulang',
    home: 'Ke beranda',
  },
  preloader: {
    caption: 'Ekosistem produk AI',
    loading: 'Memuat GAMADA',
    skip: 'Klik untuk melewati',
  },
  nav: {
    services: 'Layanan & Produk',
    eco: 'Ekosistem',
    ecoMenu: 'Buka menu Ekosistem',
    faq: 'FAQ',
    cta: 'Konsultasi Gratis',
    menuNote: 'Indonesia · remote friendly',
  },
  wa: {
    tooltip: 'Chat kami',
    label: 'Chat dengan GAMADA lewat WhatsApp (tab baru)',
    prefill: 'Halo GAMADA, saya mau konsultasi soal project saya.',
  },
  footer: {
    blurb:
      'Ekosistem produk AI untuk pemerintah daerah dan bisnis di Indonesia. Satu fondasi, tiga ekosistem, dan setiap produk bisa dicoba langsung di browser sebelum dipasang.',
    servicesTitle: 'Layanan',
    services: [
      { label: 'Layanan & Produk', to: '/#layanan' },
      { label: 'Semua ekosistem', to: '/ekosistem' },
    ],
    ecoTitle: 'Ekosistem',
    github: 'GitHub',
    contactTitle: 'Kontak',
    whatsapp: 'WhatsApp',
    location: 'Indonesia — remote friendly',
    rights: 'Seluruh hak cipta dilindungi.',
    ecosystem: 'Bagian dari ekosistem',
    sceneLabel: 'Ilustrasi malam: siluet bukit dan kunang-kunang',
  },
  home: {
    scenes,
    stats,
    about,
    services,
    portfolio,
    ecosystem,
    security,
    why,
    testimonials,
    faqPreview,
    contact,
  },
  pages: {
    backHome: 'Kembali ke beranda',
    faq: {
      title: 'Pertanyaan yang sering ditanyakan',
      eyebrow: 'FAQ',
      lead: 'Cara kerja ekosistem, biaya dan lama pemasangan, pendampingan, serta keamanan data.',
    },
    notFound: {
      title: 'Jalurnya hilang di gelap',
      eyebrow: '404',
      lead: 'Halaman yang Anda cari tidak ada atau sudah dipindah. Ikuti kunang-kunang untuk pulang.',
      cta: 'Pulang ke beranda',
    },
  },
}

/** Widened copy of the Indonesian dictionary: every other language must provide the same keys. */
export type Dict = typeof id

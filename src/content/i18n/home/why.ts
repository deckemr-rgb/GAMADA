/**
 * Home: "Kenapa GAMADA" (#fondasi). Six principles in a bento grid + the second stat strip
 * (values come from content/ecoNav.ts → TOUR_NAV.chapters, SITE_COUNTS.regions / .roles, and SITE.stats.responseHours).
 */
type WhyKey = 'ecosystem' | 'security' | 'ops' | 'insight' | 'scale' | 'local'

interface WhyFeature {
  key: WhyKey
  title: string
  text: string
}

const id = {
  eyebrow: 'Kenapa GAMADA',
  title: 'Fondasi yang membuat layanan tetap jalan.',
  lead: 'Tampilan bagus itu awalnya saja. Ini enam prinsip yang dipegang setiap produk di ekosistem GAMADA, dari kantor kecamatan sampai toko di pasar.',
  features: [
    {
      key: 'ecosystem',
      title: 'Ekosistem yang terhubung',
      text: 'Aduan warga, peringatan dini, kasir toko, dan laporan pimpinan berbagi satu akun dan satu data di GAMADA Inti. Data cukup dimasukkan sekali, lalu muncul di produk yang membutuhkannya.',
    },
    {
      key: 'security',
      title: 'Keamanan & kepatuhan',
      text: 'Akses berbasis peran, enkripsi, dan cadangan rutin. Data pelanggan ditangani dengan memperhatikan UU Pelindungan Data Pribadi.',
    },
    {
      key: 'ops',
      title: 'Operasional lebih ringan',
      text: 'Pekerjaan manual yang berulang dipindah ke sistem, supaya petugas dan tim usaha bisa fokus melayani warga dan pelanggan.',
    },
    {
      key: 'insight',
      title: 'Keputusan dari data',
      text: 'Dasbor yang menjawab pertanyaan nyata: kecamatan mana yang terdampak, harga apa yang naik, stok mana yang menipis.',
    },
    {
      key: 'scale',
      title: 'Mulai dari satu produk',
      text: 'Pasang satu produk dulu, lalu tambah produk, pengguna, dan wilayah tanpa membangun ulang dari nol.',
    },
    {
      key: 'local',
      title: 'Dekat & berbasis lokal',
      text: 'Tim di Indonesia, dukungan lewat WhatsApp dalam bahasa sehari-hari, dan pembayaran lokal seperti QRIS sejak hari pertama.',
    },
  ] as WhyFeature[],
  ecoNodes: ['Warga', 'Pimpinan', 'Usaha', 'UMKM'] as [string, string, string, string],
  ecoCenter: 'Data',
  localChips: ['Tim Indonesia', 'Dukungan WhatsApp', 'QRIS & transfer bank', 'WIB · WITA · WIT'],
  statsTitle: 'Bukti yang bisa dicoba, bukan sekadar janji.',
  tourChapters: 'Bab tur "Satu Hari di {region}"',
  regions: 'Wilayah contoh di peta nyata',
  roles: 'Peran yang bisa dicoba',
  responseHours: 'Waktu balas maksimal',
  hoursSuffix: ' jam',
}

export const why = id

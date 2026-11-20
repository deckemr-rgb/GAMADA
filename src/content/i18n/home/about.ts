/** Home section copy: about (ID). The English copy lives in ./about.en.ts
 * (a separate module so the EN dictionary can load lazily, spec §14) and must have exactly this shape. */
const id = {
  eyebrow: 'Sekilas tentang GAMADA',
  title: 'Kami membangun alat kerja digital yang benar-benar dipakai.',
  lead: 'GAMADA membangun ekosistem produk AI untuk pemerintah daerah dan bisnis di Indonesia. Dari layanan aduan warga dan pantauan wilayah sampai modul kasir toko, semua produk berbagi data wilayah yang sama, supaya keputusan diambil lebih cepat dan pekerjaan berulang tidak lagi menyita waktu tim Anda.',
  body: 'Cara kerja kami sederhana. Kami dengarkan dulu masalahnya, lalu tunjukkan prototipe yang bisa diklik secepat mungkin. Setelah itu sistemnya dibangun bertahap, dan Anda selalu tahu sampai mana pekerjaannya.',
  facts: [
    { title: 'Coba dulu, baru putuskan', text: 'Demo di situs ini berjalan langsung di browser Anda, bukan sekadar gambar.' },
    { title: 'Dibuat untuk usaha lokal', text: 'Bahasa Indonesia, Rupiah, dan alur WhatsApp sudah dipikirkan sejak awal.' },
    { title: 'Respons maksimal {h} jam', text: 'Ceritakan kebutuhan Anda lewat WhatsApp, lalu kami bantu memetakan langkah pertamanya.' },
  ],
  figureLabel: 'Ilustrasi tiga antarmuka ekosistem: Modul Kasir Toko Autopilot, status 20 kecamatan di Siaga Wilayah, dan antrean aduan Sapa Warga.',
  caption: 'Ilustrasi antarmuka, bukan data asli.',
  mock: {
    pos: {
      url: 'toko-autopilot · modul kasir',
      title: 'Ringkasan hari ini',
      today: 'Hari ini',
      kpis: [
        { label: 'Transaksi', value: '128' },
        { label: 'Omzet', value: 'Rp 4,2 jt' },
        { label: 'Produk habis', value: '3' },
      ],
      chart: 'Penjualan 7 hari',
      days: ['S', 'S', 'R', 'K', 'J', 'S', 'M'],
    },
    region: {
      url: 'siaga-wilayah · ilustrasi',
      title: 'Kecamatan',
      ok: 'aman',
      alert: 'waspada',
      quiet: 'belum lapor',
    },
    tickets: {
      url: 'sapa-warga · ilustrasi',
      title: 'Aduan warga',
      jobs: [
        { name: 'Jalan berlubang di jalan utama', status: 'Selesai' },
        { name: 'Lampu jalan padam', status: 'Diproses' },
        { name: 'Sampah menumpuk di pasar', status: 'Masuk' },
        { name: 'Saluran air tersumbat', status: 'Masuk' },
      ],
    },
  },
}

export const about = id

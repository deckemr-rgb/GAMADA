/**
 * Home section copy: testimonials (ID). The English copy lives in ./testimonials.en.ts
 * (a separate module so the EN dictionary can load lazily, spec §14) and must have exactly this shape.
 * Every quote is an ILLUSTRATION (no real client, no names): role-based attributions only.
 */
const id = {
  eyebrow: 'Gambaran pengalaman',
  title: 'Seperti apa rasanya memakai ekosistem GAMADA.',
  lead: 'Tiga cerita di bawah ini, satu dari setiap ekosistem, adalah ilustrasi yang kami tulis untuk menggambarkan hasil yang kami kejar. Semuanya bukan ulasan klien asli.',
  label: 'Ilustrasi, bukan ulasan klien asli',
  carouselLabel: 'Ilustrasi testimoni',
  slideOf: (n: number, total: number) => `${n} dari ${total}`,
  prev: 'Testimoni sebelumnya',
  next: 'Testimoni berikutnya',
  goTo: (n: number) => `Tampilkan testimoni ${n}`,
  pause: 'Jeda putar otomatis',
  play: 'Lanjutkan putar otomatis',
  hint: 'Geser, atau pakai tombol panah',
  status: (n: number, total: number, who: string) => `Testimoni ${n} dari ${total}: ${who}`,
  items: [
    {
      icon: 'phone',
      service: 'Satu Daerah · Sapa Warga',
      quote:
        'Aduan yang sama dari banyak warga dulu kami catat satu per satu dari grup WhatsApp. Sekarang aduannya terkumpul jadi satu tiket, petugas lapangan langsung tahu harus ke mana, dan warga dapat kabar sampai selesai.',
      role: 'Petugas layanan aduan kabupaten',
      place: 'Jawa Timur',
    },
    {
      icon: 'cup',
      service: 'Usaha Pintar · Toko Autopilot',
      quote:
        'Dulu stok biji kopi dicatat di buku dan hampir tiap minggu selisih. Sekarang kasir, stok, dan PO ke pemasok saling nyambung, jadi laporan harian tinggal saya buka dari HP sebelum tutup kedai.',
      role: 'Pemilik kedai kopi',
      place: 'Yogyakarta',
    },
    {
      icon: 'bag',
      service: 'Pasar Daerah · Katalog Lokal',
      quote:
        'Usaha katering kecil seperti kami dulu jarang tahu ada kebutuhan dari dinas. Sekarang permintaannya masuk ke katalog, identitas usaha kami sudah terverifikasi, dan kami bisa mengajukan harga sendiri.',
      role: 'Pemilik usaha katering',
      place: 'Makassar',
    },
  ],
}

export const testimonials = id

/**
 * tour/narration.diy.id.ts — narasi "Satu Hari di DIY" (Tahap 14, spesifikasi §9.3), bab 1–20, ≤ 60 kata per bab;
 * dimuat hanya untuk ?region=diy. {placeholder} diisi dari dunia (world-steps.ts chapterFacts): nama sungai, gunung,
 * waduk, pasar dan istilah wilayah (Kemantren/Kapanewon, Mantri Pamong Praja/Panewu, Lurah) datang dari pack.
 * Semua kejadian SIMULASI. Pejabat hanya jabatan (Sekda DIY); Gubernur hanya sebagai tujuan kiriman ringkasan
 * ({desk} = "Dikirim ke meja Gubernur"), tanpa kutipan, keputusan, atau sapaan atas nama beliau (kontrak §5).
 */
import type { Narration } from './types'

/** judul bab di daftar bab, poster, dan judul dokumen (menggantikan content/tour.ts untuk DIY) */
export const TITLES: Record<number, string> = {
  1: 'Hujan lebat di lereng Merapi; prakiraan +6 jam; bantaran Kali Code waspada',
  2: 'Peringatan lahar dingin dan banjir Kali Code terbit; terkirim ke mantri pamong praja, lurah, dan warga',
  3: 'Briefing pagi tersusun sendiri untuk Sekda DIY; "Wilayah mana paling berisiko?"',
  4: 'Warga bantaran Code mengirim pesan suara dan foto; tiket dan klaster aduan banjir',
  5: 'Rapat koordinasi; notulen dan tindak lanjut tersusun live; disposisi ke OPD',
  6: 'Hoaks "Waduk Sermo jebol" dibantah data simulasi; klarifikasi Humas terbit',
  7: 'Paket darurat pompa air dianalisis: HPS kemahalan dan peserta terafiliasi',
  8: 'Kebutuhan karung pasir dan terpal dicocokkan ke UMKM lokal berlencana',
  9: 'UMKM baru diverifikasi KYB, lalu lencananya muncul',
  10: 'Toko bangunan menerima notifikasi tender, skor peluang, penawaran terkirim',
  11: 'Prediksi permintaan melonjak; PO otomatis ke supplier; supplier membalas',
  12: 'Chat penjualan dinilai; coaching untuk kasir baru',
  13: 'Nota pembelian stok menjadi jurnal; status pajak "siap"',
  14: 'Skor usaha naik, koperasi mitra menyetujui modal kerja',
  15: 'Keluhan "pengiriman lambat" ditangani dengan balasan massal',
  16: '50 pendaftar bansos banjir diverifikasi; NIK ganda ditahan',
  17: 'Harga di pasar kota naik; pedagang dan UMKM terdampak; operasi pasar',
  18: 'Dampak banjir dan operasi pasar pada ekonomi kemantren dan kapanewon',
  19: 'Penutupan hari: jejak data aduan Ibu Siti melintasi 6 produk',
  20: 'Ringkasan: angka hari ini, dikirim ke meja Gubernur, PDF bawa pulang',
}

const N: Narration = {
  1: {
    title: 'Hujan lebat di lereng {volcano}',
    body: 'Pukul enam pagi, hujan lebat mengguyur lereng {volcano} sejak dini hari, dan sungai yang berhulu di sana mulai naik. Siaga Wilayah menjalankan prakiraan enam jam: {n} {kw} di bantaran {river} ({kecs}) masuk zona waspada, puncak hujan {mm} mm/jam (simulasi).',
    happened: ['Prakiraan hujan +6 jam dijalankan', '{n} {kw} di bantaran {river} masuk zona waspada'],
    caps: ['Mulai dari prakiraan cuaca', 'Prakiraan +6 jam berjalan di peta', 'Lapisan peta: hujan, sungai, wilayah'],
  },
  2: {
    title: 'Peringatan lahar dingin dan banjir',
    body: 'Pukul 06.20 peringatan lahar dingin {lahar} terbit untuk {laharUnits}, disusul peringatan banjir {river} untuk {Kw} {kec}. Siaga Wilayah mengirimnya ke {camat} {kh} dan {k} {dh}; {w} warga bantaran menerima pesan di HP mereka. Total {r} penerima, semua tercatat di jejak data.',
    happened: ['Peringatan lahar dingin {lahar} terbit', 'Peringatan banjir {river}: {r} penerima', 'Sapa Warga menampilkan pesan di HP warga'],
    caps: ['Peringatan banjir {Kw} {kec} terbit', 'Penerima: {kh} dan {dh} di zona', 'Kirim ke {r} penerima', 'Pesan peringatan di HP warga'],
  },
  3: {
    title: 'Briefing pagi untuk {head}',
    body: 'Pukul tujuh, Meja Pimpinan menyusun briefing pagi untuk {head}: {items} butir dari {products} produk, masing-masing bertaut ke sumbernya. Pertanyaan "wilayah mana paling berisiko?" dijawab dengan data; jawabannya menunjuk {Kw} {kec}, lengkap dengan sumbernya.',
    happened: ['Briefing {items} butir tersusun', 'Pertanyaan data dijawab dengan sumber'],
    caps: ['Susun briefing pagi', 'Dengarkan briefing', 'Tanya data: wilayah mana paling berisiko?'],
  },
  4: {
    title: 'Laporan warga bantaran {river}',
    body: 'Ibu Siti Aminah dari {dw} {desa} di bantaran {river} mengirim pesan suara berbahasa daerah; tetangganya mengirim foto genangan lewat WhatsApp. Sapa Warga menerjemahkan, membuat tiket {code}, lalu mengelompokkan {k} aduan banjir ({photos} berfoto) menjadi satu klaster yang terhubung ke peringatan banjir.',
    happened: ['Tiket {code} dibuat dari pesan suara', 'Klaster {k} aduan, {photos} dengan foto', 'Banjir terkonfirmasi warga'],
    caps: ['Pesan suara dalam bahasa daerah', 'Konsol petugas: tiket {code}', 'Klaster {k} aduan di sekitar {dw} {desa}'],
  },
  5: {
    title: 'Rapat koordinasi dan disposisi',
    body: 'Rapat koordinasi banjir {river} berjalan; notulen dan {tasks} tindak lanjut tersusun saat rapat. Instruksi dari Meja Pimpinan atas klaster aduan tadi menjadi surat dan disposisi yang langsung masuk ke {opd1} dan {opd2}.',
    happened: ['Notulen dan {tasks} tindak lanjut tersusun', 'Disposisi ke {opd1} dan {opd2}'],
    caps: ['Putar rekaman rapat', 'Notulen menulis sendiri', 'Tindak lanjut dibagi ke OPD'],
  },
  6: {
    title: 'Hoaks "{dam} jebol"',
    body: 'Pukul sepuluh, kabar "{dam} jebol" menyebar: {posts} unggahan dalam beberapa menit. Radar Isu menandainya sebagai dugaan hoaks, data tinggi muka air {dam} di Siaga Wilayah (simulasi) membantahnya, Humas memastikannya, dan klarifikasi terbit {m} menit setelah isu terdeteksi.',
    happened: ['{posts} unggahan isu terdeteksi', 'Klarifikasi terbit dalam {m} menit', 'Kabar "Merapi erupsi besar" dibantah status dan sensor (simulasi)'],
    caps: ['Lonjakan unggahan "{dam} jebol"', 'Klarifikasi Humas terbit', 'Sentimen mulai pulih'],
  },
  7: {
    title: 'Paket darurat pompa air diperiksa',
    body: 'Paket darurat pompa air diperiksa Awas Belanja: HPS {gap}% di atas harga pasar (selisih {overpay}, simulasi) dan {aff} peserta terafiliasi. Rekomendasinya: koreksi HPS dan undang UMKM lokal lewat Katalog Lokal.',
    happened: ['HPS {gap}% di atas harga pasar', '{aff} peserta terafiliasi', 'UMKM lokal diundang'],
    caps: ['Selisih HPS dan harga pasar', 'Jalankan analisis paket', 'Rekomendasi: undang UMKM lokal'],
  },
  8: {
    title: 'Kebutuhan dicocokkan ke UMKM lokal',
    body: 'Kebutuhan {bags} karung pasir dan {tarps} terpal untuk bantaran {river} dicocokkan ke UMKM lokal yang paling cocok (lencana Terverifikasi dan Pajak Rapi ikut dinilai): {matches} kecocokan. Pesanan dikirim ke {biz}.',
    happened: ['{matches} UMKM cocok', 'Pesanan dikirim ke {biz}'],
    caps: ['Papan pencocokan UMKM', 'Pesanan terkirim ke {biz}'],
  },
  9: {
    title: 'UMKM baru lolos verifikasi',
    body: 'Usaha milik {owner}, {biz}, diverifikasi Kenal Mitra: dokumen, lokasi, dan pemilik cocok. Lencana Terverifikasi langsung muncul di Katalog Lokal; kini {verified} usaha terverifikasi.',
    happened: ['KYB {biz} lolos', 'Lencana muncul di Katalog Lokal'],
    caps: ['Mulai verifikasi KYB', 'Cek lokasi usaha', 'Setujui mitra'],
  },
  10: {
    title: 'Tender darurat, penawaran terkirim',
    body: 'Toko bangunan menerima notifikasi tender darurat karung dan terpal senilai {hps} (simulasi). Skor peluang menangnya {p}%; dokumen penawaran tersusun dan terkirim tanpa mengetik ulang data usaha.',
    happened: ['Skor peluang {p}%', 'Penawaran terkirim'],
    caps: ['Skor peluang menang {p}%', 'Penawaran terkirim'],
  },
  11: {
    title: 'Prediksi melonjak, PO otomatis',
    body: 'Prediksi permintaan {item} melonjak {x}% karena banjir. Toko Autopilot menyiapkan PO {po}; PO dikirim ke {supplier}, dan pemasok membalas dengan jadwal kirim.',
    happened: ['Permintaan {item} +{x}%', 'PO {po} terkirim', 'Pemasok membalas'],
    caps: ['Banner banjir: permintaan naik', 'Grafik prediksi permintaan', 'Kirim PO ke pemasok', 'Balasan pemasok masuk'],
  },
  12: {
    title: 'Coaching untuk kasir baru',
    body: 'Percakapan penjualan dinilai otomatis per kriteria. {agent}, kasir baru, mendapat coaching tepat pada momen yang terlewat, lengkap dengan contoh kalimat.',
    happened: ['Momen bermasalah ditandai', 'Coaching ditugaskan ke {agent}'],
    caps: ['Momen bermasalah di rekaman', 'Coaching ditugaskan'],
  },
  13: {
    title: 'Nota jadi jurnal, pajak siap',
    body: 'Nota pembelian stok dari PO tadi berubah jadi jurnal yang seimbang. Pajak Beres menghitung PPh dan menandai status pajak bulan ini: siap lapor.',
    happened: ['Nota diproses menjadi jurnal', 'Status pajak: siap lapor'],
    caps: ['Proses nota pembelian', 'Pajak bulan ini siap lapor'],
  },
  14: {
    title: 'Skor usaha naik, modal disetujui',
    body: 'Data pembukuan dan pajak yang rapi menaikkan skor usaha ke {score} ({band}). Pemilik membagikan datanya; {lender} melihatnya dan menyetujui modal kerja {plafon} (simulasi).',
    happened: ['Skor usaha {score} ({band})', 'Modal kerja {plafon} disetujui'],
    caps: ['Skor usaha naik', 'Koperasi menyetujui modal kerja'],
  },
  15: {
    title: 'Balasan massal untuk keluhan',
    body: 'Keluhan "pengiriman lambat" naik {x}% sejak banjir. Pantau Merek mengelompokkannya; {n} balasan empatik dikirim sekaligus, masing-masing menyebut pesanan pelanggannya.',
    happened: ['Lonjakan keluhan +{x}%', '{n} balasan terkirim'],
    caps: ['Klaster keluhan "pengiriman lambat"', '{n} balasan empatik terkirim'],
  },
  16: {
    title: 'Verifikasi massal bansos',
    body: '{n} berkas pendaftar bansos banjir diperiksa dalam hitungan detik; {d} pasang NIK ganda ditahan sebelum dana cair. Data kependudukan tetap urusan Disdukcapil kabupaten/kota.',
    happened: ['{n} berkas diperiksa', '{d} pasang NIK ganda ditahan'],
    caps: ['Mode massal', 'Proses {n} berkas', '{d} pasang NIK ganda ditemukan'],
  },
  17: {
    title: 'Harga pasar naik, UMKM terdampak',
    body: 'Banjir mengganggu pasokan: harga {komoditas} di {pasar} mulai naik, pedagang dan UMKM di sekitarnya ikut terdampak. Peringatan dini terbit {days} hari sebelum puncak; operasi pasar direkomendasikan, disetujui, dan berjalan, puncak lonjakannya ditekan sekitar {y}% (simulasi).',
    happened: ['Peringatan dini harga {komoditas}', 'Operasi pasar berjalan'],
    caps: ['Peringatan dini harga', 'Operasi pasar berjalan'],
  },
  18: {
    title: 'Dampak di ekonomi wilayah',
    body: 'Banjir menurunkan indeks ekonomi {Kw} {kec} sekitar {d} poin; operasi pasar menahan penurunannya. Angka wilayah dengan usaha terlalu sedikit disembunyikan demi anonimitas.',
    happened: ['Indeks {Kw} {kec} turun {d} poin', 'Efek operasi pasar tercatat'],
    caps: ['Peta indeks ekonomi wilayah', 'Dampak banjir dan program tercatat'],
  },
  19: {
    title: 'Penutupan hari dan jejak data',
    body: 'Hari ditutup di Meja Pimpinan. GAMADA Inti menelusuri aduan Ibu Siti melintasi enam produk, dari pesan suara sampai pesanan ke UMKM lokal; {events} peristiwa tercatat hari ini.',
    happened: ['Jejak aduan melintasi {lanes} produk', '{events} peristiwa tercatat'],
    caps: ['Ringkasan hari di Meja Pimpinan', 'Putar jejak data aduan Ibu Siti', 'Setiap simpul = satu baris Audit Log'],
  },
  20: {
    title: 'Hari ini di {region}',
    body: 'Satu hari, satu dunia data: lahar dingin, banjir {river}, aduan warga, hoaks, pengadaan, UMKM, dan harga pasar saling menyambung. Ringkasan hari ini: {desk}. Bawa pulang ringkasannya atau coba sendiri produknya.',
    happened: [],
    caps: [],
  },
}
export default N

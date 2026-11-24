# Tahap 16 · Verifikasi GAMADA

Basis Tahap 14 `3a3ab48`. Verifikasi lanjutan dilakukan pada 25 November 2026. Hasil Tahap 15 dirinci di [laporan dubbing](tahap15-laporan.md).

## Temuan situs dan tur

| Alur | Sebelum | Perubahan |
|---|---|---|
| Beranda | Judul “Ide jadi nyata.” memerlukan bacaan tambahan untuk memahami fungsi produk | Judul, ringkasan, dan ajakan membuka demo menjelaskan data wilayah dan pengguna yang dituju |
| Katalog `/demo` | Membuka 404 | Membuka katalog `/lab` dengan bahasa dan filter yang sama |
| Ekosistem | Penjelasan penggunaan data demo dan Live terpencar | Bagian Data & Pelindungan Data Pribadi menjelaskan simulasi, sumber peta, sesi browser, dan konteks AI Live |
| Opener tur | Tertulis 19 bab, pemutar menghitung 20 | Jumlah 20 mencakup ringkasan |
| Poster bab dan narasi | Tempat dan angka yang belum dihasilkan muncul sebagai `…` atau nol | Poster memakai judul bab yang sudah diketahui. Narasi dan Catatan Presenter menampilkan detail sesudah data tersedia |
| Bab 14 · Rapor Usaha | Prakiraan plafon terbaca seolah keputusan | Narasi menunggu persetujuan dan memakai produk pembiayaan serta jumlah dari rekaman keputusan dalam world tur |
| Pratinjau GitHub Pages | Satu judul untuk semua rute | Build Pages menyiapkan canonical, Open Graph, dan Twitter card untuk 26 rute di sitemap, serta fallback SPA untuk tautan langsung |

Tahap 9 dilewati atas keputusan pemilik sebagaimana dicatat dalam [rubrik persona](rubrik-persona.md). Perbandingan memakai temuan Tahap 13 dan bukti Tahap 14. Angka awal Tahap 9 tidak tersedia.

## Verifikasi teknis

- 10 tes Playwright lulus. Rangkaian mencakup tur DIY sampai ringkasan di desktop ID, desktop EN, dan viewport 390 EN, serta empat regresi baru pada alias katalog, poster, subtitel, dan fallback Mode Cerita.
- Naskah 40 bab tur, 326 trek Mode Cerita dari 18 produk di dua region, dan 42 trek briefing, rapat, dan panggilan kanonik tersedia. Produksi suara menunggu akses penyedia dan persetujuan sampel.
- TypeScript, validasi empat paket wilayah, gerbang istilah Tahap 10, dan pemindaian karakter kontrol lulus. Paket DIY memberi peringatan ukuran +9 byte pada arsip gzip wilayah. Ukuran masuk lintas demo diuji terpisah.
- Build dasar dan build `/GAMADA/` lulus. Simulasi hosting statis memverifikasi metadata, sitemap, pembukaan langsung bab DIY lewat fallback SPA, dan alias `/demo` dengan filter serta bahasa tetap aktif.
- Chrome memutar fixture AAC setelah Opus sengaja dirusak. Cue sinkron dengan pergeseran 0 ms pada titik ukur 0,75× dan 1,5×. Jeda, volume, dan pembersihan saat mengganti seed juga lulus. Audio produksi belum tersedia.

### Ukuran muatan awal

Ukuran diukur dalam byte gzip untuk build dasar. Ukuran demo dihitung di luar berkas awal beranda, dengan mesin dan worker MapLibre dikecualikan sesuai spesifikasi.

| Rute | Tahap 14 | Tahap 16 | Batas |
|---|---:|---:|---:|
| JS beranda | 259.539 | 259.554 | 259.686 |
| Radar Isu EN | 179.171 | 179.144 | 179.200 |
| Radar Isu DIY EN | 179.180 | 179.153 | 179.200 |
| Siaga Wilayah DIY EN, pertanian | 180.344 | 180.330 | 184.320 |
| Cek Berkas DIY EN, Dinsos | 183.155 | 183.145 | 184.320 |
| Meja Pimpinan DIY EN, kepala OPD | 182.121 | 182.106 | 184.320 |

## Evaluasi persona

Panel memakai [rubrik persona](rubrik-persona.md) dan dua anchor yang sama dengan [Tahap 13](tahap13-laporan.md#51-kalibrasi-anchor-untuk-tahap-16). Tahap 13 mencatat rata-rata persona sasaran 8,1 untuk produk, 6,4 untuk situs, dan 7,1 untuk tur. Skor Tahap 16 menunggu penilaian dari keempat persona. Anchor `/faq` dan tab Pantauan Live Radar Isu sudah ditangkap ulang pada 1440 px. Radar berjalan dengan data simulasi pada build ini.

### Bukti tampilan

Pemeriksaan Chrome pada 1440 × 900 dan 390 × 844 mencakup alur beranda → katalog → poster DIY. Keempat halaman yang dicatat di setiap ukuran muat tanpa gulir horizontal dan tidak menghasilkan pengecualian JavaScript. Ringkasan dicatat melalui tautan langsung ke bab 20.

| Alur | Bukti |
|---|---|
| Beranda | [Sebelum](../shots/demo/tahap-16/awal-desktop-01-home.webp) · [Sekarang](../shots/demo/tahap-16/desktop-01-home.webp) · [Ponsel](../shots/demo/tahap-16/ponsel-01-home.webp) |
| Tautan katalog | [404 sebelumnya](../shots/demo/tahap-16/awal-desktop-02-demo.webp) · [Katalog](../shots/demo/tahap-16/desktop-02-demo.webp) |
| Data dan PDP | [Ekosistem](../shots/demo/tahap-16/desktop-data-pdp.webp) |
| Tur DIY | [Pembuka ponsel](../shots/demo/tahap-16/ponsel-03-tur.webp) · [Poster bab 6](../shots/demo/tahap-16/ponsel-04-bab6.webp) · [Briefing bab 3](../shots/demo/tahap-16/desktop-bab3.webp) · [Ringkasan](../shots/demo/tahap-16/desktop-bab20.webp) |
| Anchor persona | [FAQ](../shots/demo/tahap-16/anchor-faq.webp) · [Radar Isu](../shots/demo/tahap-16/anchor-radar-isu.webp) |

## Keputusan yang masih dibutuhkan

- Akses penyedia untuk tiga sampel dubbing dan peninjauan oleh pemilik serta dua penutur asli.
- Nomor WhatsApp, email, dan nama badan usaha yang akan ditampilkan. URL publik sementara mengikuti GitHub Pages yang dipakai sekarang.
- Radar Isu Live DIY menunggu collector yang disetujui. Mode Simulasi tersedia.
- Persetujuan akhir dan perintah publikasi GitHub Pages.

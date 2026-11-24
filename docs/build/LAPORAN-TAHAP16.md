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
- Suite Playwright mencakup 917 tes. Percobaan awal mencatat 337 lulus sebelum rangkaian dijeda karena ruang drive C:. Tur DIY ponsel mencapai ringkasan, lalu Playwright mengembalikan `ENOSPC` saat menyimpan hasil. Uji ulang tur ponsel lulus setelah direktori sementara dan artefak dipindahkan ke drive E:. Rangkaian lanjutan mencakup 580 tes, termasuk uji ulang itu. Log awal ada di `.e2e/tahap16-suite.log` dan log lanjutan di `E:/gamada-tahap16-20261125/suite-lanjut.log`.
- Hasil gabungan suite adalah 876 lulus dan 41 gagal. Seluruh kegagalan berasal dari batas 200 ms pada uji INP 390 px dengan CPU 4× dan 3 pekerja. Wilayah, skenario fungsional, aksesibilitas, dan target sentuh lulus.
- TypeScript, validasi empat paket wilayah, gerbang istilah Tahap 10, dan pemindaian karakter kontrol lulus. Paket DIY memberi peringatan ukuran +9 byte pada arsip gzip wilayah.
- Self-test world mencatat 3.081 pemeriksaan lulus untuk Bojonegoro dan 3.222 untuk DIY. Self-test khusus DIY, tur, proxy AI, dan collector Radar Isu juga lulus dengan fixture lokal.
- Build dasar dan build `/GAMADA/` lulus. Simulasi hosting statis memverifikasi metadata, sitemap, pembukaan langsung bab DIY lewat fallback SPA, dan respons HTTP 200 pada alias `/demo`. Alias menjaga filter serta bahasa dan merujuk ke `/lab/` sebagai URL kanonik.
- Naskah 40 bab tur, 326 trek Mode Cerita dari 18 produk di dua region, dan 42 trek briefing, rapat, dan panggilan kanonik tersedia. Produksi suara menunggu akses penyedia dan persetujuan sampel.
- Chrome memutar fixture AAC setelah Opus sengaja dirusak. Cue sinkron dengan pergeseran 0 ms pada titik ukur 0,75× dan 1,5×. Jeda, volume, dan pembersihan saat mengganti seed juga lulus.

### Waktu respons interaksi ponsel

Ke-41 kasus yang melewati 200 ms diuji ulang dengan satu pekerja pada `3a3ab48` (Tahap 14) dan build Tahap 16. Dua belas kasus lulus pada setiap build. Sebanyak 26 kasus melewati batas pada keduanya, tiga hanya pada Tahap 14, dan tiga hanya pada Tahap 16.

| Ukuran per kasus, 390 px dan CPU 4× | Tahap 14 | Tahap 16 |
|---|---:|---:|
| Kasus di atas 200 ms | 29/41 | 29/41 |
| Median respons terlama per kasus | 280 ms | 240 ms |
| Persentil ke-90 | 720 ms | 648 ms |
| Respons terlama | 872 ms | 840 ms |

Gerbang INP masih terbuka. Hasil mentah tersedia di `E:/gamada-tahap16-20261125/inp-ab-14.json` dan `inp-ab-16.json`.

### Ukuran muatan awal

Ukuran diukur dalam byte gzip untuk build dasar. Ukuran demo dihitung di luar berkas awal beranda, dengan mesin dan worker MapLibre dikecualikan sesuai spesifikasi.

Pemeriksaan akhir `tools/budget.mjs` mencakup 162 variasi wilayah, bahasa, dan peran pada 18 demo, ditambah 29 pengukuran halaman situs. Seluruh variasi memenuhi batas. Demo terberat adalah Cek Berkas DIY EN untuk Dinsos pada 183.132 byte. Hasil lengkap tersedia di `E:/gamada-tahap16-20261125/budget.json`.

| Rute | Tahap 14 | Tahap 16 | Batas |
|---|---:|---:|---:|
| JS beranda | 259.539 | 259.554 | 259.686 |
| Radar Isu EN | 179.171 | 179.137 | 179.200 |
| Radar Isu DIY EN | 179.180 | 179.146 | 179.200 |
| Siaga Wilayah DIY EN, pertanian | 180.344 | 180.341 | 184.320 |
| Cek Berkas DIY EN, Dinsos | 183.155 | 183.132 | 184.320 |
| Meja Pimpinan DIY EN, kepala OPD | 182.121 | 182.104 | 184.320 |

### Performa beranda

Pengukuran awal terpisah melewati toleransi penurunan 5% pada kelima skenario. Uji ulang memakai `tools/perf.mjs` di Chrome 1440 × 900, DPR 1,25, CPU 4×, dan tiga pasangan pengukuran dengan urutan build bergantian. Kelima median memenuhi toleransi. Log `perf-ab-*.log` ada di `E:/gamada-tahap16-20261125/`.

| Skenario | Tahap 14 (FPS) | Tahap 16 (FPS) |
|---|---:|---:|
| Hero diam | 12,0 | 11,8 |
| Hero ke ketenangan | 24,2 | 24,3 |
| Ketenangan ke biodiversitas | 25,3 | 26,2 |
| Bagian konten | 48,4 | 48,8 |
| Kembali ke hero | 39,4 | 39,2 |

## Evaluasi persona

Panel memakai [rubrik persona](rubrik-persona.md) dan dua anchor yang sama dengan [Tahap 13](tahap13-laporan.md#51-kalibrasi-anchor-untuk-tahap-16). Tahap 13 mencatat rata-rata persona sasaran 8,1 untuk produk, 6,4 untuk situs, dan 7,1 untuk tur. Skor Tahap 16 menunggu penilaian dari keempat persona. Anchor `/faq` dan tab Pantauan Live Radar Isu sudah ditangkap ulang pada 1440 px. Radar berjalan dengan data simulasi pada build ini.

## Bukti tampilan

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

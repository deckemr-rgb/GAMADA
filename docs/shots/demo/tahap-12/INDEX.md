# Tahap 12 · screenshot Radar Isu Live

Diambil Sabtu 21 Nov 2026 ±10.55–11.15 WIB dengan skrip sementara `.shots/t12-fix/shots.mjs` (sudah dihapus). Server: Vite dev pribadi di port 5250 yang meneruskan `/api/radar` ke proxy pribadi di port 8793. Ada tiga putaran proxy:
1. `--mock`: fixture uji ditambah jawaban sintetis `.example`, dengan token presenter dan cache publik (saat pengambilan, sebagian fixture masih rekaman feed nyata; yang tampil di gambar mode uji hanya media fiktif `.example` dan akun warga bersamaran);
2. `--mock` + `RADAR_MOCK_FAIL=all`;
3. mode live nyata tanpa key: `RADAR_ENABLED=1`, garam acak, region Bojonegoro saja, DB sementara (sudah dihapus), User-Agent generik.

Format: WebP kualitas 80, DPR 1. Desktop 1440×900, ponsel 375×812 (sentuh). Panel tinggi diambil sebagai elemen utuh. Hasil: 18 gambar diambil, 17 disimpan (lihat catatan di bawah), total ±1,4 MB, terbesar 186 KB. Selama pengambilan tercatat 0 error konsol, 0 error halaman dan 0 gulir horizontal.

**Data nyata di gambar "nyata":** data live nyata, judul + tautan, tidak disimpan di repo. Tiga gambar "nyata" yang tersisa hanya memuat jumlah, status sumber dan teks alasan per sumber; tidak ada nama orang, wajah, atau isi artikel. Gambar `radar-live-tabel-sumber-nyata-1440-id.webp` dihapus (21 Nov 2026): gambar itu memuat cuplikan teaser asli seorang penerbit dan label sentimen dari pengayaan mock yang ditempelkan pada artikel nyata, dua hal yang tidak boleh ada di repo publik (spek §7.3).

Sejak putaran perbaikan fixture, semua fixture mode uji adalah replika sintetis format kabel tiap sumber (lihat `docs/build/tahap12-laporan.md`). Teks lead dan pratinjau mode uji di gambar masih versi lama (menyebut "rekaman"); teks di kode kini menyebut jawaban sintetis dan alamat fiktif.

Gambar mode uji diambil sebelum dua perbaikan kecil terakhir: badge panel kini memakai jam pembaruan terakhir, bukan jam sekarang, dan keterangan donat memakai bentuk tunggal. Gambar data nyata sudah memuat keduanya.

| File | Isi | Cacat / catatan |
|---|---|---|
| `radar-live-data-live-nyata-1440-id.webp` | **Data nyata** (RSS penerbit, cek fakta; data live nyata, judul + tautan, tidak disimpan di repo; gambar ini hanya memuat jumlah dan status). Badge bingkai "Data live · diperbarui N menit lalu" (N = menit sejak unggahan terbaru dikumpulkan), panel berbadge "Data live · diperbarui 11.03". Ringkasan "1 unggahan · 0 cerita · 2 dari 14 sumber berjalan live". | Datanya tipis: 1 berita Bojonegoro dan 0 cerita. GDELT `Gangguan` (tidak bisa dihubungi, 11 dtk). RSS dan cek fakta `Lambat` (4,6 dan 3,3 dtk). |
| `radar-live-data-live-nyata-1440-en.webp` | Data nyata, EN: "Live data · updated 6 minutes ago", "1 post · 0 stories", donat "1 post from 1 platform", panel "Live data · updated 11:03". | Sama dengan versi ID (data tipis, GDELT gangguan). |
| `radar-live-kesehatan-sumber-nyata-1440-id.webp` | Panel kesehatan sumber pada data nyata dan daftar "Sumber yang belum berjalan live": Belum live (Fact Check, YouTube, Brave, Threads, Instagram, Facebook, Reddit), Dimatikan (X, Apify, Google News), Tidak tersedia (TikTok), masing-masing dengan alasan dan alternatif. | Di kartu sempit, baris RSS dan GDELT sama-sama berlabel "Berita" (label platform, bukan nama sumber). Sumber yang belum live menulis "Diperbarui" = waktu collector menyala. |
| `radar-badge-data-simulasi-1440-id.webp` | Badge bingkai "Data simulasi" dan tombol "Lihat data live" sebelum Live dibuka. | Tombol "Simulasi / Live" di bilah atas adalah sakelar AI Demo Kit, bukan sakelar data radar. Dua sakelar ini bisa membingungkan. |
| `radar-live-data-uji-1440-id.webp` | Mode uji: badge "Data uji" di bingkai dan di semua panel; lead menyebut rekaman plus jawaban sintetis dari media fiktif `.example`, dan tanggal yang digeser. | Panduan "Coba ini" menutupi kolom kanan (perilaku lama). |
| `radar-live-data-uji-1440-en.webp` | EN, mode uji: "Test data". Klaim cerita yang tidak diterjemahkan diberi catatan "(original language, not translated)". | Klaim tetap berbahasa Indonesia, karena pengayaan mock tidak menerjemahkan. |
| `radar-live-data-uji-375-id.webp` | Ponsel 375: badge "Data uji" mendapat baris sendiri di bawah bilah alamat dan terbaca utuh (diukur `scrollWidth ≤ clientWidth`), di sebelah tombol "Simulasi". | Bilah bingkai jadi dua baris di ponsel. |
| `radar-live-tabel-sumber-1440-id.webp` | Mode uji: 6 baris live (media fiktif `.example`, YouTube warga bernama samaran `wa***`). Ada satu judul berbahasa Jawa ("Tanggule jebol neng Kanor…"). | Tabel belum menampilkan tag bahasa. Deteksi bahasa hanya tersimpan di data (`lang: jv`). |
| `radar-live-kesehatan-sumber-1440-id.webp` | Mode uji: panel kesehatan lengkap. Brave berstatus **Menunggu** (sumber berbayar tidak di-poll di latar). Sumber yang belum live berstatus Mati beserta alasannya. Kartu dengan alasan panjang kini memakai lebar penuh. | Panjang (kartu per sumber di kolom sempit). |
| `radar-live-cerita-1440-id.webp` | Cerita live "Tanggul Bengawan Solo di Kanor retak…" (3 unggahan dari 3 penerbit fiktif) dengan badge "Perlu verifikasi", skor kemungkinan hoaks 6% beserta alasan, kartu unggahan pertama, dan tabel sumber cerita berbadge "Data uji". | Badge "Perlu verifikasi" tetap tampil walau skornya 6% (laci cerita selalu menandai cerita yang belum ditinjau). |
| `radar-live-pratinjau-sumber-1440-id.webp` | "Buka sumber" pada baris live: ringkasan yang disimpan, badge "Data uji", catatan bahwa alamat berasal dari rekaman atau media fiktif, dan satu tautan keluar "Buka di situs asli". | — |
| `radar-live-presenter-masuk-1440-id.webp` | `?presenter=1`: formulir token presenter (type password, disimpan di sessionStorage tab). | — |
| `radar-live-presenter-aktif-1440-id.webp` | Presenter masuk: "Presenter aktif", kolom kata kunci, "Cari live", "Keluar presenter". Token tidak pernah muncul di URL (dicek). | — |
| `radar-live-fallback-semua-gagal-1440-id.webp` | `RADAR_MOCK_FAIL=all`: kembali ke Simulasi dengan pemberitahuan "Semua sumber live sedang gangguan. Kembali ke data simulasi." | Baru muncul setelah aturan fallback diperbaiki: Brave yang masih `menunggu` tidak lagi menahan fallback. |
| `produk-radar-keamanan-data-1440-id.webp` | Halaman produk, "Keamanan & Data untuk Radar Isu Live": 7 kartu, termasuk kartu baru "Hak warga dan pengendali data" (pemda sebagai pengendali, hak UU 27/2022 Pasal 5–13 lewat kontak resmi pemda, pemberitahuan kebocoran 3 × 24 jam Pasal 46). | Kartu ketujuh memakai lebar penuh baris. |
| `produk-radar-keamanan-data-1440-en.webp` | Sama, EN. | — |
| `produk-radar-keamanan-data-375-id.webp` | Sama, ponsel 375, satu kolom. | Panjang. |

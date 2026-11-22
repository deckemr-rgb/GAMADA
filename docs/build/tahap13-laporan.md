# Laporan Tahap 13: semua demo realistis, Mode Cerita, backlog motion

Acuan:
- spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §1–3, §8 (8.1–8.3 dan "Tambahan"), §11, §12 baris 13;
- rencana tahap `docs/build/tahap13-plan.md` (default §D, dijalankan tanpa menunggu persetujuan);
- kontrak lajur `docs/build/tahap13-contract.md` (§9 bagian 1, §10 bagian 2, §11 putaran perbaikan);
- rubrik persona `docs/build/rubrik-persona.md` (mengikat untuk skor);
- kredit foto `docs/assets/credits.md`.

Basis: HEAD `deb05d8` (bagian 1 dan 2 sudah di-commit lokal). Hasil bagian 3 disiapkan sebagai commit lokal kecil. Belum di-push, tidak di-deploy.

## 1. Ringkas

| Gerbang | Status |
|---|---|
| Mode Cerita di 18 produk (tombol, `?cerita=1`, bisa diambil alih, keadaan pengunjung dipulihkan, transkrip, waveform, slot audio) | **Lolos.** 18/18 cerita selesai dengan 0 fallback. |
| Sapa Warga memenuhi §8.1 | **Lolos.** |
| Item realisme §8.3 per produk | **Lolos, dengan pemangkasan tercatat** (§2.3). |
| Backlog motion (kit dan demo yang disentuh, konstanta lewat `src/lib/motion.ts`) | **Sebagian.** Transisi masuk/keluar rute demo dan crossfade tab di kit belum dikerjakan (§9). |
| Gerbang persona: rata-rata persona sasaran ≥ 8, tidak ada produk < 7 | **Lolos setelah 1 putaran perbaikan**: 7,9 → **8,1**; produk < 7: tidak ada (sebelum dan sesudah). Situs (6,4) dan tur (7,1) dinilai terpisah dan masih di bawah 8 (§5.4). |
| typecheck, build, selftest, `gate-t10`, byte kontrol | **Lolos** (§7). |
| E2E penuh berurutan | **Lolos setelah klasifikasi.** 839/842 pada jalan penuh. 1 gagal karena celah di kit, diperbaiki; 2 INP@390 karena throttle, lolos sendirian di pohon ini dan di HEAD (§7). |
| Batas ukuran: demo ≤ 180 KB (target 175), Radar Isu ≤ 175, home JS ≤ 253,6 KB; foto 0 KB first load, ≤ 400 KB per cerita | **Lolos, sangat ketat.** Radar Isu EN 174,98; home JS 259.686 B, tepat di batas. Tiga peran landing di atas target 175 tetapi di bawah 180 (§6). |
| Tidak ada wajah nyata, logo, lambang daerah, media/akun nyata | **Lolos.** Dua foto memuat sosok kecil yang tidak bisa dikenali; dicatat di kredit (§3). |
| Persetujuan pemilik | **Menunggu** (§10). |

## 2. Yang dibangun

### 2.1 Mode Cerita (18 produk)
Setiap produk punya tombol "Putar cerita" / "Play story" di top bar, plus `?cerita=1`. Cerita berjalan sendiri di produknya. Pengunjung bisa menjeda, mempercepat, menyalakan suara sementara, atau menekan "Ambil alih" kapan saja. Cerita mulai dari world bersih dan memulihkan sandbox pengunjung saat selesai.

Durasi = nilai yang dideklarasikan. Kolom "1× nyata" diukur pemeriksa pada build bagian 2 (sebelum perbaikan). Setelah perbaikan, baris yang tidak menghalangi kini menunggu waktu bacanya, jadi cerita sedikit lebih panjang. Belum diukur ulang (§9).

| Ekosistem | Produk | Id cerita | Durasi (s) | 1× nyata (s) |
|---|---|---|---|---|
| Satu Daerah | Sapa Warga | `sapa-warga-banjir` | 90 | 69,9 |
| | Meja Pimpinan | `meja-pimpinan-pagi` | 85 | 72,4 |
| | Naskah Pintar | `naskah-pintar-pagi` | 85 | 71,2 |
| | Radar Isu | `radar-isu-bendungan` | 85 | 65,6 |
| | Siaga Wilayah | `siaga-wilayah-banjir` | 85 | 71,6 |
| | Awas Belanja | `awas-belanja-pompa` | 80 | 67,8 |
| | Cek Berkas | `cek-berkas-loket` | 80 | 66,7 |
| Usaha Pintar | Toko Autopilot | `toko-autopilot-banjir` | 85 | 72,7 |
| | Pajak Beres | `pajak-beres-tutup-bulan` | 85 | 57,8 |
| | Juara Jualan | `juara-jualan-coaching` | 85 | 56,9 |
| | Kenal Mitra | `kenal-mitra-verifikasi` | 90 | 61,1 |
| | Pantau Merek | `pantau-merek-banjir` | 90 | 86,8 |
| | TenderPilot | `tenderpilot-darurat` | 85 | 74,7 |
| Pasar Daerah | Katalog Lokal | `katalog-lokal-darurat` | 90 | 41,6 |
| | Rapor Usaha | `rapor-usaha-modal` | 85 | 53,7 |
| | Indeks Ekonomi | `indeks-ekonomi-banjir` | 85 | 53,1 |
| | Sinyal Pasar | `sinyal-pasar-banjir` | 85 | 62,1 |
| Inti | GAMADA Inti | `inti-jejak` | 75 | 62,2 |

Perbaikan kit di bagian 3:
- Dock cerita kini berada di lapisan sendiri, di atas laci dan dialog yang dibuka cerita. Dock tetap bisa diklik, dan masuk siklus Tab.
- Judul dan tombol kontrol tetap terlihat. Hanya isi dock yang menggulir.
- Toast rantai bergeser agar tidak menutupi dock.
- Sebelum snapshot, runner memuat ekosistem produk dan ekosistem yang dideklarasikan cerita. `?cerita=1` kini aman: Pajak Beres tidak lagi melewatkan 9 langkah.
- Baris narasi tidak lagi dipotong baris berikutnya sebelum selesai dibaca.
- "Ambil alih" menampilkan toast "Anda kembali ke sandbox sendiri …".
- Ikon tombol cerita di ponsel kini berbeda dari ikon jam.
- Gerbang akhir: runner menunggu kejadian alami yang tertunda sebelum snapshot, dan langkah yang terputus karena Ambil alih tidak lagi tercatat sebagai fallback (§7).

### 2.2 Sapa Warga §8.1
Laporan banjir Ibu Siti lewat tampilan aplikasi pesan, tanpa logo WhatsApp: centang, indikator mengetik, balasan cepat, foto ber-EXIF dengan watermark SIMULASI, pin lokasi, dan voice note Basa Jawa dengan transkrip dan terjemahan. Lalu tiket, klasifikasi AI, diteruskan ke Dinas PUPR dengan tembusan BPBD, tampilan petugas, status, foto "sesudah", dan rating bintang. Rantainya sampai ke Siaga Wilayah, Meja Pimpinan dan Radar Isu, masing-masing dengan bukti foto.

PUPR sebagai penangan sudah benar: air setinggi lutut di jalan, tanpa ancaman jiwa. Aduan darurat jiwa masuk ke BPBD (contoh SW-0137). Label "Estimasi tanggapan" diganti "Batas penyelesaian", dan balasan otomatis menyebut laporan mendesak ditangani lebih dulu. Jam SLA tidak diubah.

### 2.3 Realisme per produk (§8.3)

| Produk | Dikerjakan | Dipangkas dan alasannya |
|---|---|---|
| Sapa Warga | §2.2 | — |
| Siaga Wilayah | Still CCTV pos pantau, laporan foto warga, 3 tim lapangan dengan ETA | Rute tim di peta (usaha tinggi); video CCTV (sengaja hanya still) |
| Meja Pimpinan | Briefing bisa dibuka sampai bukti foto; slot suara briefing | Drill-down CCTV (risiko ukuran); suara rekaman (Tahap 15) |
| Radar Isu | Foto pembanding bendungan di draf klarifikasi | Pratinjau unggahan di akun resmi (risiko meniru akun) |
| Naskah Pintar | Surat mengikuti region, stempel SPESIMEN, cap DITERIMA; kini juga watermark SPESIMEN selebar halaman | Posisi stempel per tata letak surat (dampak rendah) |
| Cek Berkas | Galeri loket: izin usaha CV fiktif, NPWP tersamar, akta miring dengan stempel notaris fiktif, KTP Dinsos | Varian NPWP palsu (AI belum bisa menjelaskannya dengan jujur) |
| Awas Belanja | Asal harga pasar bertanggal, dokumen HPS pindaian; narasi kini menyebut BPBD | Foto pasar (tidak menambah bukti); tautan ke katalog nyata (aturan kejujuran) |
| Toko Autopilot | Struk termal 58 mm; "Kenapa?" menjelaskan dasar +340 %; makanan dihitung per hari; hemat ±45 mnt per PO; jejak persetujuan di PO; foto rak karung pasir | Foto produk di grid Kasir (akan masuk first load) |
| Pajak Beres | Nota sebagai foto HP, kini nota tempo (BELUM DIBAYAR) sesuai jurnal Utang Usaha; `onReview` diperbaiki; Tanya Pajak dibekukan per jam jawaban | Langkah Tanya Pajak di cerita (durasi) |
| Juara Jualan | Slot rekaman bernomor tersamar; baris uang untuk pemilik (model ilustratif); dialog coaching langsung terbuka | Audio panggilan (Tahap 15); peran pemilik terpisah (butuh ubahan registri) |
| Kenal Mitra | KTP spesimen dengan NIK tersamar; foto lokasi dengan GPS; sertifikat lengkap (waktu, cek, pemutus berdasarkan jabatan, alasan, ref persetujuan); narasi menyebut selisih RT | Cabang peran bank di cerita (durasi) |
| Pantau Merek | Handle disamarkan di semua tempat; ulasan berfoto; pembanding "vs akhir kemarin" tetap | Nama platform nyata (keputusan Tahap 11) |
| TenderPilot | Pengumuman tender spesimen ("PEMERINTAH … (SIMULASI)"); syarat stok kuning "menunggu PO/modal kerja"; laba bila menang; instansi penerbit sesuai paket | Tinggi skeleton (belum diukur) |
| Katalog Lokal | Foto etalase di laci Bandingkan; usulan bagi pesanan dibatasi stok dan menyebut kekurangan; jejak keputusan; piutang ke Pemda untuk UMKM | Kebutuhan 2.000 karung tetap hanya sebagian terpenuhi; kini disebut terang |
| Rapor Usaha | Foto tempat usaha; cek silang data di laci bank; syarat persetujuan bersyarat; bunga efektif; dasar UU PDP dan riwayat akses | Skor per region (menambah ±50 B first load) |
| Indeks Ekonomi | Cerita banjir; "Indeks kota" untuk kota; cek tren sebelum program; baris untuk bank | Time-lapse 12 bulan (lambat) |
| Sinyal Pasar | Bukti survei lapangan; persetujuan otomatis diganti keputusan Kepala Daerah; angka selisih-ganda sama dengan Indeks Ekonomi | Peringatan dini bersemai di world (file bersama) |
| GAMADA Inti | Integritas jejak audit; ekspor CSV/JSON dengan waktu WIB dan hash; kartu "Data & integrasi"; agen menunggu persetujuan Kepala Daerah | Residensi data nyata (klaim yang tidak ditunjukkan demo; kini disebut "saat pemasangan") |

### 2.4 Motion
- Konstanta baru per produk di `DEMO_MOTION` (`src/lib/motion.ts`), jembatan token CSS (15 properti, selftest cocok).
- Exit overlay, GuidePanel, transisi narasi tur, glide peringkat, tab lazy memudar masuk.
- Bagian 3: kanvas demo memudar masuk dari skeleton boot. Lompatan layout diperbaiki: Radar Isu CLS 0,163 → 0,003, Cek Berkas 0,107 → 0,002.

## 3. Foto
- **31 dari 36** foto selesai: ilustrasi AI dari Canva, watermark SIMULASI ditanam di piksel, chip "Ilustrasi AI · SIMULASI", AVIF/WebP 480/960/1600, lazy, 0 KB first load. Paling berat ±134 KB per cerita (batas 400).
- **5 terblokir** karena izin Canva `generate-image` ditolak: `kl-terpal`, `sp-pasar-beras`, `km-gudang`, `pm-ulasan-produk`, `ie-panen-padi`. Semuanya kini tampil sebagai sketsa SVG netral berlabel "Ilustrasi, simulasi" (bukan "Ilustrasi AI"). Kenal Mitra memakai foto karung pasir yang ada di momen GPS.
- Diminta lajur, belum dibuat: `sg-cctv-sungai-normal-{bandung,padang}`, `pm-ulasan-paket`.
- `public/media`: 138 file, 7,1 MB.
- Kredit: 36 entri di `docs/assets/credits.md`. `pm-ulasan-pesanan` ditandai tidak dipakai. Dua foto memuat sosok kecil yang tidak bisa dikenali (`sw-air-rumah-bandung`, `sp-pasar-lapak`); dicatat, akan dibangkitkan ulang bila Canva bisa dipakai.
- Pertanyaan pemilik: §10.

## 4. Temuan verifikasi
Lima pemeriksa (kejujuran dan aset, UI/a11y/ukuran, cerita Satu Daerah, cerita Usaha Pintar + Pasar Daerah, kelengkapan) menemukan **37 temuan terkonfirmasi**, ±28 unik setelah duplikat digabung. 4 lainnya dibantah.

| Tingkat | Unik | Diperbaiki | Sebagian |
|---|---|---|---|
| Tinggi | 3 | 2 | 1 |
| Sedang | 12 | 10 | 2 |
| Rendah | ±13 | ±10 | ±3 |

Yang tinggi:
1. Dock cerita tertutup laci/dialog yang dibuka cerita. Di 375 dock hilang. **Diperbaiki.**
2. `?cerita=1` memicu event Usaha Pintar sebelum modul rantainya dimuat; Pajak Beres melewatkan 9 langkah. **Diperbaiki.**
3. Katalog Lokal: petugas memilih UMKM yang lebih mahal dan stoknya kurang, lalu kebutuhan tidak terpenuhi. **Sebagian:** kini memakai usulan bagi pesanan yang dibatasi stok dan menyebut kekurangan dengan jujur. Kebutuhan 2.000 karung tetap hanya sebagian terpenuhi.

Yang sedang, semuanya ditangani: dock terlalu tinggi, toast menutupi dock, narasi Awas Belanja salah instansi, rumus Toko Autopilot, nota Pajak Beres lunas vs utang, baris narasi terpotong, surat Naskah Pintar tanpa watermark, lompatan layout Radar Isu dan Cek Berkas, foto kosong di cerita (sebagian: kini sketsa netral).

Masih terbuka: §9.

## 5. Gerbang persona

### 5.1 Kalibrasi (anchor untuk Tahap 16)
Keempat persona menilai dua anchor. Selisih awal > 2 poin di beberapa kriteria, jadi definisi rubrik dijelaskan sekali dan anchor dinilai ulang. Setelah itu tidak ada selisih > 2.

| Persona | `/faq` 1440 (buruk) J/K/W/L/P → rata | Radar Isu Live 30 dtk (baik) J/K/W/L/P → rata |
|---|---|---|
| Bupati | 6 / 4 / 2 / 7 / 4,5 → 4,7 | 7 / 7,5 / 8 / 8 / 8 → 7,7 |
| Kominfo | 6 / 5 / 2 / 7 / 5 → 5,0 | 7 / 8 / 8,5 / 8 / 8 → 7,9 |
| Direktur BPR | 5,5 / 4,5 / 2 / 6 / 4 → 4,4 | 6 / 8 / 7 / 7,5 / 8 → 7,3 |
| Pemilik usaha | 6 / 5 / 2 / 7 / 4 → 4,8 | 6,5 / 7,5 / 7 / 8 / 8 → 7,4 |

J = kejelasan, K = kredibilitas, W = momen wow, L = kelancaran, P = kepercayaan.

### 5.2 Skor per produk (sesudah putaran perbaikan)
Sasaran sesuai rubrik: Satu Daerah = Bupati + Kominfo; Usaha Pintar = Pemilik (+ BPR untuk Kenal Mitra dan TenderPilot); Pasar Daerah dan Inti = Bupati + BPR. Persona yang menjadi sasaran ditandai **tebal**. Satu Daerah tidak masuk putaran perbaikan, jadi skornya tetap. Kominfo tidak menilai ulang produk yang bukan sasarannya.

| Produk | Bupati | Kominfo | BPR | Pemilik | Sasaran sebelum → sesudah | Semua persona |
|---|---|---|---|---|---|---|
| Sapa Warga | **8,2** | **8,5** | 7,1 | 7,3 | 8,4 → 8,4 | 7,8 |
| Meja Pimpinan | **8,8** | **8,4** | 7,5 | 7,3 | 8,6 → 8,6 | 8,0 |
| Naskah Pintar | **8,0** | **8,5** | 7,3 | 7,7 | 8,3 → 8,3 | 7,9 |
| Radar Isu | **8,3** | **8,7** | 7,4 | 7,5 | 8,5 → 8,5 | 8,0 |
| Siaga Wilayah | **8,2** | **8,4** | 7,2 | 7,3 | 8,3 → 8,3 | 7,8 |
| Awas Belanja | **8,5** | **8,3** | 7,8 | 8,0 | 8,4 → 8,4 | 8,2 |
| Cek Berkas | **8,2** | **8,3** | 8,0 | 7,9 | 8,3 → 8,3 | 8,1 |
| Toko Autopilot | 7,4 | 7,6 | 7,1 | **8,1** | 7,8 → 8,1 | 7,6 |
| Pajak Beres | 7,3 | 7,6 | 7,4 | **8,1** | 7,8 → 8,1 | 7,6 |
| Juara Jualan | 7,0 | 7,6 | 7,4 | **7,7** | 7,6 → 7,7 | 7,4 |
| Kenal Mitra | 7,6 | 8,1 | **8,0** | **7,8** | 7,8 → 7,9 | 7,9 |
| Pantau Merek | 7,5 | 7,9 | 7,3 | **7,9** | 7,8 → 7,9 | 7,7 |
| TenderPilot | 7,2 | 7,7 | **7,8** | **7,8** | 7,8 → 7,8 | 7,6 |
| Katalog Lokal | **7,8** | 7,3 | **7,7** | 7,5 | 7,0 → 7,8 | 7,6 |
| Rapor Usaha | **7,5** | 7,7 | **8,0** | 8,3 | 7,7 → 7,8 | 7,9 |
| Indeks Ekonomi | **7,8** | 7,5 | **7,6** | 6,7 | 7,3 → 7,7 | 7,4 |
| Sinyal Pasar | **7,9** | 7,2 | **7,8** | 7,5 | 7,0 → 7,9 | 7,6 |
| GAMADA Inti | **7,5** | 7,7 | **8,0** | 7,2 | 7,4 → 7,8 | 7,6 |
| **Rata-rata** | | | | | **7,9 → 8,1** | 7,7 → 7,8 |

- Rata-rata persona sasaran: **7,9 sebelum (gagal), 8,1 sesudah (lolos)**.
- Produk < 7 menurut persona sasaran: tidak ada, sebelum maupun sesudah.
- Produk dengan rata-rata sasaran < 8 sesudah perbaikan: 9 (semua Usaha Pintar selain Toko Autopilot dan Pajak Beres, semua Pasar Daerah, dan Inti). Ini tidak menggagalkan gerbang, tetapi menjadi daftar kerja Tahap 16.
- Satu skor non-sasaran < 7: Indeks Ekonomi menurut pemilik usaha (6,7; "untuk saya: apa yang laku di kecamatan saya?").
- Skor TenderPilot menurut pemilik turun 8,1 → 7,8 setelah perbaikan. Syarat stok kini kuning ("menunggu PO"), yang lebih jujur tetapi kurang mulus di mata pemilik.

### 5.3 Kutipan dan isu teratas
- Bupati, Meja Pimpinan (8,8): "Satu baris briefing, saya klik, langsung ada foto warganya dan instruksi saya jadi nota dinas. Ini dipakai di rapat Senin pagi."
- Kominfo, Radar Isu (8,7): "Alur hoaks bendungan ini persis SOP kami, dan jejak persetujuan Kepala Diskominfo-nya terlihat."
- Direktur BPR, Awas Belanja: "Angkanya saya hitung ulang dan cocok sampai rupiah."
- Pemilik usaha, Rapor Usaha (8,3): "Rapikan buku, skor naik, pinjaman cair. Hari ini juga saya tunjukkan ke pembukuan saya."
- Bupati, Sinyal Pasar (sebelum perbaikan): "'Disetujui otomatis kalau saya belum putuskan'? Tidak ada pengeluaran daerah yang jalan tanpa tanda tangan saya." Sudah diperbaiki.
- Bupati dan pemilik, Siaga Wilayah: "86 desa atau 153 desa? Saya jadi ragu angkanya." Belum diperbaiki (§9).

Isu yang paling sering muncul:
- dua angka warga terdampak di Siaga Wilayah;
- angka sungai Padang menyalin Bojonegoro;
- dock menutupi KPI di 1440;
- produk Satu Daerah belum punya catatan PDP di layar (Sapa Warga, Cek Berkas);
- manfaat terukur dalam jam/rupiah belum tampil di layar pertama banyak produk.

### 5.4 Situs dan tur (semua persona, dinilai terpisah)

| Persona | Situs | Tur |
|---|---|---|
| Bupati | 6,1 | 6,8 |
| Kominfo | 6,8 | 7,3 |
| Direktur BPR | 6,3 | 7,1 |
| Pemilik usaha | 6,3 | 7,0 |
| **Rata-rata** | **6,4** | **7,1** |

Situs dan tur tidak termasuk lingkup perbaikan Tahap 13, jadi belum diperbaiki. Isu teratas, disebut semua persona:
- Hero di home tidak menyebut apa itu GAMADA dan untuk siapa.
- `/demo` membuka halaman 404.
- "19 bab" di `/tur` tidak sama dengan "BAB n / 20" di pemutar tur.
- Belum ada blok "Data & PDP".
- Narasi tur memuat angka placeholder ("0 butir dari 0 produk", "…").
- Angka ch14 tur (790 / Rp 150 jt) tidak sama dengan cerita Rapor Usaha (740 / Rp 100 jt).

Bukti: §12.

## 6. Ukuran (build default base terakhir, `tools/budget.mjs`, gzip -9)

| Halaman | Terburuk (KB) | Batas | Catatan |
|---|---|---|---|
| Home JS | 253,60 (259.686 B) | 253,6 (259.686 B) | tepat di batas; naik-turun beberapa byte antar-build karena hash nama chunk |
| Radar Isu | 174,98 (EN) | 175 | sisa 25 B |
| Cek Berkas · Dinsos | 177,60 (EN) | 180 | di atas target 175 |
| Sinyal Pasar · pemilik toko | 176,68 (EN) | 180 | di atas target 175 |
| Meja Pimpinan · Kepala OPD | 175,37 (EN) | 180 | di atas target 175 |
| Sapa Warga | 173,67 (Bandung) | 180 | |
| Meja Pimpinan | 173,56 (EN) | 180 | |
| Rapor Usaha | 173,53 (EN) | 180 | |
| Siaga Wilayah · pertanian | 171,95 (EN) | 180 | |
| Toko Autopilot | 170,83 (EN) | 180 | |
| Pajak Beres | 170,31 (EN) | 180 | |
| Cek Berkas | 169,25 (EN) | 180 | |
| Indeks Ekonomi · Kepala Daerah | 168,45 (EN) | 180 | |
| Siaga Wilayah | 167,60 (EN) | 180 | |
| Katalog Lokal · pemilik toko | 167,36 (EN) | 180 | |
| Pantau Merek · pemilik toko | 167,27 (EN) | 180 | |
| Juara Jualan | 166,52 (EN) | 180 | |
| Naskah Pintar · Kepala Daerah | 163,02 (EN) | 180 | |
| TenderPilot | 159,25 (EN) | 180 | |
| Kenal Mitra · bank | 159,14 (EN) | 180 | |
| GAMADA Inti | 158,66 (EN) | 180 | |
| Awas Belanja | 156,35 (EN) | 180 | |
| Sinyal Pasar | 148,04 (EN) | 180 | |
| `/tur/7` | 97,63 (EN) | — | |

- Permintaan `/media/` saat first load: 0 di semua demo.
- Pertumbuhan first load di bagian 3 tidak diimbangi pemangkasan, total ±0,1–0,2 KB per produk (Cek Berkas +214 B, Sinyal Pasar pemilik toko +128 B, Toko Autopilot +119 B, Pajak Beres +109 B). Semua masih di bawah batas.
- Untuk tetap di bawah batas Radar Isu, tabel faktor banjir dipindah ke chunk mesin yang lazy, dan skor Rapor Usaha per region dibatalkan.
- `tools/budget.mjs` kini juga mengukur peran Kepala OPD, Kepala Daerah (Naskah Pintar), pertanian, Inspektorat dan Dinsos.

## 7. Uji
- `npx tsc -b` bersih.
- Selftest: world 2970/0 (termasuk up, pd, foto, region, tur), radar 553/0, peta Radar 76/0, motion-css 15 properti cocok, ui lolos.
- `server/ai-proxy` `npm test` 143/0.
- `node tools/gate-t10.mjs` PASS. Grep byte kontrol kosong. Tidak ada `test.only`.
- `npm run build` (base bawaan) lolos. `dist/` adalah build itu.
- Selftest recorder Naskah Pintar gagal di HEAD juga (`import.meta.env` di tsx); di luar daftar gerbang. Selftest shell butuh server dev 5173, tidak dijalankan.
- E2E penuh (1 worker, konfigurasi bawaan): **839 dari 842 lolos** (2,1 jam). Tiga yang gagal:
  - `story-kit` "dock di atas laci (1440)": setelah Ambil alih, world pengunjung sesaat sama dengan snapshot, lalu berubah. Penyebab: di halaman yang lambat, jam pengunjung sudah melewati beberapa menit yang kejadian alaminya belum diputar saat snapshot diambil. Saat pulih, menit itu diputar ke world pengunjung. Uji ulang dengan CPU diperlambat 6× pernah menunjukkan 9 penghitung bergeser. **Diperbaiki di kit:** runner menunggu antrean kejadian alami kosong sebelum snapshot. Integrator FRI melihat kasus yang sama di 375.
  - INP@390 Awas Belanja "buka paket pompa" (248 ms) dan Indeks Ekonomi "Play frame" (920 ms). Dijalankan ulang sendirian, 3 run masing-masing: pohon ini 6/6 lolos, HEAD `deb05d8` (worktree terpisah, kondisi sama) 6/6 lolos. **Kesimpulan:** throttle mesin, bukan regresi.

  Pemeriksaan ulang `tests/e2e/tahap13/*` setelah perbaikan: 75/77. Dua kegagalan baru ditelusuri:
  - Awas Belanja, uji dokumen HPS: tes membaca angka HPS di header saat angkanya masih berhitung naik (count-up). Gagal juga di HEAD. **Tes diperbaiki tanpa dilemahkan:** tes kini menunggu header sama dengan HPS di world, lalu membandingkan dengan dokumen (lebih ketat).
  - Cerita Cek Berkas, Ambil alih: langkah yang sedang menunggu saat diambil alih mencatat "fallback" sesudah `end:takeover`. Gagal juga di build sebelum perbaikan (1 dari 2). **Diperbaiki di kit:** `ctx.fallback` diabaikan setelah cerita dihentikan.

  Sesudahnya: `cek-berkas-story` + `story-kit` 24/24 (2 kali ulang), spec Awas Belanja 6/6.

Tiga tes diubah tanpa dilemahkan:
- Kasus EN di matriks Sapa Warga kini mengharapkan "SIMULATION".
- `?cerita=1` Pajak Beres memeriksa world sama persis dengan snapshot kit.
- Uji dokumen HPS Awas Belanja menunggu header selesai berhitung dan sama dengan HPS di world.

Tes Inti kini memeriksa kolom hash di ekspor (lebih ketat). Tes baru: dock di atas laci (1440 dan 375), Pajak Beres `?cerita=1` tanpa `ensure`, dan kontrol Siaga 375 bisa disentuh di setiap langkah.

## 8. Keputusan yang diambil dengan default
| # | Hal | Keputusan |
|---|---|---|
| 28 | Sumber foto | Ilustrasi AI berlabel, watermark SIMULASI di piksel, tanpa wajah/logo/lambang. Belum ada foto stok. |
| 29 | Generator AI | Canva `generate-image`. Saat izin ditolak, dipakai sketsa SVG dan dicatat terblokir (5 foto). |
| 30 | Kedalaman motion | Hanya kit dan demo yang disentuh. Transisi rute dan crossfade tab kit belum. |
| 31 | Mode Cerita | Tombol + `?cerita=1`, tidak ditawarkan otomatis, snapshot bersih, sandbox dipulihkan. |
| 32 | Dokumen spesimen | Tetap vektor bergaya pindaian. NIK tidak valid, wajah bukan orang nyata. Semua dokumen kini bertanda SPESIMEN atau SIMULASI besar. |
| 33 | Suara | speechSynthesis sementara (mati bawaan) + transkrip. Suara asli di Tahap 15. |
| 34 | Pemangkasan | Diurutkan dampak × usaha, dicatat di §2.3. |
| — | Handle pelanggan Pantau Merek | Disamarkan juga di aliran dan ulasan. Draf balasan tetap menyapa "Kak" dengan handle samaran. Pemeriksa menemukan 0 handle tanpa samaran. |

## 9. Masih terbuka
Kit dan lintas produk:
- Belum ada transisi masuk/keluar rute demo (home JS di batas), tinggi skeleton per produk, dan crossfade tab di kit.
- Durasi cerita yang dideklarasikan 3–48 detik lebih panjang dari 1× nyata. Belum diukur ulang.
- Jam dunia tidak berjalan selama cerita, jadi semua node jejak Inti tercap 07.00.
- Toast masih menumpuk di akhir cerita. Dock menutupi sebagian grafik Dampak (Indeks Ekonomi) dan KPI di 1440.

Per produk:
- Siaga Wilayah: 86 desa / 222.400 vs 153 desa / 299.800 tanpa label cakupan. Angka sungai Padang menyalin Bojonegoro.
- Toko Autopilot: KPI +371 % pada pukul 09.00 sebelum banjir. Angka omzet melebar di 375.
- Katalog Lokal: dua vendor masih memakai foto etalase yang sama di cerita. Kebutuhan hanya sebagian terpenuhi.
- Juara Jualan: lompatan +29 setelah satu latihan. Belum ada peran pemilik.
- Pajak Beres: Laporan untuk persona BPR (tanpa gaji, Kas Rp 708 jt, Utang Rp 888 jt); +10 skor per baris jurnal (dipatok tes).
- Rapor Usaha: skor 710 sama di semua region.
- Sinyal Pasar: layar pembuka tanpa peringatan bersemai.
- Foto: 5 terblokir Canva dan 3 yang diminta lajur; dua foto bersosok kecil belum dibangkitkan ulang.
- Suara Tahap 15: kunci audio baru `jj-01b`, `tp-05b` dan teks narasi yang berubah perlu direkam.

Situs dan tur: §5.4.

## 10. Pertanyaan dan keputusan untuk pemilik
1. **Persetujuan Tahap 13.** Gerbang persona lolos (8,1, tidak ada produk < 7) setelah satu putaran perbaikan. Situs (6,4) dan tur (7,1) masih di bawah 8. Mohon putuskan: (a) setujui Tahap 13 dan bawa isu situs/tur ke Tahap 16, atau (b) minta putaran khusus situs dan tur sekarang.
2. **Canva.** (a) Apakah paket Canva Anda mengizinkan penggunaan komersial gambar AI? Sampai dikonfirmasi, foto diperlakukan sebagai aset demo. (b) Izin `generate-image` ditolak untuk agen. Mohon izinkan bila ingin 5 foto terblokir + 3 foto tambahan dibuat, dan 2 foto bersosok kecil dibangkitkan ulang.
3. **GitHub Pages.** Anda menulis "pages sudah". Mohon pastikan maksudnya: Pages sudah diaktifkan dan boleh dipakai untuk deploy? Deploy tetap menunggu perintah Anda.
4. **Tahap 12.** Key Radar Isu Live (sosmed berbayar, Brave, `ANTHROPIC_API_KEY`) dan persetujuan biayanya masih ditunggu. Tanpa itu Radar Isu tetap memakai RSS dan Simulasi.

## 11. Waktu

| Bagian | Rencana | Nyata |
|---|---|---|
| 13-1 fondasi (kit, Sapa Warga, foto P1) | perkiraan ±4 jam | Sab 21 13.11 → 19.33, ±6,4 jam (termasuk foto P2 dan restart sesi) |
| 13-2 per produk (6 lajur) | perkiraan ±6 jam | Sab 19.33 → Min 22 03.01, ±7,5 jam |
| 13-3 verifikasi, persona, perbaikan, laporan | perkiraan ±4 jam | Min 03.01 → Sen 23 ±03.45, ±24,7 jam (termasuk restart sesi dan e2e penuh 2,1 jam) |
| **Total** | **±13–16 jam** (rencana induk 22–30), selesai Min 05.00 | ±38,5 jam (Sab 13.11 → Sen ±03.45), lewat ±22 jam dari perkiraan |

Rencana tahap hanya memberi total. Pembagian per bagian adalah perkiraan menurut jumlah agen. Bagian 3 paling lama: 5 pemeriksa, 4 persona dengan kalibrasi ulang, satu putaran perbaikan dua lajur dengan penilaian ulang, dan dua kali e2e panjang di laptop yang throttled.

## 12. Screenshot
57 gambar WebP, total ±4,5 MB, di [`docs/shots/demo/tahap-13/`](../shots/demo/tahap-13/INDEX.md).

- Mode Cerita, 1440 ID, satu tengah cerita + satu realisme per produk: [Sapa Warga](../shots/demo/tahap-13/sapa-warga-cerita-1440.webp) / [realisme](../shots/demo/tahap-13/sapa-warga-realisme-1440.webp), [Meja Pimpinan](../shots/demo/tahap-13/meja-pimpinan-cerita-1440.webp), [Radar Isu](../shots/demo/tahap-13/radar-isu-realisme-1440.webp), [Siaga Wilayah](../shots/demo/tahap-13/siaga-wilayah-realisme-1440.webp), [Naskah Pintar](../shots/demo/tahap-13/naskah-pintar-realisme-1440.webp), [Cek Berkas](../shots/demo/tahap-13/cek-berkas-realisme-1440.webp), [Awas Belanja](../shots/demo/tahap-13/awas-belanja-realisme-1440.webp), [Toko Autopilot](../shots/demo/tahap-13/toko-autopilot-cerita-1440.webp), [Katalog Lokal](../shots/demo/tahap-13/katalog-lokal-realisme-1440.webp), [Sinyal Pasar](../shots/demo/tahap-13/sinyal-pasar-realisme-1440.webp), dan seterusnya (`<produk>-cerita-1440.webp`, `<produk>-realisme-1440.webp`).
- Ponsel 375: [Sapa Warga](../shots/demo/tahap-13/sapa-warga-cerita-375.webp), [Siaga Wilayah](../shots/demo/tahap-13/siaga-wilayah-cerita-375.webp), [Meja Pimpinan](../shots/demo/tahap-13/meja-pimpinan-cerita-375.webp), [Radar Isu](../shots/demo/tahap-13/radar-isu-cerita-375.webp).
- Kalibrasi: [`/faq`](../shots/demo/tahap-13/kalibrasi-faq-1440.webp), [Radar Isu Live](../shots/demo/tahap-13/kalibrasi-radar-live-30s-1440.webp).
- Bukti persona: [dock menutupi klaster](../shots/demo/tahap-13/persona-sapa-warga-dock-menutupi-1440.webp), [86 vs 153 desa](../shots/demo/tahap-13/persona-siaga-86-vs-153-desa-1440.webp), [instansi tender sebelum](../shots/demo/tahap-13/persona-tenderpilot-instansi-sebelum-1440.webp) / [sesudah](../shots/demo/tahap-13/persona-tenderpilot-instansi-sesudah-1440.webp), [Kenal Mitra sketsa sebelum](../shots/demo/tahap-13/persona-kenal-mitra-sketsa-sebelum-1440.webp) / [KYB sesudah](../shots/demo/tahap-13/persona-kenal-mitra-kyb-sesudah-1440.webp), [foto etalase kembar](../shots/demo/tahap-13/persona-katalog-foto-kembar-1440.webp), [setuju otomatis (sebelum)](../shots/demo/tahap-13/persona-sinyal-setuju-otomatis-sebelum-1440.webp), [laci bank Rapor Usaha](../shots/demo/tahap-13/persona-rapor-laci-bank-1440.webp), [placeholder tur bab 3](../shots/demo/tahap-13/persona-tur-bab3-placeholder-1440.webp), [hero home](../shots/demo/tahap-13/persona-home-hero-1440.webp).

Cacat yang masih terlihat di gambar: dock menutupi sebagian kanvas di 1440 (dock kini di atas laci, sengaja), dan toast rantai di beberapa layar akhir cerita.

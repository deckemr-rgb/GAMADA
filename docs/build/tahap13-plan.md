# Tahap 13: Semua demo realistis, Mode Cerita, backlog motion

Acuan:
- Spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md`: §8 (8.1–8.3), §11, §12 baris 13.
- Rencana induk `docs/build/tahap9-16-rencana.md`: bagian B (T13), D #7–8 dan #28–34, H (T13), J.
- Rubrik persona: `docs/build/rubrik-persona.md`.

Basis: hasil Tahap 12 (commit lokal).

Pada Sabtu 21 Nov 2026 ±04.50 pemilik meminta tahap 11–16 dikerjakan terus tanpa menunggu persetujuan. Karena itu semua keputusan di bawah memakai default §D, dan semuanya dicatat di laporan tahap. Tahap 9 (audit) dilewati, jadi daftar per produk diambil dari tabel §8.3 dan temuan Tahap 10–12, lalu diprioritaskan menurut dampak × usaha.

## Tujuan (kriteria selesai)
- Setiap produk dari 18 produk punya **Mode Cerita**:
  - tombol "Putar cerita" dan `?cerita=1`;
  - skenario end-to-end otomatis yang bisa diambil alih pengunjung kapan saja;
  - mulai dari snapshot bersih, lalu keadaan pengunjung dipulihkan saat cerita selesai;
  - teks, transkrip, waveform dan slot audio. Suara menyusul di Tahap 15.
- **Sapa Warga** memenuhi standar realisme §8.1. Contohnya laporan banjir lewat tampilan aplikasi pesan (tanpa logo WhatsApp) yang berisi:
  - foto ber-EXIF dengan watermark SIMULASI;
  - share lokasi, dan voice note bahasa daerah beserta transkrip dan terjemahannya;
  - tiket, klasifikasi AI, diteruskan ke BPBD/PUPR, tampilan petugas, foto "sesudah", dan rating.
  - Efek berantainya sampai ke Siaga Wilayah, Meja Pimpinan dan Radar Isu (ref foto di world).
- Item realisme per produk dari §8.3 dikerjakan, diurutkan dampak × usaha (§D #34).
- Backlog motion untuk kit dan demo yang disentuh (§D #30); semua konstanta baru lewat `src/lib/motion.ts`.
- Gerbang persona (§D #7–8):
  - rata-rata ≥ 8 dari semua persona;
  - tidak ada produk < 7 menurut persona sasarannya;
  - paling banyak 1 putaran perbaikan, lalu dilaporkan.

## Keputusan (default §D, tanpa jawaban pemilik)
| # | Hal | Keputusan |
|---|---|---|
| 28 | Sumber foto | Campuran. Bukti banjir dan warga memakai foto AI berlabel "ilustrasi AI" yang cocok dengan region; pasar dan toko memakai foto stok berlisensi bebas atau AI. Semuanya diberi watermark SIMULASI di dalam piksel, tanpa wajah, tanpa logo, tanpa lambang daerah atau stempel asli. Atribusi dicatat di `docs/assets/credits.md`. |
| 29 | Generator AI | Konektor Canva (`generate-image`). Bila tidak tersedia, dipakai ilustrasi SVG/CSS buatan sendiri dengan tampilan foto dan dicatat sebagai terblokir. |
| 30 | Kedalaman motion | Hanya kit dan demo yang disentuh; 284 timing CSS lama tidak ditokenkan semua. |
| 31 | Mode Cerita | Tombol plus `?cerita=1`, tidak ditawarkan otomatis. Mulai dari snapshot bersih dan memulihkan keadaan pengunjung. |
| 32 | Dokumen spesimen | Tetap vektor dengan tampilan pindaian, supaya kotak ekstraksi AI tetap presisi. NIK tidak valid, wajah bukan orang nyata. |
| 33 | Suara sampai T15 | speechSynthesis sementara (bisa dimatikan) plus transkrip. |
| 34 | Pemangkasan item | Boleh, diurutkan menurut dampak × usaha dan dicatat. |
| — | Pantau Merek, handle pelanggan (pertanyaan T11) | Disamarkan juga di aliran dan ulasan, dengan draf balasan tetap menyapa "Kak" dan menyebut handle samaran. Cek ini mengikuti §7.3 secara konsisten. |

## Pembagian kerja: 3 workflow berurutan (masing-masing < 10 agen, §J)
1. **WF 13-1: fondasi** (±5 agen)
   - Kontrak: runner Mode Cerita di atas `exec.ts`, terpisah dari engine `/tur`, dengan tombol eager ±0,3 KB dan sisanya lazy. Juga ref foto di world (`Complaint.photo` → ref), komponen `SimPhoto` dengan fallback SVG offline, dan jembatan token motion CSS.
   - Lajur A: kit Mode Cerita plus cerita Sapa Warga.
   - Lajur B: Sapa Warga §8.1 dan rantai ke Siaga, Meja dan Radar.
   - Lajur C: pipeline aset. Foto dibuat dengan Canva, lalu `sharp` mengubahnya ke AVIF/WebP beberapa ukuran dengan watermark tertanam; credits dicatat.
   - Integrasi dan gerbang.
2. **WF 13-2: per produk** (±7 agen). 6 lajur kelompok produk, masing-masing membuat `story.ts` (ID+EN), item realisme §8.3, motion pass dan e2e cerita. Lalu integrasi dan gerbang (batas ukuran 18 demo × region, e2e penuh).
3. **WF 13-3: verifikasi dan persona** (±8 agen):
   - 2 skeptis: kejujuran simulasi dan aset (wajah, logo, watermark, lisensi), serta UI/a11y/ukuran/INP;
   - 1 kritik kelengkapan dan 4 penilai persona sesuai rubrik;
   - 1 perbaikan akhir, yang mencakup 1 putaran perbaikan produk < 7, screenshot `docs/shots/demo/tahap-13/` dan laporan `docs/build/tahap13-laporan.md`.

## Gerbang
- typecheck, build, selftest world/radar/proxy, `gate-t10`, byte kontrol bersih.
- e2e relevan, 18 spec cerita, lalu e2e penuh secara berurutan; 0 error console.
- Batas ukuran: setiap demo ≤ 180 KB (target 175), Radar Isu ≤ 175, home JS ≤ 253,6 KB. Aset foto 0 KB first-load dan ≤ 400 KB per cerita.
- Total aset repo dicatat; disk dipantau (sisa ±10 GB).
- Tidak ada wajah orang nyata, logo merek, lambang daerah, atau media/akun nyata dalam simulasi.

## Risiko
- Meja Pimpinan dekat batas ukuran, jadi runner cerita dan foto wajib lazy.
- Skrip cerita rapuh terhadap perubahan hook. Setiap cerita mendapat e2e sendiri.
- Foto banjir AI paling mirip deepfake, jadi watermark ditanam di piksel dan diberi label "ilustrasi AI".
- Konektor Canva bisa tidak tersedia untuk agen. Fallback-nya ilustrasi SVG, dicatat terblokir.

## Waktu
Rencana induk 22–30 jam (tengah 26). Dengan laju nyata T11–T12 (±50% dari rencana), perkiraannya ±13–16 jam. Mulai segera setelah Tahap 12 di-commit (Sab 21 Nov ±13.30), perkiraan selesai **Minggu 22 Nov ±05.00**. Setelah itu langsung lanjut ke Tahap 14.

## Lampiran: resep foto Canva (diuji Sab 21 Nov ±13.00)
Hasil uji coba: foto banjir desa di tepi Bengawan Solo, tanpa wajah dan tanpa logo. Diekspor 1600×1280, lalu diberi watermark menjadi WebP 1600×1200 q72 sebesar 165 KB.

Langkahnya:
1. `generate-image` dengan prompt bahasa Inggris yang menyebut lokasi dan vegetasi region, serta "no people, no faces, no text, no logos, no signs". Hasilnya `jobId`.
2. `get-generate-image-job` sampai SUCCESS dan mengembalikan media id. Pratinjau lokal hanya 200×150. URL thumbnail ditandatangani, jadi ukurannya tidak bisa diubah.
3. `create-design` dengan `references: [mediaId]` dan brief "single full-bleed photo, no text". Lalu `get-create-design-async-job` sampai selesai dan mengembalikan design id.
4. `export-design` dalam `{type:'jpg', quality:92, width:1600}`, lalu unduh URL-nya dengan curl ke folder scratch.
5. `sharp` (dari root repo) untuk resize, lalu `composite` SVG watermark seukuran gambar: "SIMULASI" diagonal dengan opasitas 0,22 dan chip "Ilustrasi AI · SIMULASI". Overlay SVG harus dibuat ulang per ukuran target. Keluarannya AVIF/WebP 480/960/1600.
6. Periksa setiap foto secara visual: tidak ada wajah, logo, plat nomor terbaca, atau teks. Catat prompt, media id dan tanggal di `docs/assets/credits.md`.

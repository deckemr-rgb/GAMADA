# Laporan Tahap 11: Radar Isu, model data diperluas dan tampilan detail

Acuan: spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §6, §7.3, §11, §12; rencana tahap `docs/build/tahap11-plan.md` (disetujui Jum 20 Nov ±22.40); kontrak `docs/build/tahap11-contract.md` dan bagian Tahap 11 di `src/demo-kit/CONTRACTS.md`. Basis HEAD `f12a451`. Belum di-commit, belum di-push, tidak di-deploy.

## 1. Yang selesai

Kriteria selesai §12 terpenuhi: **setiap Cerita dan peringatan hoaks** di Radar Isu punya daftar sumber bertautan, rincian per platform, linimasa sebaran, panel cek fakta, dan peta kecamatan. Tes `tests/e2e/tahap11/radar-focus.spec.ts` membuka setiap cerita satu per satu (Bojonegoro) dan cerita pertama di Bandung dan Padang, lalu memeriksa kelima panel.

| Bagian | Isi | Screenshot |
|---|---|---|
| Live | Baris sumber ("Hari ini N unggahan masuk pantauan dari 10 sumber (simulasi)") menggantikan angka "dipindai" karangan; kartu hoaks dengan "Perlu verifikasi" dan "Lihat sumber dan sebaran"; gelembung "Isu bendungan" | [ID](../shots/demo/tahap-11/radar-live-1440-id.webp), [EN](../shots/demo/tahap-11/radar-live-1440-en.webp) |
| Cerita + tabel "Siapa yang memberitakan" | Klaim, badge status, kartu Unggahan pertama dan Jangkauan terbesar, tabel dengan ikon platform + nama, akun (warga disamarkan), cuplikan, waktu, interaksi, jangkauan, filter platform, urutan terbaru/terbesar, "Buka sumber" | [1440](../shots/demo/tahap-11/radar-cerita-hoaks-tabel-sumber-1440-id.webp), [375](../shots/demo/tahap-11/radar-tabel-sumber-375-id.webp) |
| Kartu pratinjau unggahan | Thumbnail SVG dari data, durasi video TikTok/YouTube | [kartu](../shots/demo/tahap-11/radar-kartu-pratinjau-unggahan-1440-id.webp) |
| "Buka sumber" | Halaman pratinjau di dalam demo, domain fiktif `.example`, watermark SIMULASI, catatan nama samaran | [pratinjau](../shots/demo/tahap-11/radar-buka-sumber-simulasi-1440-id.webp) |
| Linimasa sebaran | Unggahan per jam per platform + garis sentimen; tahap klaim → sebaran → bukti → cek fakta → klarifikasi → pemulihan | [linimasa](../shots/demo/tahap-11/radar-linimasa-sebaran-1440-id.webp) |
| Cek fakta | Lembaga fiktif berlabel, vonis, "Perlu verifikasi" → "Ditinjau Humas" | [sebelum](../shots/demo/tahap-11/radar-cek-fakta-perlu-verifikasi-1440-id.webp), [sesudah](../shots/demo/tahap-11/radar-cek-fakta-ditinjau-1440-id.webp) |
| Choropleth kecamatan | Geometri region pack, dimuat saat panel dibuka, 3 wilayah | [Bojonegoro](../shots/demo/tahap-11/radar-choropleth-bojonegoro-1440-id.webp), [Bandung](../shots/demo/tahap-11/radar-choropleth-bandung-1440-en.webp), [Padang](../shots/demo/tahap-11/radar-choropleth-padang-1440-en.webp) |
| Kesehatan sumber | Status, latensi (dengan latensi biasa), jumlah hari ini, pembaruan terakhir | [panel](../shots/demo/tahap-11/radar-kesehatan-sumber-1440-id.webp), [ikhtisar](../shots/demo/tahap-11/radar-ikhtisar-sumber-1440-id.webp) |
| Analisis Mendalam | Sumber dipecah per 9 platform (bukan 3 ember rasio), kutipan bertautan, kutipan template dihapus | [per platform](../shots/demo/tahap-11/radar-analisis-per-platform-1440-id.webp) |
| Laporan + ekspor | Laporan cetak memuat sumber hoaks dan cerita teratas dengan alamat fiktif; JSON/XLSX memuat semua sumber dengan URL | [1440](../shots/demo/tahap-11/radar-laporan-sumber-1440-id.webp), [375](../shots/demo/tahap-11/radar-laporan-sumber-375-id.webp) |
| Pantau Merek | Komponen sumber yang sama; Instagram, X, TikTok sebagai jenis kanal | [lembar sumber](../shots/demo/tahap-11/pantau-merek-blok-sumber-1440-id.webp) |
| Lain-lain | `?focus=` menerima id Cerita (`ST-…`); proxy dev `/api/radar` disiapkan untuk T12; skema AI `quotes` {text, url, platform, publisher} serempak di 4 tempat; hook tur bab 6 tetap jalan | (tes) |

Daftar lengkap dan cacat yang terlihat: [`docs/shots/demo/tahap-11/INDEX.md`](../shots/demo/tahap-11/INDEX.md) (18 gambar WebP, total 0,80 MB, terbesar 97 KB).

## 2. Perubahan model data

- `Mention` (world core, `src/demo-kit/world/types.ts`) mendapat field **opsional**: `url`, `platform` (9 jenis: news, web, youtube, tiktok, instagram, threads, x, facebook, forum), `title`, `thumbnail`, `lang`, `engagement`, `publishedAt`, `collectedAt`, `origin: 'sim' | 'live'`, `publisherKind`, `matchedKeyword`, `storyId`, `kecamatanId`. Field itu tidak pernah disimpan di world: modul radar (`src/demos/radar-isu/sources.ts`) menurunkannya secara deterministik dari seed + id mention. `kind` lama tetap, dan cocok dengan `platform`.
- Tipe baru `Story` (klaim, sumber, kemunculan pertama, rincian platform, linimasa per jam, kecamatan, garis sentimen), diturunkan oleh `stories.ts`. Sebuah cerita butuh **minimal 3 unggahan dari minimal 2 platform**, untuk topik maupun narasi isu (lihat §7, keputusan 1).
- `HoaxAlert` mendapat `sourcePosts`, `factChecks`, `evidenceTrail`, `reviewStatus` (`perlu-verifikasi` → `ditinjau-humas`).
- Tipe baru `SourceStatus` (+ `typicalMs` opsional) untuk panel kesehatan sumber. `scannedToday()` dihapus.
- `src/demo-kit/world/timemap.ts`: pemetaan menit dunia ↔ waktu ISO, disiapkan untuk data live T12.
- `WORLD.version` 7 → 8 (`src/demo-kit/world/util.ts`), sehingga world lama di browser direset.
- Baris sumber bersama `SourceRow` (`src/demo-kit/sources/rows.ts`) mendapat `followUp` (unggahan pascaklarifikasi).
- Skema AI: `SourceQuote {text, url, platform, publisher}` di `server/ai-proxy/src/schemas.ts`, `src/demo-kit/ai/live.ts`, `mock.ts`, `prompts/radar-isu.ts`; selftest proxy memeriksa daftar platform sama dengan `PLATFORMS`.

## 3. Aturan kejujuran yang diterapkan (§7.3, keputusan pemilik 1–4)

- **Ikon platform** buatan sendiri (`glyphs.tsx`) plus nama platform sebagai teks, tanpa logo merek. Daftar cerita di ikhtisar kini juga mencetak nama platform di samping glyph.
- **Thumbnail** berupa ilustrasi SVG yang dibangkitkan dari data, tanpa foto.
- **"Buka sumber"** hanya membuka pratinjau di dalam demo, domain fiktif `*.sim.example` / `*.example` (RFC 2606), watermark SIMULASI. Tidak ada `<a href>` ke alamat simulasi, tidak ada request ke sana (dijaga `guardSim` di tes). Tombolnya kini berikon mata, bukan ikon tautan keluar.
- **Media, akun dan lembaga cek fakta fiktif** (Periksa Dulu, Lumbung Cek Fakta, Warta Jernih), berlabel "lembaga fiktif" / simulasi. Nama platform nyata hanya sebagai jenis kanal. Selftest radar memeriksa tidak ada nama media, lembaga atau domain nyata.
- **Handle warga disamarkan** di layar (`@ka***88`). Di alamat tautan, akun warga diganti nama samaran yang dibuat saat pengumpulan (`@warga-1vv2qs`), dan pratinjau menyebutnya. Radar Isu dan Pantau Merek memakai satu helper yang sama (`pseudonymOf`).
- **Label "hoaks"** baru dipakai setelah cocok dengan cek fakta dan ditinjau Humas. Sebelum itu: "Dugaan hoaks" / "Perlu verifikasi". Putaran perbaikan menyelaraskan sisa teks: label topik "Isu bendungan" / "Dam rumour", instruksi "klarifikasi resmi atas klaim …", spanduk dan briefing Meja Pimpinan "dugaan hoaks … (perlu verifikasi)", toast lintas produk "Dugaan hoaks", narasi tur bab 6 ("Radar Isu menandainya sebagai dugaan hoaks … Humas memastikannya"). Cerita topik tanpa klaim mendapat badge netral "Tanpa klaim", bukan "Perlu verifikasi".

## 4. Hasil gerbang

| Gerbang | Hasil |
|---|---|
| `npx tsc -b` | bersih |
| Spek tahap11 di-typecheck dengan config sementara | bersih |
| Selftest world (termasuk radar) | 2945 lulus, 0 gagal |
| Selftest radar sendiri | 553 lulus, 0 gagal (+8 dari integrasi: sapuan aturan cerita tiap menit 10.00–11.00 dan sesudahnya di 4 pack) |
| Selftest ai-proxy + tsc proxy | 74 lulus, 0 gagal; tsc bersih |
| Tes AI kit (matcher, stream, fallback, structured-parity, proxy.integration) | semua OK |
| `node tools/gate-t10.mjs` | PASS (kosong) |
| Grep byte kontrol | kosong |
| `npm run build` (base default, termasuk validasi region) | lulus; hanya peringatan lama chunk MapLibre > 900 kB |
| e2e terarah (tahap11/*, tahap2/radar-isu, tahap2/chains-ui, tahap3/pantau-merek, tahap3/chains, tahap5/tour, chains) | **103 lulus, 0 gagal** (9,9 mnt, 2 worker) |
| e2e penuh (2 worker, tanpa beban lain) | **733 lulus, 16 gagal** (57,8 mnt). Ke-16 kegagalan semuanya batas lunak INP @390 di `tahap7/inp.spec` (208–312 md terhadap ≤ 200), tersebar di naskah-pintar, radar-isu, siaga-wilayah, awas-belanja, cek-berkas, katalog-lokal, rapor-usaha, sinyal-pasar. Tidak ada kegagalan lain. Integrasi: 32 kegagalan INP serupa. |

`docs/build/tahap7-inp.json` dan `tahap7-a11y.json` dikembalikan ke HEAD setelah e2e penuh.

## 5. Angka sebelum dan sesudah

**Batas ukuran** (`tools/budget.mjs` di 4173, gzip -9, first-load setelah networkidle + 3 dtk):

| Halaman | HEAD `f12a451` | Akhir Tahap 11 | Batas |
|---|---|---|---|
| Radar Isu ID / EN | 165,2 / 166,8 KB | **169,3 / 170,8 KB** (Bandung ID 168,3, Padang EN 168,1) | 175 |
| Meja Pimpinan ID / EN | 169,0 / 170,5 KB | 169,2 / 170,7 KB | 180 (target 175) |
| Pantau Merek ID / EN | 161,4 / 162,9 KB* | 161,4 / 163,0 KB; peran pemilik toko 162,9 / 164,5 | 180 (target 175) |
| Demo terbesar | sinyal-pasar pemilik toko EN 173,9 | 174,0 KB | 180 (target 175) |
| JS awal home | 252,71 KB | 252,69 KB | 253,6 |

\* angka integrator; panel baru Pantau Merek dimuat saat lembar sumber dibuka. Tidak perlu pemecahan lazy tambahan (keputusan 6 tidak terpicu).

**Perf home** (`tools/perf.mjs`, 1440×900 @1,25, CPU 1×, 3 pasang berselang-seling HEAD vs T11, diukur integrator; mesin terkunci ±60 fps). Median fps T11 vs HEAD: idle 61,1 vs 61,1; hero→tranquility 59,7 vs 59,5; tranquility→biodiversity 60,8 vs 60,9; konten 60,2 vs 60,2; kembali ke hero 60,4 vs 60,5. p95 16,7–20,4 vs 16,6–20,8 md. Dalam toleransi 5%. Putaran perbaikan tidak menyentuh kode home (JS awal home tetap), jadi tidak diukur ulang.

**e2e**: integrasi 708 lulus / 32 gagal (semua INP @390 soft limit). Putaran perbaikan: terarah 103/0; penuh 733/16 (16 = INP @390 saja; skenario Radar "Kirim klarifikasi" gagal 2 dari 3 run, 216 dan 224 md, sama seperti di HEAD).

**INP** @390 (`tahap7/inp.spec`, 1 worker, HEAD vs T11 dalam kondisi sama, diukur integrator): HEAD 52 lulus / 14 gagal, T11 53 / 13. Membuka cerita di laci sumber kini memakai `startTransition` (lihat §7 keputusan 6).

## 6. Yang belum selesai

- **Pantau Merek: aliran dan daftar ulasan masih menampilkan handle pelanggan utuh** (`@arek57`), sementara lembar sumber baru menyamarkannya (`@pr***30`). Balasan massal (BulkReply) dan tes lama menyapa pelanggan dengan handle. Menunggu keputusan pemilik (pertanyaan 1). Tautan fiktif Pantau Merek sudah memakai nama samaran.
- **Laporan cetak** memuat 4 cerita teratas dan 6 sumber terbaru per cerita (sumber hoaks dicetak semua). Daftar lengkap ada di ekspor XLSX dan JSON, dan laporan menyebutnya. Ini pilihan sengaja agar laporan tetap pendek.
- **Toast** "Dugaan hoaks diteruskan ke Meja Pimpinan" menutupi pojok kanan bawah laci sumber dan tombol "Kembali" pratinjau di 1440 (perilaku toast lama, lihat INDEX). Usul: masuk backlog motion/toast T13.
- **INP @390** tetap di atas 200 md di mesin ini untuk sebagian skenario (sama dengan HEAD). Tes tidak diubah. Ulangi di mesin yang tenang dan tersambung listrik sebelum rilis.
- Waktu CSS: satu transisi `opacity 0.12s` di peta kecamatan dihapus (tidak ada jembatan token motion ke CSS). Sisa utang waktu CSS lama tetap di backlog T13.
- `docs/build/tahap12-plan.md` sudah ada di working tree (dibuat orkestrator, bukan putaran ini) dan tidak termasuk daftar commit Tahap 11.

## 7. Keputusan agen (putaran perbaikan akhir)

Temuan 2 skeptis dan 1 kritik kelengkapan (25 butir) diperiksa satu per satu:

1. **D1 (cerita isu 10.00–10.10 hanya 1–2 unggahan):** benar. Aturan 3 unggahan / 2 platform kini berlaku juga untuk narasi isu; cerita bendungan muncul pukul 10.11 (unggahan ke-3), sebelum peringatan hoaks pukul 10.21. Selftest menyapu setiap menit 10.00–11.00 dan beberapa jam sesudahnya di 4 pack. `?focus=ST-…` pada narasi yang belum cukup unggahan menulis "baru ada N unggahan dari P platform".
2. **D2 + F2 (label "Hoaks bendungan" sebelum ditinjau):** benar; diselaraskan (lihat §3).
3. **D3 (8 vs 13 sumber):** benar. Baris cerita sesudah klarifikasi (bantahan, liputan lanjutan) kini bertanda "Pascaklarifikasi" di tabel; tampilan cerita dan laporan menjelaskan pembagiannya (8 penyebar + 5 pascaklarifikasi); ekspor JSON membawa `afterClarification`.
4. **D4 + UI-4 (handle di tautan, alamat beda akun):** benar. Helper kit `pseudonymOf`; `displayUrl` tidak menyamarkan ulang nama samaran, sehingga pratinjau, laporan dan ekspor mencetak alamat yang sama; pratinjau menjelaskan nama samaran. Pantau Merek ikut.
5. **D5, D6, D7, UI-5, UI-8, UI-9, F7, F9:** benar, diperbaiki (ikon mata; nama platform di daftar cerita; komentar label; keterangan tabel Pantau Merek "Sebutan toko di media sosial"; "1 district named"; pemisah ribuan di judul dan donat; handle tidak patah di tengah kata; titik sebelum titik dua; latensi biasa + aturan "Lambat"; kolom "Score" EN; transisi CSS dihapus). D6 untuk Deep.tsx tidak berlaku: baris media sudah mencetak nama platform sebagai teks.
6. **UI-1 (Laporan terpotong di 375):** benar. Grid laporan diberi `minmax(0, 1fr)`, kotak gulir tabel dibatasi lebar kertas, dan tabel sumber di ponsel diberi lebar minimum sehingga bergulir di kotaknya sendiri. Tes baru memeriksa tepi kanan setiap bagian ≤ lebar layar.
7. **UI-2 (choropleth satu kecamatan hampir tak terlihat):** benar; memakai `classColor` dari `map/palette.ts` (satu kelas = warna terkuat).
8. **UI-3 (fokus hilang di laci sumber):** benar. Fokus pindah ke judul cerita saat dibuka, dan "Kembali" mengembalikan fokus ke tombol cerita yang tadi dibuka. Tes baru.
9. **UI-7 (INP membuka cerita):** perpindahan tampilan di laci memakai `startTransition`. Tidak diukur ulang dengan throttle 4×.
10. **F1:** benar; badge netral "Tanpa klaim".
11. **F5:** benar; kartu analisis AI kini menampilkan maksimal 2 kutipan bertautan dengan penerbit, platform dan "Buka sumber" (pratinjau SIMULASI). Kutipan yang tidak cocok dengan unggahan pantauan tidak diberi tombol.
12. **F8:** benar; judul cerita topik diberi keterangan "Cerita topik … · judul dengan jangkauan terbesar".
13. **F10:** tes ditambah: cerita pertama Bandung dan Padang (EN) dengan kelima panel, 768 px EN, fokus keyboard, laporan 375.
14. **F3 / UI-6:** tidak diubah, menunggu pemilik (§6, pertanyaan 1). **F6:** dibiarkan sebagai pilihan sengaja (§6). **F4:** laporan ini dan screenshot.

## 8. Pertanyaan untuk pemilik

1. **Pantau Merek, handle pelanggan:** samarkan juga di aliran dan daftar ulasan (§7.3), dengan balasan massal tetap menyapa handle asli di draf? Atau pelanggan sebuah toko dikecualikan karena pemilik toko memang membalas ke akun itu? Default bila tidak dijawab: dibiarkan seperti sekarang dan dicatat.
2. **Untuk Tahap 12 (Radar Isu Live)**, keputusan rencana induk §D #18–27 dan tabel sumber §E:
   - Lokasi collector `server/ai-proxy/src/collect/` dengan `node:sqlite`, khusus Node/Docker (default: ya).
   - Google News RSS walau non-komersial (default: mati; GDELT + RSS penerbit, link-out saja).
   - Key Google Cloud gratis untuk YouTube Data API v3 dan Fact Check Tools (default: diminta; tanpa key adapter "belum live").
   - Pencarian web berbayar Brave atau SerpApi (default: Brave, batas $10/bulan).
   - Ajukan sekarang review aplikasi Meta (Threads, Instagram Business) dan Reddit Data API (default: ya; butuh hari sampai minggu).
   - X pay-per-use (default: tidak dulu); Apify untuk TikTok (default: tidak, butuh persetujuan tertulis atas risiko ToS).
   - Batas biaya harian (default: $2/hari total; 500 ribu token/hari untuk pengayaan).
   - Hosting collector dan token presenter (default: lokal/Docker, token hanya untuk pemilik); `ANTHROPIC_API_KEY` untuk uji pengayaan (default: mode mock).

**Status (Sab 21 Nov ±06.30):** pemilik meminta tahap 11–16 dikerjakan terus tanpa menunggu jawaban. Karena itu:
- pertanyaan 1 memakai default, yaitu dibiarkan seperti sekarang; ditinjau ulang di Tahap 13 bersama pembersihan Pantau Merek;
- pertanyaan 2 memakai default §D yang tercatat di `docs/build/tahap12-plan.md`.

## 9. Rencana Tahap 12 (ringkas)

Radar Isu Live (§7), ±16 jam (15–17). Rincian di `docs/build/tahap12-plan.md`.
- Riset ulang harga dan ketentuan sumber, tabel keputusan final, kontrak adapter (`search()` / `status()`, `NormalizedPost`) yang mengisi tipe Tahap 11 dengan `origin: 'live'`.
- Collector Node: `node:sqlite`, dedupe URL + simhash, retensi 30 hari, batas biaya per sumber, rute dan SSE `/api/radar/*`, token presenter, `radar:false` di serverless.
- 12 adapter (GDELT, RSS penerbit, turnbackhoax RSS hidup tanpa key; YouTube, Fact Check, Brave hidup bila ada key; Meta/Reddit/X/TikTok/Apify dengan status jujur "belum live" / mati).
- Pengayaan AI per Cerita (klaim, sentimen, skor kemungkinan hoaks dengan alasan, pencocokan cek fakta); AI tidak pernah memvonis "hoaks".
- Klien: badge "Data live · diperbarui …", fallback ke Simulasi dengan pemberitahuan, panel kesehatan sumber dari `/sources/health`, bagian Keamanan & Data (UU PDP). Halaman publik GitHub Pages tetap Simulasi.
- Gerbang: selftest collector dan adapter (fixture, tanpa API sungguhan di CI), e2e dengan proxy mock, e2e penuh, batas ukuran.

## 10. Progres

| Tahap | Status | Jam (rencana tengah) | Jam nyata |
|---|---|---|---|
| 9 Audit | dilewati pemilik | (8) | 0 |
| 10 Hapus Karya, IA, nama lama | selesai 100% | 6 | ±5,2 |
| **11 Radar Isu data dan detail** | **selesai 100%** | 12 | ±7,3 (22.45–00.15 dan 00.35–06.20) |
| 12 Radar Isu Live | belum | 16 | — |
| 13 Semua demo realistis, Mode Cerita, motion | belum | 26 | — |
| 14 Region pack DIY | belum | 16 | — |
| 15 Suara | belum | 20 | — |
| 16 QA akhir dan deploy | belum | 8 | — |

Program T10–T16: ±104 jam agen (tengah). Selesai T10 + T11 = 18 dari 104 jam rencana, jadi **±17%**. Sisa ±86 jam (rentang ±78–110).

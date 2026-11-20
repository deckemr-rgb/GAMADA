# Tahap 11: Radar Isu, model data diperluas dan tampilan detail

Acuan:
- Spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md`: §6, §11, §12 baris 11.
- Rencana induk `docs/build/tahap9-16-rencana.md`: bagian B (T11) dan H (T11).

Basis: HEAD `a436232` (Tahap 10, lokal, belum di-push). Disetujui pemilik Jum 20 Nov 2026 ±22.40 ("mulai tahap 11").

## Tujuan (kriteria selesai §12)
Setiap Cerita dan peringatan hoaks di Radar Isu punya:
- daftar sumber bertautan;
- rincian per platform;
- linimasa sebaran;
- panel cek fakta.

First-load radar-isu tetap ≤ 175 KB gzip. Semua data tetap simulasi: akun dan media fiktif, dan tautan membuka halaman pratinjau di dalam demo dengan watermark SIMULASI. UI disiapkan agar Tahap 12 tinggal mengisi data live.

## Yang akan diubah
| Bagian | Isi | File utama |
|---|---|---|
| 1. Model data | <ul><li>`Mention` mendapat field opsional: `url`, `platform` (9 jenis), `title`, `thumbnail`, `lang`, `engagement`, `publishedAt`, `collectedAt`, `origin: sim/live`, `matchedKeyword`, `storyId`, `kecamatanId`. Field lama `kind` diturunkan dari `platform`.</li><li>Tipe baru `Story` (klaim, sumber, kemunculan pertama, rincian platform, linimasa, kecamatan).</li><li>`HoaxAlert` mendapat `sourcePosts`, `factChecks`, `evidenceTrail` dan `reviewStatus`.</li><li>Tipe baru `SourceStatus` untuk panel kesehatan sumber.</li><li>`WORLD.version` naik 7 → 8 agar world lama tersimpan di browser direset.</li></ul> | `src/demo-kit/world/types.ts`, `util.ts`, CONTRACTS.md |
| 2. Generator simulasi | <ul><li>Modul khusus radar (bukan inti world, supaya 17 demo lain tidak membengkak) menurunkan Story, URL fiktif, engagement, waktu nyata dan kecamatan dari mention yang sudah ada.</li><li>Pemetaan waktu: simulasi memakai menit dunia; lapisan pemetaan disiapkan untuk waktu nyata Live.</li><li>Angka palsu "dipindai N unggahan" (`scannedToday()`) diganti data panel kesehatan sumber.</li></ul> | `src/demos/radar-isu/` (modul baru `stories.ts`, `sources.ts`), `model.ts` |
| 3. Panel UI baru | <ul><li>Tabel "Siapa yang memberitakan": ikon platform, penerbit/akun, cuplikan, waktu, engagement, jangkauan, tombol Buka sumber, badge Unggahan pertama, filter platform, urutan terbaru/terbesar.</li><li>Kartu pratinjau unggahan, termasuk durasi video TikTok/YouTube.</li><li>Rincian per platform (volume dan sentimen).</li><li>Linimasa sebaran: klaim → sebaran per jam → bukti → cek fakta → klarifikasi → pemulihan sentimen.</li><li>Panel cek fakta.</li><li>Choropleth volume isu per kecamatan.</li><li>Panel kesehatan sumber.</li><li>Halaman pratinjau sumber fiktif dengan watermark SIMULASI.</li></ul>Semua panel dimuat saat diklik (lazy). | `Live.tsx`, `HoaxCard.tsx`, `Stream.tsx`, komponen baru di `src/demos/radar-isu/sources/` |
| 4. Analisis dan Laporan | <ul><li>Tab Analisis Mendalam: kutipan bertautan; sumber dipecah per platform (bukan 3 ember rasio); kutipan "template" karangan dihapus.</li><li>Laporan dan ekspor PDF/XLSX/JSON memuat daftar sumber dan URL.</li></ul> | `Deep.tsx`, `deep-model.ts`, `Report.tsx`, `export.ts` |
| 5. Skema AI | `quotes` menjadi `{text, url, platform, publisher}`, diubah serempak di 4 tempat. `radarCtx()` membawa url dan platform. | `server/ai-proxy/src/schemas.ts`, `src/demo-kit/ai/live.ts`, `mock.ts`, `prompts/radar-isu.ts`, `radar-isu/ctx.ts`, selftest parity |
| 6. Pantau Merek | Memakai komponen sumber dan platform yang sama. Label generik seperti "Medsos foto" diganti platform nyata sebagai jenis kanal. | `src/demos/pantau-merek/*` |
| 7. Lain-lain | <ul><li>`?focus=` menerima id Story.</li><li>Proxy `/api/radar` disiapkan untuk T12.</li><li>Teks ID dan EN lengkap.</li><li>Hook tur bab 6 tetap jalan.</li></ul> | `vite.config.ts`, `strings.ts`, `copy.ts`, `tour/*` |
| 8. Tes | Tes e2e baru `tests/e2e/tahap11/` (tabel sumber, filter, linimasa, cek fakta, ekspor berisi URL, pratinjau ber-watermark, ID/EN). `radar-isu.spec` dan `pantau-merek.spec` diperbarui tanpa dilemahkan. Self-test world diperluas. | `tests/e2e/tahap11/`, `src/demo-kit/world/__tests__/` |

## Keputusan (default yang saya pakai bila pemilik tidak menjawab)
| # | Hal | Default |
|---|---|---|
| 1 | Ikon platform | Glyph buatan sendiri yang sederhana plus nama platform (TikTok, YouTube, X, dst.), tanpa logo resmi merek, untuk menghindari masalah merek dagang |
| 2 | Thumbnail unggahan | Ilustrasi SVG/CSS yang dibangkitkan dari data. Foto realistis menunggu keputusan sumber foto di T13 |
| 3 | "Buka sumber" | Membuka halaman pratinjau di dalam demo (domain fiktif, watermark SIMULASI); tidak pernah ke situs nyata |
| 4 | Nama media dan akun | Semua fiktif. Nama platform nyata hanya sebagai jenis kanal. Lembaga cek fakta ditulis sebagai lembaga fiktif berlabel simulasi |
| 5 | Choropleth | Memakai peta kecamatan region pack yang sudah ada, dimuat saat panel dibuka; berlaku untuk Bojonegoro, Bandung dan Padang |
| 6 | Batas ukuran | Bila first-load melewati 175 KB, panel dipindah ke chunk lazy tambahan; fitur tidak dikurangi |

## Pembagian kerja (1 workflow, 9 agen, ukuran medium)
1. **Kontrak** (1 agen): tipe di `types.ts`, kerangka generator, CONTRACTS.md. Ini dikerjakan dulu supaya lajur berikutnya memakai tipe yang sama.
2. **Implementasi**, 3 lajur paralel dengan file terpisah:
   - **A:** generator simulasi, skema AI serempak, kesehatan sumber.
   - **B:** panel UI Live/HoaxCard, pratinjau, linimasa, cek fakta, choropleth.
   - **C:** Analisis, Laporan dan ekspor, Pantau Merek, tes e2e tahap11.
3. **Integrasi dan gerbang** (1 agen):
   - typecheck, build dan validate;
   - batas ukuran (dua iterasi bila perlu memecah lazy);
   - e2e radar dan pantau merek, lalu e2e penuh sekali secara berurutan;
   - perf ×3, grep byte kontrol, `gate-t10` tetap kosong.
4. **Verifikasi:** 2 skeptis (data/kejujuran simulasi; UI/a11y/ukuran) dan 1 kritik kelengkapan.
5. **Perbaikan akhir:** screenshot `docs/shots/demo/tahap-11/` dan laporan `docs/build/tahap11-laporan.md`.

Lalu saya verifikasi sendiri, commit kecil berbahasa Indonesia, dan tidak push.

## Gerbang tahap
- Kriteria §12 terpenuhi untuk setiap Cerita dan hoaks.
- typecheck, build, e2e relevan dan penuh, 0 error console.
- Batas ukuran:
  - radar-isu first-load ≤ 175 KB (sekarang 165,2/166,8);
  - demo lain ≤ 180 (target 175), terutama Meja Pimpinan 170,5;
  - home JS ≤ 253,6 KB.
- Perf home median 3 run dengan toleransi 5%.
- INP ≤ 200 ms. Catatan: tes INP sedang tidak stabil di mesin ini (dibatasi 60 fps saat T10), jadi dibandingkan dengan HEAD di kondisi yang sama.
- Tidak ada konten yang meniru media atau akun nyata.

## Risiko
- **Batas ukuran:** sisa ±8 KB. Tab Live dimuat statis, jadi panel baru wajib dimuat saat interaksi.
- **Ukuran demo lain:** perubahan inti world dipakai semua demo, jadi field baru opsional dan generatornya hanya di modul radar.
- **Kompatibilitas:** tur bab 6, `inp.spec` dan rantai Radar → Meja Pimpinan harus tetap jalan.

## Waktu
11–13 jam (tengah 12 jam). Bila disetujui malam ini ±22.45, perkiraan selesai **Sabtu 21 Nov ±11.00**, termasuk verifikasi, commit dan laporan. Di akhir tahap saya berhenti dan menunggu "lanjut tahap 12", lalu melaporkan rencana Tahap 12.

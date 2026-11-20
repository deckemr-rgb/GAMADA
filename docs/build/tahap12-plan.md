# Tahap 12: Radar Isu Live, pengumpul opini publik real-time

Acuan:
- Spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md`: §7, §11, §12 baris 12.
- Rencana induk `docs/build/tahap9-16-rencana.md`: bagian B (T12), D #18–27, E (tabel sumber) dan H (T12).

Basis: hasil Tahap 11 (commit lokal).

Pada Sabtu 21 Nov 2026 ±04.50 pemilik meminta tahap 11–16 dikerjakan terus tanpa menunggu persetujuan per tahap. Karena itu keputusan di bawah memakai default rencana induk §D, dan semuanya dicatat di laporan tahap.

## Tujuan (kriteria selesai §7.4)
- Sumber tanpa key (GDELT dan RSS penerbit) menampilkan data nyata.
- Setiap platform yang diminta (web/Google, berita, YouTube, Instagram, TikTok, Threads) punya adapter. Adapter hidup bila key atau izin tersedia. Bila belum, tercatat di tabel keputusan beserta alasan dan alternatifnya.
- Fallback teruji:
  - satu sumber gagal → status jujur dan UI tetap jalan;
  - semua sumber gagal → kembali ke Simulasi dengan pemberitahuan.

## Keputusan (default §D, tanpa jawaban pemilik)
| # | Hal | Keputusan |
|---|---|---|
| 18 | Lokasi collector | `server/ai-proxy/src/collect/`, dipasang hanya oleh adapter Node/Docker. Penyimpanan memakai `node:sqlite` bawaan Node 22, tanpa npm install. Deploy serverless menjawab `radar:false` dan klien tetap di Simulasi. |
| 19 | Google News RSS | Mati (ketentuan non-komersial). Diganti GDELT dan RSS penerbit, dengan link-out saja. |
| 20 | YouTube Data API v3 dan Fact Check Tools | Adapter dibuat dan hidup bila `YOUTUBE_API_KEY` / `FACTCHECK_API_KEY` ada. Tanpa key berstatus "belum live". |
| 21 | Pencarian web | Adapter Brave dengan batas $10/bulan, hidup bila ada key. SerpApi dicatat sebagai alternatif. |
| 22 | Threads, Instagram, Reddit, Facebook | Adapter dibuat, berstatus "belum live" sampai app review atau izin tersedia. |
| 23 | X | Adapter dibuat, mati bawaan (berbayar, belum disetujui). |
| 24 | TikTok dan Apify | TikTok tidak punya jalur resmi untuk komersial dan dicatat begitu. Adapter Apify mati bawaan dan butuh persetujuan tertulis pemilik. |
| 25 | Batas biaya | $2/hari total untuk sumber berbayar; 500 ribu token/hari untuk pengayaan, terpisah dari `AI_DAILY_TOKEN_BUDGET`. |
| 26 | Hosting dan akses | Tetap lokal/Docker. Pencarian Live hanya di mode presenter dengan token pemilik (`RADAR_PRESENTER_TOKEN`). Pengunjung umum hanya melihat hasil cache yang lolos §7.3, atau Simulasi. |
| 27 | Pengayaan AI | Mode mock bila `ANTHROPIC_API_KEY` tidak tersedia; jalur nyata siap dan teruji dengan fixture. |

## Yang akan dibuat
| Bagian | Isi |
|---|---|
| 1. Riset dan kontrak | <ul><li>Cek ulang harga, ketentuan dan akses semua sumber (web, dengan tanggal); tabel keputusan final ke `docs/build/tahap12-sumber.md`.</li><li>Kontrak ke `tahap12-contract.md`: antarmuka adapter `search()`/`status()`, `NormalizedPost`, skema SQLite, endpoint, event SSE.</li></ul> |
| 2. Inti collector | <ul><li>Penyimpanan `node:sqlite`, dedupe kanonisasi URL dan simhash, retensi 30 hari.</li><li>Penjadwal polling: berita ≤ 5 menit, sosmed ≤ 15 menit.</li><li>Batas biaya per sumber dan total, rate limit.</li><li>Rute `POST /api/radar/search`, `GET /api/radar/stream` (SSE), `/stories/:id`, `/sources/health`.</li><li>Token presenter, mode `--mock`, volume SQLite di docker-compose, flag `radar:false` di serverless.</li></ul> |
| 3. Adapter (12) | <ul><li>GDELT DOC 2.0, RSS penerbit (berita nasional dan lokal per region), turnbackhoax RSS.</li><li>Fact Check Tools, YouTube, Brave, Reddit, Threads, Instagram, X, Facebook, TikTok (status tidak tersedia), Apify (mati).</li><li>Fixture rekaman dan tes kontrak per adapter; CI tidak memanggil API sungguhan.</li><li>Uji jaringan nyata untuk sumber tanpa key.</li></ul> |
| 4. Pengayaan AI | <ul><li>Ekstraksi klaim, pengelompokan Cerita, sentimen dan sikap, skor kemungkinan hoaks dengan alasan.</li><li>Pencocokan cek fakta, deteksi bahasa (ID, Jawa, Sunda, Minang, EN).</li><li>Query builder per region dari region pack.</li><li>AI tidak pernah memvonis "hoaks"; label hoaks hanya setelah cocok dengan cek fakta dan ditinjau manusia.</li></ul> |
| 5. Klien | <ul><li>Store Live di Radar Isu memakai tipe Tahap 11 (`origin:'live'`) dan panel sumber yang sama.</li><li>Badge "Data live · diperbarui N menit lalu" / "Data simulasi" di setiap layar.</li><li>Mode presenter, fallback ke Simulasi dengan pemberitahuan, panel kesehatan sumber dari `/sources/health`.</li><li>Bagian Keamanan & Data (UU PDP: dasar pemrosesan, retensi, penghapusan, penyamaran handle warga) di halaman produk.</li><li>Proxy dev `/api/radar`. Halaman publik (GitHub Pages) tetap Simulasi.</li></ul> |
| 6. Tes | <ul><li>Tes kontrak adapter, selftest collector (dedupe, retensi, batas biaya, penyamaran), `ai:test`.</li><li>e2e Radar Isu dengan proxy mock: badge, fallback satu sumber dan semua sumber, presenter.</li><li>e2e penuh.</li></ul> |

## Pembagian kerja (1 workflow, 9 agen)
1. **Riset dan kontrak** (1 agen).
2. **Implementasi**, 4 lajur paralel dengan file terpisah:
   - A: inti collector dan rute/SSE;
   - B: adapter dan fixture;
   - C: pengayaan AI dan query builder;
   - D: klien dan e2e.
3. **Integrasi dan gerbang** (1 agen).
4. **Verifikasi:** 1 skeptis (etika/hukum §7.3, keamanan key, kejujuran status) dan 1 kritik kelengkapan.
5. **Perbaikan akhir:** screenshot `docs/shots/demo/tahap-12/` dan laporan `docs/build/tahap12-laporan.md`.

## Gerbang
- typecheck web dan proxy, build, `ai:test`/selftest proxy, selftest collector, tes kontrak adapter.
- e2e relevan lalu penuh secara berurutan, 0 error console.
- Batas ukuran: Radar Isu ≤ 175 KB (klien Live wajib lazy), home JS ≤ 253,6 KB.
- Perf home dengan toleransi 5%; byte kontrol dan `gate-t10` kosong.
- Tidak ada key di klien atau repo.

## Waktu
±16 jam (15–17). Mulai segera setelah Tahap 11 di-commit (Sab 21 Nov ±07.30), perkiraan selesai **Sab 21 Nov ±23.30**. Setelah itu langsung lanjut Tahap 13.

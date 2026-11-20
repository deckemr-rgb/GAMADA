# Laporan Tahap 10: Hapus Karya, rapikan IA, bersihkan nama lama

Rencana: `docs/build/tahap10-plan.md` (disetujui pemilik Jum 20 Nov ±16.55). Spesifikasi: `docs/PROMPT-VSCODE-TAHAP9-16.md` §2, §5, §11, §12 baris 10. Basis: HEAD `3112a29`. Semua perubahan masih lokal, belum di-commit, di-push, atau di-deploy. Commit dilakukan orkestrator per bagian (daftar di akhir).

## 1. Yang selesai

| Bagian | Hasil | Bukti |
|---|---|---|
| Karya dihapus | Halaman `/karya`, `/karya/:slug`, `/proses`, dan `/panel/phonefarm`, data `work.ts`, folder `_placeholder`, serta 15 file `docs/products/*.md` dihapus. URL lama diarahkan (tabel §3). | [ekosistem](../shots/demo/tahap-10/ekosistem-1440-id.webp), [lab](../shots/demo/tahap-10/lab-1440-id.webp) |
| Navigasi | Dropdown "Karya" dan menu PhoneFarm / Sistem Automasi dihapus. Navbar berisi Layanan & Produk, Ekosistem (4 ekosistem + tur), dan FAQ. | [menu ponsel](../shots/demo/tahap-10/navbar-menu-375-id.webp) |
| Footer | Kolom Portofolio dihapus sehingga footer tinggal 4 kolom. Di 768–960 px brand berada di baris sendiri dan tiga kolom tautan berjajar, jadi Kontak tidak lagi sendirian. | [1440](../shots/demo/tahap-10/footer-1440-id.webp), [768](../shots/demo/tahap-10/footer-768-id.webp) |
| Home | Section Portfolio menjadi "Demo unggulan" dengan 3 ekosistem (anchor `#demo-unggulan`). Angka Why, testimoni, dan label layanan dibingkai ulang. **Putaran perbaikan:** lencana hero, isi hero, adegan Biodiversitas, dan lead "Sekilas tentang GAMADA" ditulis ulang ke posisi ekosistem. Tiga ilustrasi Tentang kini menampilkan Modul Kasir Toko Autopilot, status 20 kecamatan Siaga Wilayah, dan aduan Sapa Warga, menggantikan panel 20 perangkat dan antrean otomasi. | [hero ID](../shots/demo/tahap-10/home-hero-1440-id.webp), [hero EN](../shots/demo/tahap-10/home-hero-1440-en.webp), [hero 375](../shots/demo/tahap-10/home-hero-375-id.webp), [Tentang ID](../shots/demo/tahap-10/home-tentang-1440-id.webp), [Tentang EN](../shots/demo/tahap-10/home-tentang-1440-en.webp), [Tentang 375](../shots/demo/tahap-10/home-tentang-375-id.webp), [Demo unggulan](../shots/demo/tahap-10/home-demo-unggulan-1440-id.webp) |
| Copy produk | Anchor "Modul Kasir" (`#kasir`) dan "Analisis Mendalam" (`#analisis`). Klaim palsu Pantau Merek ("memakai mesin Analisis Radar Isu") diganti, dan versi EN diperjelas ("Listens the way Radar Isu does…"). | [kasir](../shots/demo/tahap-10/produk-toko-autopilot-kasir-1440-id.webp), [analisis](../shots/demo/tahap-10/produk-radar-isu-analisis-1440-id.webp), [Pantau Merek](../shots/demo/tahap-10/produk-pantau-merek-relasi-1440-id.webp) |
| Bahasa tahap internal | Semua "dulu/formerly", "sedang dibangun", dan "hadir di tahap N" dihapus. **Putaran perbaikan** menghapus sisanya: balasan chat Awas Belanja ("menyusul di tahap berikutnya", padahal kedua demo sudah hidup), laci Inti ("demo tahap berikutnya"), toast lintas produk "(demo tahap N)" beserta `DEMO_STAGE`/`SITE_DEMO_STAGE`, dan poster tur "Demo penuh menyusul" (kini "Mode ringkas, demo interaktif tidak dimuat"). | gerbang §4 |
| /faq | Diisi dari `faq.ts`. `/proses` keluar dari navigasi dan sitemap, lalu diarahkan ke `/faq`. | [1440](../shots/demo/tahap-10/faq-1440-id.webp), [375](../shots/demo/tahap-10/faq-375-id.webp) |
| `<title>` dan meta | "GAMADA — Ekosistem produk AI untuk pemerintah daerah dan bisnis", description, dan JSON-LD ditulis ulang. | `index.html` |
| Dunia simulasi | Media fiktif "Lensa Kalangan" menjadi "Sorot Kalangan". `WORLD.version` naik 6 → 7, jadi world tersimpan di IndexedDB dibuat ulang dan nama lama tidak muncul lagi. Pengecualian gerbang untuk nama itu dihapus. | `world/texts.ts`, `world/util.ts` |
| Tes | `routes.spec`, `tahap2/radar-isu.spec`, `tahap6/{links,site,ekosistem,produk,lab,copy.check}`, `polish.spec`, dan `tahap5/tour.spec` diperbarui ke perilaku baru tanpa dilemahkan. Folder baru `tests/e2e/tahap10/` berisi tes setiap redirect, /faq, crawl DOM nama lama (semua halaman situs, 17 halaman produk, **18 demo**, tab Analisis, /tur, dan menu ponsel **ID+EN**), serta cek baru bahwa hero dan Tentang menyebut produk ekosistem. Pin literal alasan poster tur dikembalikan (temuan S1-1). | §5 |
| Gerbang | `tools/gate-t10.mjs` adalah versi tidak peka huruf besar-kecil dari dua perintah §5.2. Sejak putaran perbaikan, gerbang ini juga **menggagalkan** bahasa tahap internal ("menyusul di tahap", "(demo tahap", "later stage", "(stage N demo)", "demo penuh menyusul", "full demo coming"). | §4 |

Daftar lengkap screenshot ada di [`docs/shots/demo/tahap-10/INDEX.md`](../shots/demo/tahap-10/INDEX.md): 17 gambar WebP, total ±0,76 MB.

## 2. File yang dihapus

- `src/routes/Karya.tsx`, `src/routes/KaryaDetail.tsx`, `src/routes/PhoneFarmPanel.tsx`, `src/routes/Proses.tsx`
- `src/content/work.ts`
- `src/demos/_placeholder/index.tsx`, `placeholder.css`, `strings.ts` (dimajukan dari T13, keputusan 8)
- `docs/products/`: `_LINTAS-PRODUK.md`, `fokusin.md`, `gokantin.md`, `gymkuy.md`, `jajanin.md`, `kasirku.md`, `kopi-senja.md`, `lensa.md`, `phonefarm.md`, `racunin.md`, `scrappulse.md`, `sistem-automasi.md`, `smartcast.md`, `tiketin.md`, `tools-hub.md` (tetap ada di riwayat git, keputusan 4)
- Kode yang dihapus tanpa menghapus file: `DEMO_STAGE` (`src/demos/registry.ts`), `SITE_DEMO_STAGE` (`src/routes/eco/ready.ts`), `SITE.backends` dan kunci `SITE.stats` yang tidak dibaca (`src/content/site.ts`), kunci i18n `nav.process` / `pages.proses`, prop `interim` DemoShell, dan sakelar `?controls=all` di `routes/Demo.tsx`.

## 3. Redirect

Semua redirect berjalan di browser (`history.replace` di loader rute, `src/router.tsx` `moved()`). Query permintaan tetap dibawa, hash tujuan dipasang, `?lang=en` bertahan, dan tombol Back melewati alamat lama. Setiap baris punya tes di `tests/e2e/tahap10/redirects.spec.ts`.

| Dari | Ke |
|---|---|
| `/karya`, `/karya#…`, `/karya/<apa saja>` | `/ekosistem` |
| `/karya/kasirku` | `/produk/toko-autopilot#kasir` |
| `/karya/scrappulse`, `/tools/scrappulse` | `/demo/radar-isu?tab=analisis` |
| `/proses` | `/faq` |
| `/panel/phonefarm` | `/ekosistem` |
| `/produk/inti` | `/ekosistem/inti` |
| `/tools` | `/lab` |

Base path GitHub Pages: integrator membangun `GAMADA_BASE=/GAMADA/` ke folder sementara dan menyajikannya dengan fallback 404.html. Hasilnya 10/10 redirect mendarat di bawah `/GAMADA/` (termasuk hash `#kasir` dan `?lang=en` di `/proses`), tanpa judul 404, dengan 0 error konsol, dan 30 tautan nav/footer tetap di dalam base. Putaran perbaikan tidak mengubah rute maupun tautan, jadi uji itu tidak diulang. Uji base path belum menjadi tes otomatis (lihat §6).

## 4. Hasil gerbang

`node tools/gate-t10.mjs`, keluaran akhir:

```
gate-t10 · 1/2 content (case-insensitive) over src public server/ai-proxy/prompts index.html tests
  → 0 hit(s)
gate-t10 · 2/2 file and folder names over src public
  → 0 hit(s)
documented exceptions:
  - src/router.tsx: redirect path tokens matching \b(?:karya|tools|panel)\/[a-z0-9._-]+
  - src/routeLoaders.ts: redirect path tokens matching \b(?:karya|tools|panel)\/[a-z0-9._-]+
  - tests/e2e/tahap10/redirects.spec.ts: redirect path tokens matching \b(?:karya|tools|panel)\/[a-z0-9._-]+
  - src/demo-kit/ui/calendar.css (max 1): .dk-cal-ev.is-done: a finished agenda item
  - src/demos/sapa-warga/sapa-warga.css (max 1): .dk-sw-slot.is-full b: a fully booked service slot
gate-t10: PASS (empty)
```

- Peringatan advisory: 0. "Demo penuh menyusul" / "Full demo coming" kini termasuk istilah yang menggagalkan gerbang, dan teksnya sudah diganti.
- Pengecualian tercatat: (1) token path redirect di `router.tsx`, `routeLoaders.ts`, dan tes redirect; (2) `line-through` yang sah, yaitu agenda selesai (`calendar.css`) dan slot layanan penuh (`sapa-warga.css`), masing-masing maksimal 1. Tidak ada coretan harga di sumber. Pengecualian "Lensa Kalangan" dihapus.
- `/karya` dan `/proses` polos juga muncul di `tahap6/{links,site}.spec.ts` (tabel redirect dan cek tidak ada tautan). Ini tidak termasuk nama lama dalam daftar gerbang, jadi tidak perlu pengecualian. Komentar tes yang dulu menyebut redirects.spec sebagai "satu-satunya" sudah diperbaiki (S1-3).
- Grep byte kontrol `grep -rlP '[\x00-\x08\x0B\x0C\x0E-\x1F]' src server/ai-proxy/src server/ai-proxy/prompts tests tools`: kosong.
- `npm run typecheck`: 0 error. `npm run build`: lulus, dengan peringatan lama chunk MapLibre > 900 kB.

## 5. Angka sebelum dan sesudah

Batas ukuran diukur dengan `tools/budget.mjs` (gzip -9, di luar home, JS + JSON, build base default di preview 4173).

| Ukuran | T8 (HEAD `3112a29`) | T10 akhir | Batas |
|---|---|---|---|
| JS awal home | 253,09 KB | **252,71 KB** | ≤ 253,6 |
| Demo terbesar | 174,1 KB (sinyal-pasar ?role=pemilik-toko EN) | **173,9 KB** (sama) | ≤ 180, target ≤ 175 |
| Meja Pimpinan ID / EN | 169,2 / 170,7 | 169,0 / 170,5 | ≤ 180 |
| Radar Isu ID / EN | 165,4 / 167,0 | 165,2 / 166,8 | ≤ 180 |
| Sapa Warga Bandung ID | 171,2 | 171,0 | ≤ 180 |
| /faq (pengganti /karya) | /karya 16,5 | 1,1 | — |
| /ekosistem / /lab | 30,9 / 25,2 | 29,6 / 23,4 | — |
| /produk/* | — | 29,4–30,7 | — |
| /tur / /tur/7 (ID) | 84,5 / 87,4 | 84,4 / 87,3 | — |

Semua 18 demo dalam ID, EN, Bandung, Padang, dan landing peran berada ≤ 173,9 KB.

**Perf home** (`tools/perf.mjs`, 1440×900 @1,25, CPU 1×). Integrator menjalankan 9 pasang berselang-seling HEAD vs T10 karena mesin sempat tertahan di ±85 fps. Hasilnya, median fps T10 vs HEAD: idle 143,4 vs 143,4; hero→tranquility 127,7 vs 125,8; tranquility→biodiversity 126,8 vs 123,3; konten 127,2 vs 125,5; kembali ke hero 131,8 vs 130,5. p95 sama atau lebih baik, frame panjang sama, jadi masih dalam toleransi 5%. 

Putaran perbaikan menjalankan ulang `tools/perf.mjs` 3× pada build akhir. Kali ini mesin terkunci di ±60 fps: idle hero 61,0 / 61,1 / 61,0 fps, padahal T8 mencatat 143,6, jadi batasnya ada di vsync/mode daya, bukan di kode. Semua skenario mentok di batas itu (59,4–61,1 fps, p95 17,0–18,2 ms). Frame > 50 ms per skenario 0 / 2–3 / 0 / 3–4 / 3–5, setara T8 (0 / 5 / 0 / 5 / 4). Mock Tentang yang baru punya lebih sedikit elemen daripada grid perangkat lama (20 ubin + 3 titik, sebelumnya 20 slot × 2 elemen). Angka fps absolut putaran ini tidak bisa dibandingkan dengan T8, dan acuan yang sah tetap pasangan 9× milik integrator di atas. Tidak ada error konsol.

**E2E**

| Run | Hasil |
|---|---|
| T8 (acuan) | 666 lulus, 1 dilewati |
| T10 integrator, penuh | 704 lulus, 8 gagal (semuanya batas lunak INP @390 di `tahap7/inp.spec`) |
| T10 putaran perbaikan, tertarget | `tahap10/*` (crawl kini mencakup 18 demo dan menu ID+EN), `routes`, `polish`, serta `tahap6/{site,ekosistem,links}`: **179 lulus, 0 gagal** (6,5 menit) |
| T10 putaran perbaikan, penuh | **704 lulus, 17 gagal** (1,0 jam, 2 worker). Ke-17 kegagalan **semuanya** batas lunak INP @390 di `tahap7/inp.spec` (208–1624 ms vs ≤ 200). Di luar spec itu tidak ada yang gagal. `inp.spec` dijalankan ulang sendiri dengan 1 worker: 76 lulus, 12 gagal (meja-pimpinan, siaga-wilayah, awas-belanja, cek-berkas, region switch; 208–712 ms) |

INP @390 (`tahap7/inp.spec`) tidak stabil di mesin ini. Pada run integrator, HEAD tanpa perubahan juga gagal 2 kali, dan tiap run gagal di tes yang berbeda. Putaran perbaikan tidak mengubah jalur runtime yang diukur spec itu: perubahan kit hanya teks `recordedFor` (cabang yang tidak terjangkau), teks poster tur, `WORLD.version`, dan penghapusan `DEMO_STAGE`. Selama putaran ini mesin juga terkunci di 60 fps (lihat perf), jadi kenaikan jumlah kegagalan (8 → 17 di run penuh) kemungkinan besar berasal dari keadaan mesin. **Belum dibuktikan** dengan run pembanding HEAD di putaran ini. Saran: jalankan ulang `inp.spec` saat mesin tenang dan terhubung ke listrik, sebelum commit akhir T11.

## 6. Yang belum selesai

- **Data kontak `site.ts`** (nomor WA, email, badan usaha, domain, `SITE.github`) masih placeholder, sesuai keputusan 6. Akibatnya tautan GitHub di footer disembunyikan. Data ini wajib terisi paling lambat T16.
- **Belum ada** `robots.txt`, tag Open Graph/Twitter, dan `canonical`. Pratinjau tautan WhatsApp (kanal jualan utama) hanya menampilkan judul statis `index.html` untuk setiap rute. Semua ini butuh domain final, jadi masuk daftar T16 bersama data kontak (temuan C11).
- **Redirect hanya di browser.** Tidak ada 301 di server, termasuk di GitHub Pages yang memakai fallback 404.html, dan hash seperti `/karya#apk` hilang. Perlu dicatat di catatan deploy.
- **Uji base path `/GAMADA/` belum otomatis.** Sejauh ini hanya ada smoke manual integrator (lulus). Usul: config Playwright kedua untuk T16 (deploy).
- **Sisa helper `?controls=all`** di ±20 file demo (tautan lintas produk menambahkan `&controls=all`, dan `inti/model.ts canLink` masih membacanya). Sakelar itu sudah tidak berefek, dan komentar serta CONTRACTS.md sudah diperbarui. Penghapusan kodenya masuk pembersihan T13 (temuan S1-2/C9, sebagian).
- **Nama komponen/CSS `Portfolio`** (`Portfolio.tsx`, `portfolio.css`, kunci i18n `home.portfolio`) belum diganti. Anchor-nya sudah diganti menjadi `#demo-unggulan` (S2-5). Teks yang terlihat sudah benar.
- **`tahap7/inp.spec` @390** tetap tidak stabil di mesin ini. Tes tidak diubah.
- Kecil, ada sejak sebelum T10: teks "Indonesia — remote friendly" di footer dan menu ponsel versi ID berbahasa Inggris. Tombol WhatsApp mengambang menutupi sudut konten di 375 px.

## 7. Keputusan agen (putaran perbaikan)

1. Ilustrasi Tentang tidak dihapus, tetapi diganti dengan tiga mock produk ekosistem yang sudah ada demonya (Toko Autopilot, Siaga Wilayah, Sapa Warga). Tata letak dan animasinya tetap, sehingga perf tidak berubah. Grid kecamatan berupa ubin persegi agar tidak lagi terlihat seperti deretan ponsel.
2. Posisi hero dibuat sejalan dengan `<title>` (keputusan 5). Judul "Ide jadi nyata." dipertahankan karena tidak menyebut produk lama.
3. Teks poster tur langsung diganti di T10, tidak ditunda ke T13. Dengan begitu gerbang bisa menggagalkan istilah "menyusul" dan pin literal tes bisa dikembalikan (S1-1 dan C8 sekaligus).
4. `DEMO_STAGE` dan `SITE_DEMO_STAGE` dihapus. `recordedFor` tidak lagi menerima nomor tahap. Tes cermin di `tahap6/ekosistem.spec` kini hanya membandingkan `DEMO_READY`, karena objek yang lain sudah tidak ada.
5. `WORLD.version` dinaikkan sekarang (6 → 7). Rencana induk menjadwalkan kenaikan ini di T11, jadi bila bentuk data T11 berubah, T11 cukup menaikkannya ke 8.
6. Anchor home `#portofolio` diganti menjadi `#demo-unggulan`. Tidak ada tautan yang menuju anchor lama.
7. `docs/build/tahap7-inp.json` dan `tahap7-a11y.json` ditulis ulang oleh setiap run e2e. Keduanya dikembalikan ke versi HEAD (`git restore`), karena bukti Tahap 7 tidak boleh tertimpa (C4).

## 8. Pertanyaan untuk pemilik

1. **Data kontak** untuk `src/content/site.ts`: nomor WhatsApp, email, nama badan usaha, domain final, dan URL GitHub (bila ingin ditampilkan). Data ini dibutuhkan paling lambat T16, tetapi lebih cepat lebih baik, karena domain juga dipakai untuk canonical, sitemap, dan Open Graph.
2. Tahap 11 tidak punya pertanyaan yang menghambat. Balas **"lanjut tahap 11"** untuk mulai.

## 9. Rencana Tahap 11 (ringkas)

Radar Isu, model data dan tampilan detail (§6), ±12 jam (11–13):
- Mention diperluas dengan field opsional di modul radar. Tambahan Story, `HoaxAlert.sourcePosts/factChecks`, dan `SourceStatus`.
- Panel baru: tabel sumber, kartu pratinjau, rincian platform, linimasa, cek fakta, choropleth, dan kesehatan sumber. Tab Analisis per platform dan ekspor dengan URL.
- Skema AI diubah serempak di 4 tempat. Pantau Merek ikut memakai komponen sumber.
- Risiko utama adalah batas ukuran (Radar Isu 165,2 / 166,8 KB, sisa ±8 KB ke target 175), jadi panel baru wajib dimuat saat interaksi. `WORLD.version` 7 → 8 bila bentuk data berubah.
- Gerbang: build dan batas ukuran dua kali, e2e radar, e2e penuh sekali, dan screenshot. Di akhir tahap menunggu "lanjut tahap 12".

## 10. Progres

| Tahap | Status | Jam (rencana tengah) | Jam nyata |
|---|---|---|---|
| 9 Audit | dilewati pemilik | (8) | 0 |
| **10 Hapus Karya, IA, nama lama** | **selesai 100%** | 6 | ±5,2 (17.00–22.15) |
| 11 Radar Isu data dan detail | menunggu "lanjut tahap 11" | 12 | — |
| 12 Radar Isu Live | belum | 16 | — |
| 13 | belum | 26 | — |
| 14 | belum | 16 | — |
| 15 Suara | belum | 20 | — |
| 16 Deploy dan akhir | belum | 8 | — |

Program T10–T16: ±104 jam agen (tengah). Selesai 6 dari 104 jam rencana, jadi **±6%**. Sisa ±98 jam (rentang ±89–123).

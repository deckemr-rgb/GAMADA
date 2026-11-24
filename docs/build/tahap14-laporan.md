# Laporan Tahap 14: region pack Provinsi DIY dan tur "Satu Hari di DIY"

Acuan:
- spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §9 (9.1–9.3), §11, §12 baris 14;
- rencana tahap `docs/build/tahap14-plan.md` (default §D #35–41, dijalankan tanpa menunggu persetujuan);
- kontrak dan catatan integrasi `docs/build/tahap14-contract.md`;
- aturan kejujuran `docs/build/tahap13-contract.md` §5.

Basis: HEAD `794c4a4` (Tahap 13 selesai, rencana Tahap 14 di `1367e1d`). Hasil tahap ini disiapkan sebagai commit lokal kecil. Belum di-push, tidak di-deploy.

## 1. Ringkas

| Gerbang | Status |
|---|---|
| Pack `diy` bertipe `provinsi` (5 kabupaten/kota, kapanewon/kemantren, kalurahan/kelurahan); pack lama tetap valid | **Lolos.** `validate.mjs` lolos untuk keempat pack. Pack Bojonegoro, Bandung, Padang tidak diubah. |
| 18 demo × 4 region lolos e2e | **Lolos.** Matriks region 18 × 4 (`tahap7/regions.spec.ts`) lolos di suite penuh. |
| Bojonegoro tetap default | **Lolos.** Opener tur, `/ekosistem`, dan semua demo membuka Bojonegoro bila tanpa `?region`. |
| Tur "Satu Hari di DIY" berjalan dari awal sampai akhir | **Lolos.** E2E tur DIY lolos 2 kali berturut-turut (§7). Pemeriksa memutar tur penuh di 1× tiga kali: 20/20 bab, 0 fallback, 0 error console. |
| Hardcode Bojonegoro (§9.3) dihapus; "Pemkab" lewat helper | **Lolos.** Semua lokasi di §9.3 sudah berbasis pack. |
| Meja Pimpinan versi provinsi dengan drill-down (lazy) | **Lolos.** |
| Siaga Wilayah lapisan lahar dingin (Gendol, Boyong, Code) | **Lolos.** |
| Gubernur DIY: tanpa kutipan, pernyataan, keputusan, foto, sapaan | **Lolos.** Hanya "Dikirim ke meja Gubernur". |
| Istilah wilayah DIY (kapanewon/kemantren, kalurahan/kelurahan, panewu/mantri pamong praja/lurah) | **Sebagian.** Layar utama, Geo-AI Siaga, siaran, Meja, surat, dan tur memakai istilah DIY. Beberapa teks world masih memakai "desa"/"kecamatan" (§8). |
| typecheck, build, selftest (termasuk `REGION=diy`), proxy, `gate-t10`, byte kontrol | **Lolos** (§7). |
| E2E Tahap 14 dan matriks region | **Lolos, 109/109**. Rangkaian mencakup tur penuh di desktop ID/EN dan viewport ponsel EN. |
| Batas ukuran: demo ≤ 180 KB di 4 region, Radar Isu ≤ 175, home JS ≤ 253,6 KB | **Lolos pada pengukuran integrasi dan cek ulang rute terberat** (§5). Build akhir menyisakan 147 B di home dan 20 B di Radar Isu DIY EN. |
| Perf home tidak turun > 5% | **Lolos** (§6.3). |
| Persetujuan pemilik | Tidak diperlukan per tahap (pemilik meminta tahap 11–16 jalan terus). Pertanyaan terbuka di §10. |

## 2. Yang dibangun

### 2.1 Skema dan kit region
- `type: 'provinsi'` di skema pack. Pack provinsi punya `kabupaten[]` (5 entri, `kind` kabupaten/kota, kode Kemendagri, istilah wilayah per kabupaten). Setiap kapanewon/kemantren membawa `kabupatenId`.
- Jenis landmark baru: `gunung`, `bandara`, `pantai`.
- Helper `src/demo-kit/region/gov.ts` dan `text.ts`: sebutan pemerintah (Pemkab, Pemkot, Pemda DIY), pimpinan (Bupati, Wali Kota, Sekda DIY), kata unit (Kapanewon/Kemantren, Kalurahan/Kelurahan), dan `sentToDesk` ("Dikirim ke meja Gubernur").
- `validate.mjs` memeriksa pack provinsi. Batas file pack dinaikkan khusus untuk `provinsi` (keputusan #36).
- Bojonegoro tetap `DEFAULT_REGION_ID`. Pemilih region di shell memuat DIY sebagai entri keempat ("Provinsi · DIY").

### 2.2 Pack DIY (data)
- 5 kabupaten/kota: Kulon Progo (34.01), Bantul (34.02), Gunungkidul (34.03), Sleman (34.04), Kota Yogyakarta (34.71).
- 78 kapanewon/kemantren dan 438 kalurahan/kelurahan, dengan geometri.
- 8 sungai: Code, Gendol, Boyong, Opak, Progo, Winongo, Gajah Wong, Oyo.
- Landmark: Gunung Merapi, Waduk Sermo, Kompleks Kepatihan, Jalan Malioboro, RSUP Dr. Sardjito, Bandara Internasional Yogyakarta, Pantai Parangtritis, Glagah, Indrayanti, 2 kantor Pemkab, dan beberapa RSUD. Titik Jalan Malioboro memakai [tengah ruas OpenStreetMap](https://www.openstreetmap.org/way/357658484) dan tersedia di lapisan Fasilitas penting Siaga Wilayah.
- 10 pasar, termasuk 6 yang diminta spesifikasi: Beringharjo, Kranggan, Bantul, Argosari (Wonosari), Wates, Sleman.
- Bahaya: zona banjir turunan, koridor lahar dingin Gendol/Boyong/Code, kekeringan Gunungkidul. Semua berlabel "bukan peta resmi BPPTKG/BNPB".
- Bahasa: contoh aduan Basa Jawa ngoko dan krama dengan terjemahan ID/EN, semuanya berlabel "contoh".
- Pipeline: `tools/region/fetch-diy.mjs` (cache di `tools/region/.cache/diy`, User-Agent generik) dan `build-diy.mjs`.
- Ukuran: `pack.min` 15,4 KB gz, `geo.min` 12,6 KB gz.

### 2.3 Hardcode dan istilah
- `nik.ts`: konstanta Bojonegoro dihapus; kode wilayah NIK diambil dari pack.
- Spesimen Cek Berkas, Kenal Mitra, Naskah Pintar, dan Pajak Beres mengikuti region (`docs/regional.ts`). Di DIY: KTP "PROVINSI DAERAH ISTIMEWA YOGYAKARTA · KOTA YOGYAKARTA", NIK 3471… yang tidak valid.
- `session.ts` memakai `DEFAULT_REGION_ID`. Akun `@info.darurat.jatim` diganti handle fiktif netral.
- "Pemkab" di teks world dan Radar Isu diganti `govShort` (di DIY: "Pemda DIY").
- Di DIY, peran "Kepala Daerah" tampil sebagai **Sekda DIY** (pemilih peran, palet perintah, pemutar cerita, rantai instruksi → disposisi, Naskah Pintar). Id peran tidak berubah.
- Siaran peringatan dini di pack provinsi dikirim atas nama "Tim siaga DIY (simulasi)", bukan BPBD DIY. Penutupnya: "Info resmi hanya dari kanal resmi pemda". Pack kabupaten/kota tidak berubah.
- Pos ukur sungai dilabeli "titik pantau simulasi" di semua region. Hanya Waduk Sermo yang disebut lokasi nyata.
- Dua "Jetis" dibedakan: "Jetis (Bantul)" dan "Jetis (Yogyakarta)".

### 2.4 UX provinsi
- **Meja Pimpinan:** ringkasan 5 kabupaten/kota (aduan 7 hari, lewat SLA) untuk Sekda DIY. Drill-down per kabupaten memakai istilahnya sendiri: Sleman "Pemkab Sleman · Bupati · kapanewon · panewu", Kota Yogyakarta "Pemkot · Wali Kota · kemantren · mantri pamong praja". Peta membingkai kabupaten, dan tombol "Seluruh DIY" kembali ke tampilan provinsi. Jalur instruksi membedakan urusan kab/kota (Disdukcapil, DPMPTSP) dari OPD provinsi. Modulnya lazy dan hanya dimuat di pack provinsi.
- **Siaga Wilayah:** kartu "Lahar dingin · Gunung Merapi" berisi status per sungai (Gendol, Boyong, Code), sakelar koridor di peta, terbang ke sungai, hujan di lereng Merapi setelah prakiraan, dan pesan peringatan dalam krama/ngoko ("contoh"), ID, dan EN. Lahar adalah varian banjir (`variant: 'lahar'`), bukan jenis bahaya baru (keputusan #35). Modulnya lazy.
- Siaran banjir Kali Code di demo bebas juga memunculkan status peringatan lahar Gendol dan Boyong. Jika pengunjung memakai draf dari kartu lahar, siaran mengikuti wilayah yang ditetapkan skenario untuk sungai itu dan tercatat sebagai lahar di jejak audit. Hanya siaran yang dipilih pengunjung yang dikirim. Pencatatan lahar tidak menggandakan reaksi pengadaan, bantuan dan harga dari skenario banjir Kali Code.
- Ringkasan Geo-AI membedakan kalurahan/kelurahan dan kapanewon/kemantren. Draf peringatan lahar memakai pesan simulasi ID/EN, dengan tambahan contoh Basa Jawa yang dipilih.
- **Peta:** garis batas dan veil kabupaten di pack provinsi.

### 2.5 Skenario dan tur
- `/tur?region=diy` dan pemilih region di opener. Tanpa parameter, tur tetap Bojonegoro.
- Alur §9.3: hujan lereng Merapi → peringatan lahar dingin dan banjir Kali Code → foto dan pesan suara warga bantaran Code → hoaks "Waduk Sermo jebol" dibantah data pos pantau simulasi → klarifikasi Humas → harga naik di Pasar Beringharjo dan UMKM → ringkasan "Dikirim ke meja Gubernur".
- 20 bab dengan narasi DIY sendiri (ID dan EN), dimuat lazy.
- Kartu tur DIY terpisah di `/ekosistem` (bukan di home).

## 3. Sumber data dan lisensi

| Lapisan | Sumber | Lisensi | Nyata atau simulasi |
|---|---|---|---|
| Batas kabupaten/kota, kapanewon/kemantren, kalurahan/kelurahan | HDX COD-AB Indonesia (BPS/OCHA ROAP) | CC BY-IGO | Nyata, disederhanakan |
| Kode Kemendagri, ejaan dan status kelurahan | id.wikipedia.org (Permendagri 72/2019) | CC BY-SA (fakta) | Nyata |
| Sungai, jalan utama, landmark, pasar | OpenStreetMap | ODbL 1.0, © kontributor OSM | Nyata. Alur Kali Oyo perkiraan dan berlabel. |
| Zona banjir, koridor lahar, kekeringan | Turunan HDX/OSM (`build-diy.mjs`) | Turunan | **Simulasi**, "bukan peta resmi BPPTKG/BNPB" |
| Penduduk, KK, ekonomi, harga | `tools/region/data/sim-diy.mjs` | Angka simulasi GAMADA | **Simulasi**, bukan statistik resmi |
| Contoh aduan Basa Jawa | `tools/region/content/diy.mjs` | Konten GAMADA | **Contoh**, belum diperiksa penutur asli |
| Peringatan, hoaks, aduan, tender, foto, tinggi muka air | world simulasi | — | **Simulasi**, ber-watermark SIMULASI |

Atribusi tampil di `packs/README.md`, `pack.sources`, panel Sumber di setiap demo, dan sudut peta.

Instansi nyata hanya disebut sebagai unit (BPBD DIY, Dinkes DIY, Diskominfo). Tidak ada angka, kutipan, atau rilis yang diatribusikan kepada mereka. Akun hoaks fiktif. Tidak ada handle media nyata.

## 4. Keputusan yang diambil dengan default (§D)
| # | Hal | Keputusan |
|---|---|---|
| 35 | Lahar dingin | Varian banjir dengan lapisan peta sendiri |
| 36 | Ukuran pack provinsi | Batas file dinaikkan khusus `provinsi`. Geometri kabupaten diturunkan dari arc kapanewon, jadi tidak perlu lazy. 180 KB per demo tetap berlaku. |
| 37 | Pengganti "Bupati" | Sekda DIY / Kepala OPD. Ringkasan "dikirim ke meja Gubernur", tanpa sapaan. |
| 38 | Layanan | Adminduk dan perizinan di Disdukcapil/DPMPTSP kab/kota. OPD provinsi untuk urusan provinsi. |
| 39 | Istilah wilayah | Kapanewon/kalurahan di 4 kabupaten; kemantren/kelurahan di Kota Yogyakarta; panewu, mantri pamong praja, lurah |
| 40 | Penutur asli | Tidak ada. Contoh ngoko/krama berlabel "contoh". |
| 41 | Gempa/tsunami; DIY default | Tidak ada skenario gempa/tsunami. DIY bukan default di mana pun. Kartu tur DIY terpisah. |

Keputusan agen:
- Radar Isu Live belum punya collector DIY. Di DIY, Radar Isu jatuh ke Simulasi tanpa error.
- `leaderTitle()` Meja menyalin tabel `headTitle` secara inline. Ini menghemat chunk `gov` 659 B di first load Meja.
- Baris OPD agregat "Disdukcapil kab/kota", "PDAM kab/kota", "BKAD kab/kota" dipertahankan. Melabel ulang menambah byte di `pack.min`, yang dimuat setiap demo DIY.

## 5. Ukuran per region (build integrasi, `tools/budget.mjs`, gzip -9, KB = 1024 B)

### 5.1 Halaman situs dan tur
- **Home JS 253,46 KB (259.542 B).** Batas 259.686 B, sisa 144 B. Ruang didapat dengan memindahkan komentar GLSL keluar dari string shader `CurtainGL` (shader sama).
- `/tur` 90,1 / EN 97,9 · `/tur?region=diy` 90,7 / EN 98,6 · `/ekosistem` 30,1 (kartu DIY termasuk).

### 5.2 Demo (ID / EN / Bandung ID / Padang EN / DIY ID / DIY EN)
| Demo | ID | EN | Bandung | Padang EN | DIY | DIY EN |
|---|---|---|---|---|---|---|
| Sapa Warga | 156,6 | 158,2 | 174,5 | 155,5 | 156,6 | 158,1 |
| Meja Pimpinan | 172,7 | 174,3 | 167,5 | 164,3 | 174,4 | **175,9** |
| Naskah Pintar | 150,3 | 151,9 | 149,4 | 149,2 | 150,3 | 151,9 |
| Radar Isu | 173,4 | 174,9 | 172,5 | 172,2 | 173,4 | 174,9 |
| Siaga Wilayah | 167,6 | 169,2 | 162,3 | 159,1 | 168,7 | 170,2 |
| Awas Belanja | 155,5 | 157,1 | 154,6 | 154,4 | 155,5 | 157,1 |
| Cek Berkas | 168,3 | 169,9 | 167,4 | 167,2 | 168,3 | 169,9 |
| Toko Autopilot | 169,6 | 171,2 | 168,7 | 168,5 | 169,6 | 171,2 |
| Pajak Beres | 168,6 | 170,1 | 167,7 | 167,4 | 168,6 | 170,1 |
| Juara Jualan | 164,8 | 166,3 | 163,8 | 163,6 | 164,7 | 166,3 |
| Kenal Mitra | 155,3 | 156,9 | 154,4 | 154,2 | 155,3 | 156,8 |
| Pantau Merek | 164,0 | 165,6 | 163,1 | 162,9 | 164,0 | 165,6 |
| TenderPilot | 158,1 | 159,7 | 157,2 | 157,0 | 158,1 | 159,6 |
| Katalog Lokal | 160,3 | 161,9 | 159,4 | 159,2 | 160,3 | 161,8 |
| Rapor Usaha | 172,3 | 173,9 | 171,4 | 171,2 | 172,3 | 173,9 |
| Indeks Ekonomi | 166,1 | 167,7 | 160,9 | 157,7 | 164,3 | 165,8 |
| Sinyal Pasar | 146,8 | 148,4 | 145,9 | 145,7 | 146,8 | 148,4 |
| GAMADA Inti | 157,5 | 159,0 | 156,5 | 156,3 | 157,4 | 159,0 |

Peran landing yang paling berat (ID / EN / DIY EN):
- Cek Berkas · Dinsos: 177,3 / **178,8** / 178,8 (terberat; 183.117 B, sisa 1.203 B ke 180 KB).
- Meja Pimpinan · Kepala OPD: 174,5 / 176,1 / **177,7**.
- Sinyal Pasar · pemilik toko: 175,5 / 177,1 / 177,1.
- Siaga Wilayah · pertanian: 172,0 / 173,5 / 174,6.

**Radar Isu EN 179.145 B dan DIY EN 179.116 B** (batas 175 KB = 179.200 B, sisa 55 B).

Semua demo ≤ 180 KB di keempat region. Di atas target 175 (masih di bawah batas): Cek Berkas Dinsos (sudah sejak Tahap 13), Meja Kepala OPD EN dan DIY EN, Sinyal Pasar pemilik toko, Meja Pimpinan DIY EN.

Kode khusus DIY lazy: drill-down provinsi, kartu lahar, narasi tur DIY, dan teks skenario DIY. Yang ikut ke first load semua demo hanya label peran Sekda (+84 B di `demo-core`) dan nama posko kalurahan/kelurahan (+49 B di `demo-gen`).

Pengukuran ulang build akhir 25 November pada rute terberat, dengan aturan gzip yang sama dan pengecualian MapLibre:

| Rute | Ukuran | Batas |
|---|---:|---:|
| Home (JS) | 259.539 B | 259.686 B |
| Radar Isu EN | 179.171 B | 179.200 B |
| Radar Isu DIY EN | 179.180 B | 179.200 B |
| Siaga Wilayah · pertanian DIY EN | 180.344 B | 184.320 B |
| Cek Berkas · Dinsos DIY EN | 183.155 B | 184.320 B |
| Meja Pimpinan · Kepala OPD DIY EN | 182.121 B | 184.320 B |

### 5.3 Perf home (`tools/perf.mjs`, median 3, CPU 4×, 1440×900)
| Skenario | HEAD 794c4a4 (integrator) | Pohon integrasi (integrator) | Pohon akhir (penutup) |
|---|---|---|---|
| idle hero | 56,0 | 59,2 | 81,7 |
| hero → tranquility | 32,2 | 31,4 | 42,3 |
| tranquility → biodiversity | 34,2 | 34,1 | 47,2 |
| konten | 46,3 | 45,8 | 70,3 |
| kembali ke hero | 44,0 | 44,5 | 70,6 |

Tidak ada skenario yang turun. Kolom penutup diukur saat laptop lebih longgar (throttle lebih ringan), jadi angkanya lebih tinggi semua. Perbandingan yang adil adalah kolom integrator (HEAD vs pohon, kondisi sama): −2,5% sampai +5,7%. Perubahan home sesudah itu hanya pemindahan komentar shader. 0 error console.

## 6. Temuan verifikasi
Empat pemeriksa (kejujuran, UI matriks 4 region, tur DIY, kelengkapan) menemukan **23 temuan terkonfirmasi**. 3 lainnya dibantah. Setelah duplikat digabung ±17 temuan unik.

| Tingkat | Terkonfirmasi | Diperbaiki | Sebagian | Belum |
|---|---|---|---|---|
| Tinggi | 3 | 3 | 0 | 0 |
| Sedang | 12 | 11 | 1 | 0 |
| Rendah | 8 | 6 | 0 | 2 |

Yang tinggi, semuanya diperbaiki:
1. **Siaran peringatan dini atas nama BPBD DIY dengan angka karangan** (kejujuran-01, tur-05). Kini dikirim sebagai "Tim siaga DIY (simulasi)", akun demo, penutup "kanal resmi pemda". E2E memastikan BPBD DIY tidak pernah menjadi pengirim. Bojonegoro tetap "BPBD Kabupaten Bojonegoro".
2. **"Kepala Daerah" berbicara dan memutuskan di cerita DIY** (kelengkapan-01, ui-04). Di DIY peran ini kini Sekda DIY di pemilih peran, cerita, rantai disposisi, dan Naskah Pintar.
3. **Bab 1 tur bertentangan dengan premis hujan Merapi** (tur-01). Prakiraan kini menambah sel hujan lambat di lereng selatan Merapi (44 mm/jam, simulasi). Kartu lahar membaca hujan lereng. Model banjir tidak membaca sel hujan, jadi angka banjir tidak berubah.

Sedang, diperbaiki:
- Pos ukur Kali Code disebut "pos pantau nyata": kini "titik pantau simulasi" di semua region.
- Kata Kec./desa/camat/kades di siaran, judul peringatan, briefing Meja, bukti Radar Isu, kebutuhan Katalog Lokal, Pantau Merek, Indeks Ekonomi, TenderPilot, dan Inti.
- Dua "Jetis" tanpa nama kabupaten.
- Wawasan AI Meja menutupi panel provinsi: kini di sebelah kanan panel, dan terlipat saat kabupaten diklik.
- Draf klarifikasi Radar Isu "cek info resmi Pemkab": kini "Pemda DIY".
- Bab 17 menyebut Pasar Kranggan, padahal kartu situs menjanjikan Beringharjo: guncangan harga kini juga mengenai Beringharjo.
- Pertanyaan "Wilayah mana paling berisiko?" dijawab dengan peringkat SLA OPD: kini dijawab dengan unit banjir (juga memperbaiki Bojonegoro).

Sedang, sebagian:
- Istilah wilayah (kejujuran-04, kelengkapan-04): yang terlihat di alur utama sudah benar. Sisanya di §8.

Rendah, diperbaiki: status sungai di kartu lahar, petunjuk Naskah "Sekda atau Sekda DIY", foto sawah di Kemantren Jetis (kini foto warung untuk unit kota), "five regencies and the city" di kartu EN, chip Tanya data Meja.

Rendah, belum: angka narasi tur tampil 0 sebelum panggung menghasilkannya (tur-08, sama di Bojonegoro sejak Tahap 13), dan label OPD "kab/kota" agregat (ui-07, keputusan agen §4).

## 7. Uji
- `npx tsc -b` bersih. `tsc --noEmit` server bersih.
- Selftest world: Bojonegoro 3081/0, Bandung 3063/0, Padang 3063/0, **DIY 3222/0**. Radar 553/0, peta Radar 76/0, motion-css 15 properti cocok, ui lolos. Selftest region, diy, pd, photos, tour, up keluar 0.
- `server/ai-proxy` `npm test` lolos (143/0 di suite terakhir). Tes AI klien (matcher, stream, fallback, structured-parity) lolos.
- `node tools/gate-t10.mjs` PASS. Grep byte kontrol kosong. Tidak ada `test.only`.
- `npm run build` (base bawaan, `validate.mjs` 4 pack) lolos. `dist/` adalah build itu.
- Rangkaian `playwright test tests/e2e/tahap14 tests/e2e/tahap7/regions.spec.ts --workers=2`: **109 lulus, 0 gagal**. Tur selesai dalam 20 bab di 1440 ID/EN dan 390 EN. Seluruh suite historis di luar rangkaian ini belum diulang pada putaran 25 November.
- Build akhir lolos `tsc --noEmit`, validasi empat pack dan build Vite. Empat tes fokus tambahan lulus di build akhir: marker Jalan Malioboro di peta, pengiriman draf lahar dari kartu, Mode Cerita Siaga, serta siaran banjir Kali Code dan siaran ulang dari baris lahar. Peta DIY dan geometri kalurahan/kelurahan hasil regenerasi memiliki hash yang sama dengan build sebelum penambahan landmark. Selftest world lolos untuk DIY (3.222 cek) dan Bojonegoro (3.081 cek).
- Tes baru Tahap 14 (`tests/e2e/tahap14/`): pack (`b-pack`), istilah dan spesimen (`c-units`), Meja provinsi dan lahar (`d-provinsi`), perbaikan verifikasi (`fix-diy`), cerita DIY (`int-stories`), tur DIY (`tour-diy`).
- Tes lama yang diubah tanpa dilemahkan: `tahap7/regions.spec.ts` (`REGION_IDS` + `diy`, 18 × 4), `tahap2/region-lang.spec.ts`, `tahap11/helpers.ts` dan `radar-focus.spec.ts`, `tahap3/pajak-beres.spec.ts` (pemasok "luar DIY").
- Masih gagal di HEAD juga, di luar gerbang: shell selftest fit 1280 EN Indeks Ekonomi, dan `recorder.selftest` Naskah Pintar di tsx.

## 8. Masih terbuka
Istilah wilayah (decision #39) yang belum rapi di DIY:
- Teks aduan world (`texts.ts`: "jalan desa", "Blanko KTP-el di kecamatan habis", slot "balai desa"/"pasar desa"). Modul ini eager di semua demo, dan mengubah template merusak pencocokan klasifikasi Sapa Warga.
- Alamat seed, baris audit, alamat KYB di `up/mitra.ts`, alasan `econ.updated` dan `supply.signal`.
- `region.selftest` masih memakai kata Camat di beberapa cek internal. Kartu foto cerita Indeks (`ie-panen-padi`) masih memakai istilah bawaan.

Lainnya:
- Hoaks "Merapi erupsi besar, segera mengungsi" belum ada. Tur dan Radar Isu memakai hoaks "Waduk Sermo jebol".
- Dua kantor Pemkab tersedia dari data OSM yang dikumpulkan. Balai Kota dan dua kantor Pemkab lainnya belum tersedia di pack.
- Nama pos ukur "Kali Code · pos DIY" (seed eager). Klaim "nyata"-nya sudah dihapus.
- Radar Isu Live belum punya collector DIY (jatuh ke Simulasi).
- Template aduan Basa Jawa DIY selain banjir sebagian belum menjadi aduan di Sapa Warga (bot tetap menjawab).
- `groupBy: 'kabupaten'` di Tanya data Meja hanya untuk metrik aduan.
- Angka narasi tur tampil 0 sebelum panggung menghasilkannya (sejak Tahap 13).
- Ruang ukuran build akhir: home 147 B, Radar Isu EN 29 B, Radar Isu DIY EN 20 B. Aset dan kode tambahan perlu dimuat saat digunakan atau diimbangi pemangkasan byte.

## 9. Rencana tahap berikutnya
Tahap 15 (dubbing Indonesia, §10). Kunci TTS belum ada, jadi pipeline naskah dan integrasi dibangun dengan fallback, lalu dicatat terblokir. Narasi tur DIY (20 bab) ikut masuk daftar naskah. Sisa istilah wilayah dan hoaks Merapi bisa dirapikan di Tahap 16 bersama isu situs/tur.

## 10. Pertanyaan untuk pemilik
1. **DIY (§13).** Perlu skenario gempa/tsunami? Perlu DIY jadi default di halaman tertentu? Saat ini: tidak dan tidak (keputusan #41).
2. **Penutur asli Jogja.** Contoh ngoko/krama masih berlabel "contoh". Bila ada penutur asli yang bisa memeriksa ±10 kalimat, labelnya bisa dicabut.
3. **Push dan deploy.** GitHub Pages sudah aktif (pemilik menyalakannya 23 Nov) dan masih menyajikan versi Tahap 8. Commit lokal Tahap 10–14 belum di-push. Mohon perintah bila ingin di-push dan di-deploy.
4. **Canva.** Foto AI sudah disetujui dipakai dan 5 foto yang terblokir sudah dibuat (36/36). Yang masih perlu dipastikan: paket Canva Anda mengizinkan penggunaan komersial gambar AI. Sampai itu dikonfirmasi, foto diperlakukan sebagai aset demo.
5. **Tahap 12.** Key Radar Isu Live (sosmed berbayar, Brave, `ANTHROPIC_API_KEY`) dan persetujuan biayanya masih ditunggu. Collector DIY juga menunggu ini.
6. **Tahap 13 dan isu situs/tur.** Sudah disetujui ("saya setujui semua"); perbaikan situs/tur dibawa ke Tahap 16. Tidak perlu jawaban baru kecuali Anda ingin mengubahnya.
7. **Tahap 15.** Penyedia TTS, lisensi komersial, dan biaya (§13 "Dubbing"). Tanpa itu dubbing berhenti di naskah dan fallback.

## 11. Waktu

| Bagian | Rencana | Nyata |
|---|---|---|
| Kontrak dan skema, pack stub | (bagian dari ±9–11 jam) | Sen 23 ±03.45 → ±04.00 |
| 4 lajur paralel (pipeline/pack, hardcode/istilah, UX provinsi, skenario/tur) | | ±04.00 → ±07.15 |
| Integrasi (gerbang, ukuran, matriks 4 region, e2e penuh) | | ±07.15 → ±10.30 |
| Verifikasi adversarial (4 pemeriksa + penyanggah) | | ±10.30 → ±11.00 |
| Perbaikan (3 tinggi, 9+ sedang) | | ±11.00 → 12.40 |
| Penutup awal (gerbang, screenshot, laporan) | | Mulai 12.43, lalu dilanjutkan 25 November |

Jam per bagian diperkirakan dari waktu file dan log, kecuali bagian penutup.

## 12. Screenshot
15 gambar WebP, total ±1 MB, di [`docs/shots/demo/tahap-14/`](../shots/demo/tahap-14/INDEX.md).

- Tur DIY (1440): [opener dengan pemilih region](../shots/demo/tahap-14/tur-diy-opener-1440.webp), [bab 1 hujan Merapi](../shots/demo/tahap-14/tur-diy-bab01-1440.webp), [bab 2 peringatan lahar dan banjir](../shots/demo/tahap-14/tur-diy-bab02-1440.webp), [bab 4 laporan warga Kali Code](../shots/demo/tahap-14/tur-diy-bab04-1440.webp), [bab 6 hoaks Waduk Sermo dibantah](../shots/demo/tahap-14/tur-diy-bab06-1440.webp), [bab 17 Pasar Beringharjo](../shots/demo/tahap-14/tur-diy-bab17-1440.webp), [ringkasan "dikirim ke meja Gubernur"](../shots/demo/tahap-14/tur-diy-ringkasan-1440.webp).
- Demo DIY: [Meja Pimpinan provinsi](../shots/demo/tahap-14/meja-pimpinan-provinsi-1440.webp), [drill-down Sleman](../shots/demo/tahap-14/meja-pimpinan-drill-sleman-1440.webp), [Siaga lapisan lahar](../shots/demo/tahap-14/siaga-wilayah-lahar-1440.webp), [Cek Berkas spesimen DIY](../shots/demo/tahap-14/cek-berkas-spesimen-diy-1440.webp), [kartu tur DIY di situs](../shots/demo/tahap-14/situs-kartu-tur-diy-1440.webp).
- Ponsel 375: [opener tur](../shots/demo/tahap-14/tur-diy-opener-375.webp), [Meja provinsi](../shots/demo/tahap-14/meja-pimpinan-provinsi-375.webp), [kartu lahar](../shots/demo/tahap-14/siaga-wilayah-lahar-375.webp).

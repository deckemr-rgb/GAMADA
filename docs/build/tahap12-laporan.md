# Laporan Tahap 12: Radar Isu Live, pengumpul opini publik real-time

Acuan:
- spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §7.1–7.4, §11, §12;
- rencana tahap `docs/build/tahap12-plan.md` (default §D, dijalankan tanpa menunggu persetujuan);
- kontrak lajur `docs/build/tahap12-contract.md` (§10 memuat perubahan putaran perbaikan);
- tabel keputusan sumber `docs/build/tahap12-sumber.md`.

Basis: HEAD `4c44c56`. Belum di-commit, belum di-push, tidak di-deploy.

## 1. Yang selesai

Kriteria §7.4:

| Kriteria | Status |
|---|---|
| Sumber tanpa key menampilkan data nyata | **Sebagian.** RSS penerbit dan RSS cek fakta: ya, berita Bojonegoro nyata tampil dengan badge "Data live" ([ID](../shots/demo/tahap-12/radar-live-data-live-nyata-1440-id.webp), [EN](../shots/demo/tahap-12/radar-live-data-live-nyata-1440-en.webp), [kesehatan sumber](../shots/demo/tahap-12/radar-live-kesehatan-sumber-nyata-1440-id.webp); screenshot tabel berisi cuplikan asli dihapus, lihat INDEX.md). **GDELT: belum.** Tidak sekali pun mengembalikan data dalam uji nyata tahap ini (§5). |
| Setiap platform yang diminta punya adapter, hidup bila key/izin ada, atau tercatat dengan alasan dan alternatif | Ya. Ada 14 adapter: web (Brave), berita (RSS, GDELT), cek fakta (2), YouTube, Instagram, TikTok, Threads, Facebook, Reddit, X, Apify, Google News. Statusnya dihitung server dan tampil di layar ([panel](../shots/demo/tahap-12/radar-live-kesehatan-sumber-nyata-1440-id.webp)). Tabel keputusan lengkap dengan alternatif ada di `tahap12-sumber.md` §2. |
| Satu sumber gagal: status jujur, UI tetap jalan | Ya. Dibuktikan oleh e2e (`fail: 'one'`) dan oleh data nyata, di mana GDELT `Gangguan · Sumber tidak bisa dihubungi` sementara RSS tetap tampil. |
| Semua sumber gagal: kembali ke Simulasi dengan pemberitahuan | Ya ([gambar](../shots/demo/tahap-12/radar-live-fallback-semua-gagal-1440-id.webp)), e2e dan proxy mock `RADAR_MOCK_FAIL=all`. |

Yang terlihat di layar:

| Bagian | Isi | Screenshot |
|---|---|---|
| Badge di setiap layar | "Data simulasi" / "Data live · diperbarui N menit lalu" / "Data uji" (mode uji). Badge yang sama tampil di setiap panel live: tabel sumber, rincian platform, peta kecamatan, kesehatan sumber, pratinjau. Di ponsel badge mendapat baris sendiri dan terbaca utuh. | [simulasi](../shots/demo/tahap-12/radar-badge-data-simulasi-1440-id.webp), [uji](../shots/demo/tahap-12/radar-live-data-uji-1440-id.webp), [uji EN](../shots/demo/tahap-12/radar-live-data-uji-1440-en.webp), [375](../shots/demo/tahap-12/radar-live-data-uji-375-id.webp) |
| Tabel sumber dengan baris live | Tabel Tahap 11 yang sama, `origin:'live'`. Akun warga memakai nama samaran. "Buka sumber" membuka pratinjau dengan satu tautan keluar. | [mode uji](../shots/demo/tahap-12/radar-live-tabel-sumber-1440-id.webp), [pratinjau](../shots/demo/tahap-12/radar-live-pratinjau-sumber-1440-id.webp) |
| Cerita live | Minimal 3 unggahan dari 2 penerbit. Badge "Perlu verifikasi" + skor + alasan. Label hoaks hanya muncul setelah cocok dengan cek fakta dan ditinjau manusia. | [cerita](../shots/demo/tahap-12/radar-live-cerita-1440-id.webp) |
| Kesehatan sumber | Status: Normal / Lambat / Gangguan / **Menunggu** (baru) / Mati. Daftar "Sumber yang belum berjalan live" memuat Belum live, Dimatikan dan Tidak tersedia, masing-masing dengan alasan dan alternatif. | [nyata](../shots/demo/tahap-12/radar-live-kesehatan-sumber-nyata-1440-id.webp), [uji](../shots/demo/tahap-12/radar-live-kesehatan-sumber-1440-id.webp) |
| Mode presenter | `?presenter=1` → token (sessionStorage, header Bearer, tidak pernah di URL) → cari, tinjau, hapus | [masuk](../shots/demo/tahap-12/radar-live-presenter-masuk-1440-id.webp), [aktif](../shots/demo/tahap-12/radar-live-presenter-aktif-1440-id.webp) |
| Keamanan & Data (halaman produk) | 7 kartu: dasar pemrosesan, data yang disimpan, retensi 30 hari, permintaan hapus, penyamaran handle, AI tidak memvonis, **hak warga dan pengendali data** (baru) | [1440 ID](../shots/demo/tahap-12/produk-radar-keamanan-data-1440-id.webp), [1440 EN](../shots/demo/tahap-12/produk-radar-keamanan-data-1440-en.webp), [375](../shots/demo/tahap-12/produk-radar-keamanan-data-375-id.webp) |

Daftar lengkap dan cacat yang terlihat: [`docs/shots/demo/tahap-12/INDEX.md`](../shots/demo/tahap-12/INDEX.md) (18 gambar WebP, total ±1,4 MB, terbesar 186 KB).

## 2. Arsitektur collector

```
server/ai-proxy/src/node.ts (Node/Docker saja) ──► collect/index.ts mountRadar
   ├─ store.ts       node:sqlite (WAL, secure_delete, skema versi 1), tanpa dependensi npm
   ├─ scheduler.ts   polling per adapter × region (berita 5 mnt, GDELT 15 mnt, sosmed 15 mnt, cek fakta 30 mnt), backoff
   ├─ routes.ts      /api/radar/{health, sources/health, snapshot, stream (SSE), stories/:id, search, review, erase}
   ├─ sse.ts         ring buffer per kanal (all:/pub:/job:), ping 15 dtk, Last-Event-ID, umur maks. 24 jam
   ├─ presenter.ts   token Bearer (SHA-256 + timingSafeEqual), 5 salah / 10 mnt / IP
   ├─ cost.ts        $2/hari total berbayar, Brave $10/bulan, pengayaan 500 rb token/hari
   ├─ canon/dedupe/simhash   URL kanonis + hampir-duplikat
   ├─ retention.ts   30 hari, Brave 1 jam, daftar hapus UU PDP, buang event SSE yang sudah dihapus
   ├─ adapters/**    14 adapter + fixture sintetis (replika format kabel, bukan rekaman)
   ├─ enrich/**      klaim, sentimen, bahasa, klaster Cerita, pencocokan cek fakta (mock tanpa ANTHROPIC_API_KEY)
   └─ query/**       kata kunci + tempat, OPD, landmark, sungai dari region pack
Vercel / Netlify / Workers ──► /api/radar/health = {radar:false} → situs tetap Simulasi
Browser: radar-isu ──(satu probe murah)──► /api/radar/health; layar Live, klien dan presenter dimuat lazy saat diklik
GitHub Pages (GAMADA_BASE) ──► tidak pernah memanggil /api/radar (Simulasi murni)
```

Docker: `docker-compose.yml` menyalakan `RADAR_ENABLED=1` dan volume `radar_data:/data`. Caddy kini meneruskan `/api/radar/*` dengan `flush_interval -1` untuk SSE dan batas body 16 KB. Image dipatok ke `node:22.23-alpine`.

## 3. Status sumber

Tabel lengkap (harga, ketentuan, URL bukti, alternatif per platform): [`tahap12-sumber.md`](tahap12-sumber.md).

| Status | Sumber |
|---|---|
| Live tanpa key | RSS penerbit nasional + lokal per region, RSS cek fakta (turnbackhoax.id, cekfakta.com), GDELT DOC 2.0 (tidak andal) |
| Live dengan key (hidup begitu key diisi) | Google Fact Check Tools, YouTube Data API v3, Brave Search (batas $10/bulan) |
| Belum live (adapter siap, menunggu izin) | Threads, Instagram, Facebook (Page), Reddit |
| Dimatikan (keputusan) | X (berbayar), Apify (butuh persetujuan tertulis), Google News RSS (non-komersial) |
| Tidak tersedia | TikTok (tidak ada jalur resmi untuk komersial) |

## 4. Aturan etika dan hukum §7.3 yang diterapkan

- **Hanya konten publik dan jalur resmi.** 403, captcha dan paywall tidak ditembus. robots.txt dicek oleh `radar-netcheck`. User-Agent generik `GAMADA-RadarIsu/0.1 (demo)`; nilai yang memuat e-mail atau URL ditolak. Tidak ada nama atau e-mail pemilik di permintaan keluar.
- **Data yang disimpan:** tautan, judul, cuplikan ≤ 280 karakter dan metadata. Tidak ada teks penuh dan tidak ada media yang diunduh ulang. Antara hanya judul + tautan. Antara, Tempo dan Republika ditandai `aiOptOut`, sehingga pengayaan hanya melihat judul.
- **Warga disamarkan saat dikumpulkan:** HMAC dengan garam server menghasilkan `warga-xxxxxx`. Tidak ada kolom handle di database. `@handle` di teks disamarkan dan e-mail dihapus.
- **Retensi** 30 hari. Brave paling lama 1 jam dan tidak pernah masuk cache publik.
- **Penghapusan UU PDP** (`POST /erase`) menghapus baris dan mencatat URL agar tidak dikumpulkan lagi. Perbaikan tahap ini:
  - event yang masih ada di buffer SSE ikut dibuang, sehingga aliran baru tidak memutar ulang pos yang dihapus (sebelumnya terjadi);
  - SQLite memakai `secure_delete` dan WAL di-checkpoint;
  - ketiganya juga berlaku untuk retensi.
- **AI tidak memvonis.** Label hoaks hanya muncul bila cerita cocok dengan cek fakta berverdikt salah/menyesatkan DAN ditinjau manusia. Server memeriksa aturan ini dan klien memeriksanya ulang.
- **Akses.** Pencarian live hanya untuk presenter (token). Pengunjung umum hanya membaca cache yang lolos gerbang publik (`RADAR_PUBLIC_CACHE=1`) atau Simulasi. Aliran publik dibatasi 20 total dan 3 per klien, dan ditutup setelah 30 menit.
- **Biaya.** Sumber berbayar tidak di-poll di latar (`RADAR_POLL_PAID=0`), jadi batas $2/hari dan Brave $10/bulan tersisa untuk pencarian presenter.
- **Fixture sintetis, bukan rekaman.** Semua fixture di `server/ai-proxy/test/fixtures` (RSS penerbit, RSS cek fakta, GDELT, Brave, Google Fact Check, YouTube, Threads, Instagram, Facebook, Reddit, X, Apify) adalah replika sintetis format kabel tiap sumber: namespace XML, urutan elemen, CDATA dan HTML di `<description>`, encoding entitas (`&nbsp;`, `&#8211;`, `&#038;`), format tanggal (RFC 822 dengan offset, `+0000`, tanggal satu digit), bentuk JSON dan token halaman dipertahankan, karena kontrak parser-lah yang diuji. Semua judul, teaser, tautan dan gambar dikarang dan milik media fiktif di domain `.example` (`MOCK_CATALOG` di `adapters/mock.ts`, satu kembaran per feed nyata dengan wilayah, cakupan, tier dan flag yang sama); pejabat hanya disebut jabatannya. Alasannya: repo bisa menjadi repo GitHub publik, dan rekaman feed adalah konten berhak cipta penerbit (Antara bahkan melarang redistribusi tanpa izin tertulis), sedangkan konten uji tidak boleh tampil atas nama media, akun atau lembaga cek fakta nyata. Mode uji dan selftest membaca katalog fiktif itu, jadi nama media nyata tidak pernah menempel pada butir karangan; URL feed nyata tetap dijawab file kembarannya. Daftar endpoint nyata (`feeds.ts`, `tahap12-sumber.md`) tetap, dan mode live tetap mengambil judul + tautan saat runtime tanpa menyimpannya di repo. Selftest adapter dan collector memeriksa bahwa tidak ada nama atau domain media nyata di keluaran mode uji.
- **Keamanan & Data** di halaman produk. Rumusan dasar hukum dan hak warga masih ditinjau penasihat hukum, dan teksnya menyatakan hal itu.

## 5. Hasil uji jaringan nyata (jujur)

Semua uji memakai mode live tanpa key, User-Agent generik, dan DB sementara yang sudah dihapus.

| Waktu (WIB, 21 Nov) | Sumber | Hasil |
|---|---|---|
| Integrasi, 1 polling 3 region | RSS penerbit | Lambat (3,3 dtk); 1 pos cocok per region: Suara Banyuurip (Bojonegoro), Jabar Ekspres (Bandung), Langgam.id (Padang) |
| | RSS cek fakta | 20 cek fakta |
| | GDELT | galat jaringan setelah 10,5 dtk |
| | Cerita | 0 (tidak ada klaster 3 pos / 2 penerbit) |
| | Pencarian presenter "banjir, tanggul" | 0 pos baru |
| 10.11 (kritik) dan 10.24 (putaran ini), `radar-netcheck --only-gdelt` | GDELT | HTTP 429 "terbatas" setelah 12,9 dan 13,2 dtk |
| 11.03 (putaran ini, Bojonegoro, untuk screenshot) | RSS | Lambat (4,6 dtk); 1 pos (Suara Banyuurip; judulnya tidak dikutip di repo) |
| | Cek fakta | Lambat (3,3 dtk); 20 |
| | GDELT | Gangguan, galat jaringan setelah 10,6 dtk |
| | Saat boot | ketiga sumber `Menunggu` (bukan `Gangguan`) |

Kesimpulan:
- Data nyata tanpa key **ada tetapi tipis**: 1 berita per region per polling dan belum ada Cerita nyata.
- **GDELT belum pernah memberi data dari mesin ini.** Jawabannya 429, atau galat jaringan sekitar 10 detik, yang kemungkinan batas koneksi bawaan `fetch` Node saat GDELT lambat menerima koneksi. Adapter sudah mengirim satu kueri OR gabungan per region per 15 menit (3 panggilan per 15 menit).
- Butir §7.4 "GDELT menampilkan data nyata" **masih terbuka**. Perlu dicoba dari server lain (VPS), atau diterima sebagai pelengkap yang tidak andal.

## 6. Cara menjalankan

Langkah lengkap ada di `server/ai-proxy/README.md`, bagian "Radar Isu Live" → "Pakai Live".
- **Lokal tanpa jaringan:** `cd server/ai-proxy && npm run dev:mock`, lalu `npm run dev` di root. Klik "Lihat data live"; badge menulis "Data uji". Mode uji hanya untuk pengembangan lokal (image Docker tidak membawa fixture).
- **Data nyata tanpa key:** di `server/ai-proxy/.env` isi:
  - `RADAR_ENABLED=1`;
  - `RADAR_PSEUDONYM_SALT` (≥ 16 karakter, rahasia);
  - `RADAR_PRESENTER_TOKEN` (≥ 24 karakter, hanya pemilik);
  - opsional `RADAR_PUBLIC_CACHE=1`.

  Lalu jalankan `npm run dev`, atau `docker compose up -d --build` di VPS (Caddy dengan `AI_DOMAIN`). Cek dengan `curl https://AI_DOMAIN/api/radar/health`.
- **Key opsional:** `YOUTUBE_API_KEY`, `FACTCHECK_API_KEY`, `BRAVE_API_KEY`. Izin platform: `THREADS_*`, `INSTAGRAM_*`, `FACEBOOK_*`, `REDDIT_*` beserta flag `*_APPROVED=1`. Semua nama ada di `server/ai-proxy/.env.example` dengan nilai kosong.
- **Situs:** `VITE_RADAR_URL` (atau `VITE_AI_PROXY_URL`) di build; di dev, `RADAR_PROXY_TARGET` di shell (lihat `.env.example` root). Port dev selain 5173 harus masuk `ALLOWED_ORIGINS` proxy.
- **Presenter:** buka `/demo/radar-isu?presenter=1` → "Lihat data live" → isi token.
- **Uji jaringan opsional:** `node tools/radar-netcheck.mjs`. CI dan tes tidak pernah memanggil API sungguhan.

## 7. Hasil gerbang

| Gerbang | Hasil |
|---|---|
| Proxy `npx tsc --noEmit` | bersih |
| Proxy `npm test` | selftest 74 + collector **161** (+12: hub forget/umur, erase tanpa replay publik/presenter, batas aliran per klien, `menunggu`, polling berbayar; +1 putaran fixture sintetis: mode uji tidak menyimpan nama/domain media nyata) + adapter **141** (+5 putaran fixture sintetis: katalog kembaran setara, semua `.example`, tidak ada nama/domain media nyata di keluaran, URL feed nyata dan cek fakta nyata dijawab file kembarannya) + pengayaan 143 = 0 gagal. Tanda tangan perilaku adapter (633 baris: pos/cek fakta per sumber × region × kueri, kata kunci cocok, tanggal, jangkauan, flag) identik sebelum dan sesudah fixture diganti. e2e tahap12 setelah putaran ini: 16/16 lulus (2 worker). |
| Root `npm run ai:test` (termasuk `map.selftest`) | exit 0; map.selftest **76** / 0 (+2: `menunggu` dan fallback) |
| Web `npx tsc -b` | bersih |
| Selftest world / radar | 2945 / 0 dan 553 / 0 |
| `node tools/gate-t10.mjs` | PASS |
| Grep byte kontrol | kosong |
| Grep key/data pribadi (src, server, tests, tools, dist, docs/build) | hanya geometri region pack (positif palsu lama); tidak ada key, token, nama atau e-mail pemilik |
| `npm run build` (base default) | lulus; `dist/` = build default, dilayani preview 4173 |
| e2e tahap12 + tahap11 (2 worker) | **43 lulus / 0 gagal** (termasuk tes baru: tur tanpa panggilan `/api/radar`, 768 ID/EN, badge tidak terpotong di 375, badge panel "Data live"/"Data uji", kartu hak warga) |
| e2e penuh (2 worker, tanpa beban lain, 58,7 mnt) | **747 lulus / 18 gagal** dari 765. Rinciannya: 17 batas lunak INP @390 (`tahap7/inp.spec`, terhadap ≤ 200 md, tersebar di 9 demo dan satu ganti bahasa; radar-isu "Kirim klarifikasi" 3 dari 3 run; pola sama dengan HEAD) dan 1 timeout 30 dtk di `tahap6/ekosistem.spec:86` (konstelasi, gerak dikurangi). Tes ekosistem itu diulang sendirian: 23/23 lulus. Semua tahap12, tahap11, tur bab 6, rantai Radar → Meja Pimpinan, ganti region dan `?focus=` lulus. |
| Docker | `docker compose config` lulus (kritik). **Image belum pernah dibangun**: daemon Docker tidak jalan di mesin ini. |

## 8. Angka sebelum dan sesudah

| Ukuran | Sebelum (HEAD `4c44c56`) | Sesudah | Batas ukuran |
|---|---|---|---|
| Radar Isu first load ID / EN | 169,3 / 170,8 KB | **171,1 / 172,7 KB** (Bandung ID 170,2, Padang EN 170,0) | 175 |
| Meja Pimpinan ID / EN | 169,2 / 170,7 | 169,2 / 170,7 | 180 (target 175) |
| Demo terbesar (sinyal-pasar pemilik toko EN) | 174,0 | 174,0 | 180 |
| JS awal home | 252,69 KB | 252,70 KB | 253,6 |
| e2e penuh | 733 lulus / 16 gagal dari 749 (Tahap 11, semua INP @390) | integrasi 743 / 19 dari 762; **putaran akhir 747 / 18 dari 765** (17 INP @390 + 1 timeout ekosistem yang lulus saat diulang) | — |

Layar Live, klien live dan presenter adalah chunk lazy (`LiveView-*.js`, `live-*.js`), dimuat hanya saat diklik.

**INP @390** (`tahap7/inp.spec`) tetap gagal karena throttle mesin. Pada kondisi sama, integrasi mencatat HEAD 18 gagal dan tahap ini 17. Tes tidak diubah.

## 9. Perbaikan putaran ini (temuan skeptis S1–S7 dan kritik F1–F16)

| # | Temuan | Hasil |
|---|---|---|
| S1 | Pos yang dihapus (erase/retensi) diputar ulang oleh buffer SSE | Benar, direproduksi di selftest (2 gagal tanpa perbaikan). `hub.forget` + `forgetDeleted` setelah erase dan purge; buffer berumur maks. 24 jam; selftest baru. |
| S2, F1 | Caddy tidak meneruskan `/api/radar/*` | Benar. Ditambah handle `/api/radar/*` (16 KB, `flush_interval -1`); README Deploy §1 dan curl health radar. |
| S3 | Sumber yang belum pernah dipanggil dilaporkan "gangguan" dan memicu fallback palsu | Benar. Ada status baru `menunggu` (server + kit + label "Menunggu"/"Waiting"). `allSourcesDown` hanya menilai sumber yang sudah dipanggil, sehingga Brave yang menunggu tidak menahan fallback. Terverifikasi di data nyata saat boot. |
| S4, F6 | "Data live" / "rekaman" di mode uji | Benar. Badge kini "Data uji" / "Test data" di bingkai, semua panel dan pratinjau. Lead menyebut jawaban sintetis dan tanggal yang digeser. Pratinjau mode uji memberi catatan bahwa alamatnya bisa tidak ada. |
| S5 | Satu klien bisa memakai semua 20 slot aliran publik | Benar. Batas 3 per klien (hash IP), umur aliran publik 30 menit, pembaca yang berhenti membaca ditutup. Selftest baru. |
| S6 | Sumber berbayar menghabiskan batas lewat polling latar | Benar. `RADAR_POLL_PAID` (bawaan 0); selftest memastikan Brave tidak di-poll dan di-poll bila =1. |
| S7 | Baris terhapus tertinggal di halaman bebas/WAL | Benar. `PRAGMA secure_delete = ON` dan `wal_checkpoint(TRUNCATE)` setelah erase/purge. Tidak ada selftest khusus (store tidak membuka akses PRAGMA). |
| F2 | Panel live berlabel "Data simulasi" | Benar. Prop kit `dataBadge` di 4 panel; e2e memeriksa tidak ada "Data simulasi" di layar live. |
| F3 | Badge terpotong di ponsel | Benar. Badge mendapat baris sendiri di ≤ 640 px; e2e memeriksa `scrollWidth ≤ clientWidth` di 375 dan 768. |
| F4 | GDELT belum pernah memberi data | Benar. Adapter sudah memakai 1 kueri OR per region (klaim "satu panggilan per kata kunci" tidak tepat). Diuji ulang: 429 lagi. Dicatat terbuka (§5, §10). |
| F5 | Hak subjek data, pengendali, notifikasi kebocoran tidak disebut | Benar. Kartu "Hak warga dan pengendali data" ID/EN; e2e diperluas. |
| F7, F8 | Alternatif "tautan manual oleh presenter" tidak ada; kolom Alternatif kosong | Benar. Diganti "Berita lokal (RSS) yang mengutip video publik"; tabel sumber disamakan dengan teks adapter. |
| F9 | Landmark tidak dipakai di kueri | Benar. Dua landmark pertama masuk istilah tempat. |
| F10 | Klaim EN berbahasa Indonesia, "1 stories" | Benar. Catatan "(original language, not translated)" bila klaim tidak diterjemahkan; bentuk tunggal di ringkasan dan di donat kit. |
| F11, F12 | Variabel web belum di `.env.example`; README tidak menjelaskan pemakaian Live | Benar. `VITE_RADAR_URL` + catatan `RADAR_PROXY_TARGET`; bagian "Pakai Live" di README. |
| F13 | Image Docker belum dibangun; Node tidak dipatok | Dipatok `node:22.23-alpine`. Build Docker **tidak bisa** dijalankan di mesin ini (daemon mati) dan tetap terbuka. |
| F14 | Deteksi bahasa daerah meleset | Benar. Kata umum ditambah; 3 judul berbahasa Jawa/Sunda/Minang di overlay demo. Tag bahasa belum tampil di tabel. |
| F15 | Tur dan 768 tanpa tes | Benar. e2e `?world=tour` (0 panggilan `/api/radar`) dan 768 ID/EN. |
| F16 | Dokumen tahap belum ada | Bagian Tahap 12 di `CONTRACTS.md`, laporan ini, screenshot + INDEX. |

Ditemukan saat mengambil screenshot dan diperbaiki:
- kartu kesehatan sumber yang beralasan panjang meremas sel lain di kolom sempit;
- kartu ketujuh Keamanan & Data menggantung sendirian;
- badge panel memakai jam sekarang, bukan jam pembaruan terakhir.

## 10. Yang belum selesai atau terblokir

- **GDELT tanpa data nyata** (§5). Tunggu uji dari VPS.
- **Image Docker belum dibangun dan compose belum dinyalakan.** Caddyfile dan Dockerfile diubah tanpa uji langsung.
- **Data tanpa key tipis** (1 berita per region per polling, 0 Cerita nyata). YouTube, Fact Check Tools dan Brave baru diuji dengan fixture. Adapter sosial baru diuji dengan fixture sintetis.
- Kartu peringatan hoaks Simulasi (HoaxCard) belum diisi peringatan live; peringatan live tampil sebagai kartu di layar Live.
- Tabel belum menampilkan tag bahasa, dan kolom waktu tidak mencetak tanggal untuk pos kemarin (perilaku tabel Tahap 11).
- Klien tidak memperbarui `storyId` pos yang sudah ada saat cerita terbit belakangan. Belum ada panel yang membacanya.
- Lajur pengayaan belum menerima jam collector (`now`). Ini hanya berpengaruh pada uji dengan jam beku.
- Sakelar "Simulasi / Live" AI di bilah atas dan tombol "Lihat data live" radar adalah dua hal berbeda dan bisa membingungkan (catatan untuk Tahap 13).

## 11. Keputusan default yang dipakai

Pemilik meminta Tahap 11–16 dijalankan tanpa menunggu (Sab 21 Nov ±04.50). Keputusan §D #18–27 di `tahap12-plan.md` dipakai apa adanya:
- collector Node/Docker dengan `node:sqlite`;
- Google News mati;
- YouTube, Fact Check dan Brave hidup dengan key;
- Meta dan Reddit "belum live"; X mati; TikTok tidak tersedia; Apify mati;
- batas $2/hari dan 500 ribu token/hari;
- pencarian hanya presenter;
- pengayaan mock tanpa key.

Keputusan agen putaran ini: status `menunggu`, `RADAR_POLL_PAID=0`, batas 3 aliran publik per klien, badge "Data uji" tanpa "rekaman".

## 12. Pertanyaan untuk pemilik

1. **Key:** siapa yang membuat key Google Cloud (YouTube Data API v3, Fact Check Tools) dan Brave Search (kartu kredit, batas $10/bulan), dan di server mana diisi?
2. **Meta App Review** (Threads `threads_keyword_search`, Instagram Public Content Access, Page Public Content Access) dan **Reddit Data API**: diajukan sekarang atas nama badan usaha (butuh verifikasi bisnis, hari sampai minggu)?
3. **X dan Apify** tetap mati sampai ada persetujuan tertulis. Setuju?
4. **Hosting:** di VPS mana collector Docker + Caddy dipasang (domain `AI_DOMAIN`)? Di sana GDELT bisa diuji ulang dan image dibangun sekali.
5. **Hukum:** ketentuan penerbit RSS (terutama izin tertulis Antara) dan rumusan dasar pemrosesan UU PDP perlu ditinjau penasihat hukum sebelum dipakai komersial.

## 13. Pratinjau Tahap 13

Semua demo realistis, Mode Cerita dan motion (±26 jam). Termasuk sisa yang dibawa dari tahap sebelumnya:
- toast yang menutupi laci;
- utang waktu CSS;
- handle pelanggan Pantau Merek;
- kejelasan dua sakelar Simulasi/Live di Radar Isu.

## 14. Progres

| Tahap | Status | Jam (rencana tengah) | Jam nyata |
|---|---|---|---|
| 9 Audit | dilewati pemilik | (8) | 0 |
| 10 Hapus Karya, IA, nama lama | selesai 100% | 6 | ±5,2 |
| 11 Radar Isu data dan detail | selesai 100% | 12 | ±7,3 |
| **12 Radar Isu Live** | **selesai (GDELT dan Docker terbuka)** | 16 | **±6,5** (06.25–±13.00) |
| 13 Semua demo realistis, Mode Cerita, motion | belum | 26 | — |
| 14 Region pack DIY | belum | 16 | — |
| 15 Suara | belum | 20 | — |
| 16 QA akhir dan deploy | belum | 8 | — |

Program T10–T16 berjumlah ±104 jam rencana. T10 + T11 + T12 = 34 jam rencana, jadi progres **±33%**. Jam nyata sejauh ini ±19 jam. Sisa ±70 jam rencana.

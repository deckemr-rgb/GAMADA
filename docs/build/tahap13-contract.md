# Tahap 13: kontrak lajur (Mode Cerita, foto realistis, ref foto di world, jembatan motion)

Acuan: spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §8, §11; rencana `docs/build/tahap13-plan.md` (keputusan §D mengikat); rubrik `docs/build/rubrik-persona.md`. Dokumen ini ditulis oleh agen kontrak WF 13-1 pada Sab 21 Nov 2026, basis HEAD 747f95d. Semua antarmuka di bawah **sudah ada di kode dan lolos `tsc`**; lajur mengisi implementasinya tanpa mengubah bentuk publiknya. Bila sebuah lajur butuh perubahan bentuk, catat di handoff, jangan ubah sendiri file milik lajur lain.

## 0. Ringkas

| Bagian | File | Status setelah kontrak |
|---|---|---|
| Kit Mode Cerita | `src/demo-kit/story/*` | jalan ujung ke ujung (runner, snapshot/restore, player sederhana); belum ada `story.ts` mana pun, jadi tombol belum tampil |
| Tombol eager | `story/StoryButton.tsx`, dipasang di `shell/TopBar.tsx` | tampil hanya bila `src/demos/<slug>/story.ts` ada |
| Kit foto | `src/demo-kit/media/{photo-types.ts,manifest.ts,SimPhoto.tsx,photo.css}` | SimPhoto jalan; manifest kosong (semua id jatuh ke fallback SVG) |
| Ref foto di world | `world/types.ts` (`PhotoRef`, `Complaint.photo`, `Ticket.afterPhoto`), `world/photos.ts` | generator, natural, tetangga persona sudah memberi ref; `WORLD.version` 8 → 9 |
| Scope world 'story' | `world/persist.ts` | tidak pernah disimpan, selalu dibangkitkan baru |
| Jembatan motion CSS | `src/lib/motion.ts` (`BEZIER`, `CSS_MOTION`, `STORY`, `DEMO_MOTION`), `src/demo-kit/ui/motion-tokens.css`, selftest | hijau |

## 1. Mode Cerita (`src/demo-kit/story/`)

### 1.1 Alur dan ukuran
- Tombol **"Putar cerita" / "Play story"** (`StoryButton`) ada di grup kanan top bar demo, kecuali di panggung tur (`mode="tour"`). Di ponsel (`size === 'sm'`) tampil sebagai ikon. Tombol hanya dirender bila produk punya `story.ts` (tidak ada tombol mati).
- `?cerita=1` pada URL demo = klik tombol saat mount. Tidak pernah ditawarkan otomatis. Saat selesai, `?cerita` dihapus dari URL.
- Yang eager hanya `StoryButton.tsx` dan `registry.ts` (peta `import()` dari `import.meta.glob`, plus `loadPlayer()` lewat `story/launch.ts`), keduanya di grup `demo-core` (`vite.config.ts`). Terukur ±0,6 KB gzip di `demo-core` (target awal ±0,3 KB tidak tercapai), ±60 B per `story.ts` tambahan. **Jangan** mengimpor `runner`, `Player`, `snapshot`, `voice`, `strings`, `story.css`, media manifest atau `story.ts` secara statis dari kode eager.
- Klik → `loadStory(slug)` (chunk cerita) + `Player` (lazy) → Player menunggu world pengunjung siap → `runner.start(script, shellRoot)`.

### 1.2 Registrasi tanpa file bersama
Setiap produk menambah **satu file** `src/demos/<slug>/story.ts`:

```ts
import { defineStory } from '../../demo-kit/story/define'
export default defineStory({
  id: 'sapa-warga-banjir', product: 'sapa-warga',
  title: { id: '…', en: '…' }, summary: { id: '…', en: '…' }, duration: 90,
  role: 'warga', q: { tab: 'left' }, clock: '07:10',
  speakers: { narr: { name: { id: 'Pemandu', en: 'Guide' }, kind: 'narrator' }, siti: { name: { id: 'Ibu Siti', en: 'Mrs Siti' }, kind: 'citizen' } },
  photos: ['sw-genangan-bojonegoro'],
  storageKeys: ['gamada:sw:convs'],
  steps: [
    { k: 'beat', title: { id: 'Laporan masuk', en: 'A report comes in' } },
    { k: 'say', speaker: 'narr', text: { id: '…', en: '…' }, audio: 'sw-01' },
    { k: 'click', sel: '[data-sw="quick-photo"]' },
    { k: 'photo', asset: 'sw-genangan-bojonegoro', fallback: 'genangan', caption: { id: '…', en: '…' } },
    { k: 'await', event: 'complaint.created' },
  ],
})
```

`registry.ts` menemukan file itu lewat `import.meta.glob('../../demos/*/story.ts')`. Tidak ada peta, barrel, atau registry yang perlu diedit. **Diperbarui setelah bagian 1:** `story.ts` hanya boleh mengimpor `defineStory` (dan tipe). Impor barrel world membuat semua demo crash di build produksi (siklus chunk), impor modul produk memecah chunk first load produk. Baca world lewat `ctx.world`, lihat §9.

### 1.3 Langkah (`story/types.ts`)
- Dari tur, dengan makna yang sama (`tour/types.ts`): `setClock`, `world`, `focus`, `click`, `type`, `ai`, `wait`. Selector dicari di dalam `.dk-shell` dan dialog portal (`tour/exec.ts findHook`; runner memanggil `setStageRoot(shell)` selama cerita dan `null` sesudahnya). Tidak dipakai: `navigate`, `story`, `caption` (cerita tetap di produknya; teks = `say`).
- Khusus cerita:
  - `say {speaker, text: Bi, audio?, hold?, block?}`: baris transkrip. Tanpa suara, baris ditahan `max(STORY.minHoldMs, panjang × STORY.msPerChar)`.
  - `photo {asset, fallback?, caption?, hold?}`: kartu foto di player (SimPhoto).
  - `beat {title}`: judul babak.
  - `role {role}`: ganti peran lewat session.
  - `await`: salah satu dari `until: AwaitKey` (tabel tur), `sel` (+`gone`), atau `event: EventType`. Timeout default `STORY.awaitTimeoutMs` → dicatat sebagai fallback, cerita lanjut.
  - `run {label, fn(ctx)}`: kode produk (emit payload, membuka sheet). Harus idempoten dan cepat.
- `world` dan `await until` memuat `tour/world-steps` (chunk besar berisi tiga ekosistem). Pakai hanya bila perlu; untuk produk sendiri lebih ringan memakai `click` atau `run`.
- Waktu: satu listener `gsap.ticker` hanya selama `playing` (0 saat idle/jeda), jam virtual × `rate`. Semua angka di `STORY` (`src/lib/motion.ts`).

### 1.4 Snapshot dan pemulihan (`story/snapshot.ts`)
- **Masuk:** simpan `href` (tanpa `?cerita`), session (`role`, `scope`, `aiMode`, `from`, `regionId`, `seed`), status jam, `exportWorld()`, nilai `storageKeys` (awalan `local:` = localStorage, selain itu sessionStorage), scroll kanvas. Lalu `replaceQuery({focus:null, ...script.q})` dan `setSession({scope:'story', aiMode:'sim', from:null, role})`. Shell memuat world baru untuk scope itu (dibangkitkan dari seed, **tidak pernah disimpan** ke IndexedDB) dan me-remount kanvas. Hasilnya world bersih dan UI bersih. Jam dijeda.
- **Pulih:** kembalikan storage → `history.replaceState(href)` → session kembali → tunggu world pengunjung siap (shell memuatnya dari IndexedDB) → bila `meta.seq` berbeda dari snapshot (mis. jendela privat tanpa IndexedDB), `importWorld(snapshot)` → jam (menit, kecepatan, jalan/jeda) dikembalikan.
- Invarian: world pengunjung **tidak pernah** berubah karena cerita; tes e2e membandingkan `meta.seq` + jumlah tabel sebelum dan sesudah.
- Demo yang menyimpan UI sendiri di storage mendaftarkan kuncinya di `storageKeys`. **Diperbarui setelah bagian 1:** kunci itu dijaga (dibaca/ditulis di memori saja selama cerita, mulai kosong); demo yang perlu tahu cerita sedang jalan memakai `world.scope() === 'story'` (`story/state.ts` kini lazy, jangan diimpor dari kode eager). Misi "Coba ini" tidak tercentang selama scope `'story'`.

### 1.5 Ambil alih dan interupsi
- Pointerdown asli (bukan klik sintetis runner) di demo di luar dock → `runner.interrupt()`: jeda + status "Cerita dijeda karena Anda menyentuh demo." dengan tombol "Lanjutkan cerita" dan "Ambil alih".
- **"Ambil alih"** = hentikan skrip lalu **pulihkan sandbox pengunjung** (keputusan mengikat). Tombol ×, Esc, dan meninggalkan halaman = sama.
- Pengunjung mengganti region lewat pemilih selama cerita → cerita berhenti, pilihan region pengunjung dipertahankan (world region itu dimuat, snapshot region lama tidak diimpor).
- Selesai normal → pulih otomatis, player menampilkan "Cerita selesai. Sandbox Anda sudah kembali seperti semula." + "Ulangi".

### 1.6 Suara (`story/voice.ts`)
- speechSynthesis sementara, **mati bawaan**; toggle "Suara: nyala/mati" di player, pilihan disimpan di localStorage (`gamada:story:voice`, try/catch). Tidak didukung → tombol nonaktif dengan penjelasan, transkrip tetap jalan.
- Slot audio: `say.audio` = id. Tahap 15 memutar `audioUrl(slug, lang, id)` = `/audio/demo/<slug>/<lang>/<id>.opus` (lewat `withBase`). Sebelum itu tidak ada yang di-fetch.

### 1.7 Komponen dan uji
- `Player.tsx` (lazy, portal ke `.dk-shell`): header (judul, babak, "Langkah n dari N", bar progres scaleX), kartu foto, `StoryTranscript {lines, speakers, current, lang}`, `StoryWave {active, level?, label}` (memakai `media/Waveform`), kontrol (Jeda/Lanjutkan, Ambil alih, kecepatan 1/1,5×, suara, tutup), catatan "Semua data dan foto di cerita ini simulasi." Semua teks ada ID+EN di `story/strings.ts`.
- Hook uji (`data-story`): `play` (tombol top bar), `close`, `toggle`, `takeover`, `rate`, `voice`, `replay`; dock `[data-story-phase]`.
- `?e2e=1`: `window.__gamadaStory = { state, log, listeners(), runner }` (dipasang saat player mount). `state.fallbacks` harus 0 pada jalur bahagia; `log` berisi `start:<id>`, `run:<label>`, `fallback:<sel>`, `end:done|takeover|error`.
- Setiap cerita punya `tests/e2e/tahap13/<slug>-story.spec.ts`: mulai dari tombol dan dari `?cerita=1`; selesai dalam ≤ 2 × `duration` pada `rate` maksimum yang diizinkan tes; 0 fallback; world pengunjung sama sebelum/sesudah; Ambil alih di tengah memulihkan; 0 error console.

## 2. Foto realistis (`src/demo-kit/media/`)

- **Tipe** (`photo-types.ts`): `MediaAsset {id, group, kind: 'photo'|'scan', region?, widths[], formats: ('avif'|'webp')[], aspect, alt: Bi, label: 'ilustrasi-ai'|'ilustrasi'|'foto-stok', credit, bytes?}`; `mediaUrl(a, w, fmt)` (lewat `withBase`, jalan di GitHub Pages), `mediaSrcSet`, `resolveMedia(byId, id)` (id persis → id tanpa akhiran `-<region>` → null), `LABEL_TEXT`.
- **Lokasi file:** `public/media/<group>/<id>-<w>.<avif|webp>`, lebar standar 480/960/1600 (1600 hanya bila dipakai layar lebar). `group` = slug produk.
- **Manifest:** `src/demo-kit/media/manifest.ts` (`MEDIA`, `MEDIA_BY_ID`). **Hanya** di-import lewat `loadMediaManifest()`; tidak pernah statis. Id yang belum ada di manifest = fallback SVG, jadi layar boleh merujuk id terencana sebelum file jadi.
- **SimPhoto** `{id, fallback: ReactNode, alt?, sizes?, aspect?, exif?: {at, place}, chips?, eager?, className?}`: `<picture>` AVIF+WebP, `loading="lazy"`, kotak `aspect-ratio` (tanpa layout shift), chip "SIMULASI" (EN "SIMULATION") + chip label, chip EXIF opsional; fallback = node SVG yang diberikan pemanggil selama manifest dimuat, untuk id tak dikenal, saat gagal, dan saat offline. `prefetchMedia(ids, width)` untuk awal cerita.
- **Pipeline** (lajur C, `tools/media.mjs`, `sharp` dari root repo): resep Canva di lampiran `tahap13-plan.md`. Watermark "SIMULASI" diagonal opasitas ±0,22 + chip "Ilustrasi AI · SIMULASI" ditanam di piksel, overlay SVG dibuat ulang per lebar. Keluaran AVIF q≈50 dan WebP q≈72. Skrip menulis entri manifest (termasuk `bytes`) dan baris credits. Unduhan mentah di `.shots/t13-<lajur>/`, dihapus setelah selesai.

## 3. Ref foto di world

- `PhotoRef {id, scene: PhotoScene, takenAt?, coord?}`; `PhotoScene = 'genangan'|'air-rumah'|'lampu'|'lubang'|'sesudah'|'surut'` (adegan SVG Sapa Warga).
- `Complaint.photo?: boolean | PhotoRef` (kompatibel: `true` tetap sah; cek truthy tetap berarti "ada foto"). Baca dengan `photoRefOf(c, regionId)`.
- `Ticket.afterPhoto?: PhotoRef`, diisi oleh `ticket.statusChanged {afterPhoto}` (reducer hanya menambah kunci bila ada).
- `world/photos.ts` (ekspor barrel): `photoRefFor(category, regionId, n, {takenAt, coord}?)`, `photoId(scene, regionId)` = `sw-<scene>-<regionId>`, `afterSceneOf(scene)` (banjir → `surut`, lainnya → `sesudah`), `CATEGORY_SCENE` (banjir, jalan-rusak, pju), `hasPhoto`.
- Generator (`seed.ts`), natural (`natural-gen.ts`) dan tetangga persona (`sd/persona.ts`) memberi ref **tanpa tarikan rng baru**; urutan tarikan tidak berubah (selftest tur K6 tetap hijau). Kategori tanpa adegan tetap `true`.
- `WORLD.version` 8 → 9: world tersimpan lama dibangkitkan ulang sekali.
- Selftest: `world/__tests__/photos.selftest.ts` (dipanggil `world.selftest.ts`).

## 4. Jembatan motion CSS

- `src/lib/motion.ts`: `BEZIER` (titik kontrol bersama GSAP dan CSS; `EASE.reveal/camera/scrollTo` kini memakainya), `CSS_MOTION {dur, ease}`, `STORY`, dan `DEMO_MOTION` (satu blok per slug + `kit`).
- `src/demo-kit/ui/motion-tokens.css` (DIBANGKITKAN, di-`@import` dari `ui/tokens.css`, `:root`): `--dur-hover|press|panel|screen|wow|fade|row-highlight|crossfade|site-hover|site-fade` (ms) dan `--ease-reveal|camera|scroll-to|out|in-out` (`cubic-bezier`).
- Ubah nilai di `motion.ts`, lalu `npx tsx src/lib/__tests__/motion-css.selftest.ts --write`. Tanpa `--write` tes gagal bila berbeda. Catatan: `cek-berkas.css` sudah memakai `var(--ease-out, …)` dengan fallback; kini mendapat kurva token.
- Hanya CSS yang disentuh memakai token. Jangan menokenkan 284 timing lama secara massal (§D #30). Hanya transform/opacity.
- **Konstanta baru per produk** masuk ke baris slug sendiri di `DEMO_MOTION` (`'radar-isu': { tabFade: 0.24 }`). Lajur hanya mengedit baris slugnya. `STORY` milik lajur A, `DEMO_MOTION.kit` milik G6.

## 5. Aturan kejujuran, ukuran, dan umum

- **Label:** setiap foto bukti menampilkan chip "SIMULASI" (EN "SIMULATION") dan label ("Ilustrasi AI" / "Foto stok" / "Ilustrasi"); watermark SIMULASI juga ada di piksel. Cerita selalu memuat catatan simulasi.
- **Dilarang di gambar:** wajah (boleh punggung, tangan, sepatu bot, peralatan, atau tanpa orang), logo/merek, lambang daerah, stempel asli, plat nomor atau teks yang terbaca, logo WhatsApp. Spesimen dokumen tetap vektor dengan tampilan pindaian (NIK tidak valid, wajah bukan orang nyata). Nota/struk = pindaian vektor, bukan foto.
- **Kredit:** `docs/assets/credits.md`, satu baris per id: sumber (Canva generate-image / stok + URL lisensi), prompt, media id, tanggal, label.
- **Ukuran:** setiap demo first load ≤ 180 KB gzip (target 175; Meja Pimpinan ±170,7 dan Radar Isu ±172,7 sangat ketat). Home JS ≤ 253,6 KB. Foto 0 KB first load; ≤ 400 KB per cerita pada lebar yang ditampilkan. Runner, skrip, player, manifest semua lazy. `tools/budget.mjs` mengukur tab bawaan setelah networkidle + 3 s.
- **§11:** semua teks ID+EN; tidak ada tombol/link mati; timing hanya dari `motion.ts`; tanpa backdrop-filter; satu RAF via `gsap.ticker`; cleanup saat unmount; jangan edit `src/index.css`/`src-art/`; tanpa library UI; tanpa `npm install`; jangan sentuh 5173; preview 4173 hanya dari integrator; e2e berurutan; server privat di port 5260–5290 dimatikan; scratch hanya `.shots/t13-<lajur>/` lalu dihapus; tidak commit/push/deploy; gerbang byte kontrol kosong; `node tools/gate-t10.mjs` PASS (tidak ada bahasa tahap internal di UI); tes tidak dilemahkan; jalan di base GitHub Pages.
- **Harus tetap jalan:** tur `/tur` dan semua bab, `tests/e2e/tahap5/tour*`, rantai (`tests/e2e/tahap3/chains.spec.ts`, `tests/e2e/chains.spec.ts`), tes Radar tahap11/12, ganti region, `?focus=`, `tahap7 inp.spec` (INP@390 terpengaruh throttle mesin; bandingkan dengan HEAD dalam kondisi sama).

## 6. Kepemilikan file

### WF 13-1 (bagian 1, paralel)
| Lajur | Memiliki | Tidak boleh menyentuh |
|---|---|---|
| **A** kit cerita + cerita Sapa Warga | `src/demo-kit/story/**`, blok `STORY` + `CSS_MOTION` + `BEZIER` di `src/lib/motion.ts`, `src/demo-kit/ui/motion-tokens.css`, `src/lib/__tests__/motion-css.selftest.ts`, `src/demos/sapa-warga/story.ts`, `tests/e2e/tahap13/story-kit*.spec.ts` (+ `sapa-warga-story.spec.ts`) | `src/demos/sapa-warga/**` selain `story.ts` |
| **B** Sapa Warga §8.1 + rantai | `src/demos/sapa-warga/**` kecuali `story.ts`; di `siaga-wilayah`, `meja-pimpinan`, `radar-isu` **hanya** tampilan bukti foto (SimPhoto + fallback); baris `DEMO_MOTION['sapa-warga']`; `tests/e2e/tahap13/sapa-warga*.spec.ts` kecuali `sapa-warga-story.spec.ts` | kit story/media, manifest |
| **C** aset | implementasi `src/demo-kit/media/{SimPhoto.tsx,photo.css,photo-types.ts,manifest.ts}`, `public/media/**`, `tools/media.mjs`, `docs/assets/credits.md` | file demo |
| Integrator | `src/demo-kit/CONTRACTS.md`, `src/demo-kit/shell/**`, `src/demo-kit/world/**`, `docs/build/**`, build/preview/budget | — |

Hook yang dijanjikan lajur B untuk skrip lajur A (nama `data-sw`): yang sudah ada tetap (`quick-photo`, `attach`, `photo-<scene>`, `share-loc`, `send`, `mic`, `voice-skip`, `persona-<k>`, `to-console`, `verify`, `forward`, `process`, `finish`, `after-photo`, `rate-<n>`, `cluster`, `cluster-desk`, `tip-siaga`), ditambah yang baru: `ticket-card` (balasan sistem bernomor tiket), `ai-class` (chip klasifikasi AI), `officer-eta` (tampilan petugas, ETA/rute), `after-bubble` (foto sesudah di HP warga), `loc-pin` (share lokasi). Lajur B memakai `photoRefFor` saat membuat aduan berfoto dan `afterPhoto` saat menutup tiket. Bila nama berubah, lajur B menulisnya di handoff.

### WF 13-2 (bagian 2, 6 lajur kelompok)
Setiap lajur memiliki `src/demos/<slug>/**` untuk produknya (termasuk `story.ts`, strings ID+EN, CSS), baris `DEMO_MOTION['<slug>']`, dan `tests/e2e/tahap13/<slug>-story.spec.ts`.

| Lajur | Produk |
|---|---|
| G1 | siaga-wilayah, meja-pimpinan, radar-isu |
| G2 | naskah-pintar, cek-berkas, awas-belanja |
| G3 | toko-autopilot, pajak-beres, katalog-lokal |
| G4 | juara-jualan, kenal-mitra, rapor-usaha |
| G5 | pantau-merek, sinyal-pasar, indeks-ekonomi (Pantau Merek: handle disamarkan juga di aliran dan ulasan, §7.3) |
| G6 | tenderpilot, inti, dan backlog motion kit §8 "Tambahan" (`src/demo-kit/ui/{Overlay,Toast,Popover}.tsx` + CSS-nya, `src/demo-kit/shell/{GuidePanel.tsx,shell.css}`, `src/demo-kit/tour/{Narration,Opener}.tsx` + `tour.css`, `DEMO_MOTION.kit`); hapus `src/demos/_placeholder` bila masih ada |

File bersama yang tidak diedit lajur bagian 2: `registry.ts`, `TopBar.tsx`, kit story/media, manifest, `world/**`, `CONTRACTS.md`. Butuh foto yang tidak ada di §7 → tulis di handoff (integrator/WF 13-3).

## 7. Daftar foto untuk lajur C (36 gambar; P1 dulu)

Semua: tanpa wajah, tanpa logo/merek/teks terbaca, tanpa plat nomor, tanpa lambang daerah; watermark SIMULASI di piksel. Lebar 480/960 (1600 bila ditandai). Prompt Canva dalam bahasa Inggris menyebut lokasi dan vegetasi, plus "no people, no faces, no text, no logos, no signs" (atau "only hands / back view" bila ada petugas).

### Sapa Warga (`group: sapa-warga`, label `ilustrasi-ai`)
| P | Id | Region | Adegan |
|---|---|---|---|
| 1 | sw-genangan-bojonegoro | bojonegoro | jalan desa tergenang setinggi lutut di dekat tanggul Bengawan Solo, sawah, pohon jati dan pisang, rumah bata berpagar bambu, langit mendung (1600) |
| 1 | sw-air-rumah-bojonegoro | bojonegoro | air cokelat masuk teras rumah desa, lantai keramik, kursi plastik dan sandal terapung |
| 1 | sw-surut-bojonegoro | bojonegoro | jalan yang sama sesudah surut: lumpur tipis, karung pasir di tepi, langit cerah |
| 1 | sw-genangan-bandung | bandung | gang permukiman padat dataran Citarum tergenang, rumah dua lantai berdempetan, kabel di atas |
| 1 | sw-air-rumah-bandung | bandung | air masuk ruang depan rumah kota, pintu besi, lantai keramik |
| 2 | sw-surut-bandung | bandung | gang yang sama sesudah surut, lumpur disemprot |
| 1 | sw-genangan-padang | padang | jalan kota pesisir tergenang, pohon kelapa, ruko rendah beratap seng, tanpa papan nama |
| 1 | sw-air-rumah-padang | padang | air masuk halaman rumah panggung semi-permanen, tanaman tropis |
| 2 | sw-surut-padang | padang | jalan yang sama sesudah surut |
| 1 | sw-petugas | — | penanganan: pompa portabel tanpa merek, selang, karung pasir, tangan dan sepatu bot petugas (tanpa wajah) |
| 1 | sw-lampu | — | lampu jalan padam di pertigaan desa malam hari, satu rumah menyala jauh |
| 1 | sw-lubang | — | lubang besar berisi air hujan di jalan aspal desa |
| 2 | sw-sesudah | — | jalan yang sama sudah ditambal, aspal baru |
| 2 | sw-genangan | — | versi netral region (cadangan resolver) |

### Siaga Wilayah (`group: siaga-wilayah`, label `ilustrasi-ai`, still CCTV sudut tinggi; jam/lokasi digambar UI, bukan di gambar)
| P | Id | Region | Adegan |
|---|---|---|---|
| 1 | sg-cctv-sungai-normal-bojonegoro | bojonegoro | Bengawan Solo dari jembatan, muka air normal, tepian bervegetasi |
| 1 | sg-cctv-sungai-siaga-bojonegoro | bojonegoro | sudut sama, air cokelat tinggi mendekati bibir tanggul, hujan |
| 1 | sg-cctv-sungai-siaga-bandung | bandung | sungai kota (kesan Citarum) tinggi di antara permukiman |
| 2 | sg-cctv-sungai-siaga-padang | padang | sungai muara kota pesisir tinggi, perahu nelayan tanpa nama |

### Radar Isu (`group: radar-isu`, bukti pembanding)
| P | Id | Region | Adegan |
|---|---|---|---|
| 2 | ri-bendungan-normal | — | pelimpah bendungan generik dengan muka air normal (pembanding isu "waduk jebol"); dipakai bersama sg-cctv-sungai-normal-* |

Meja Pimpinan memakai ulang foto sw-* dan sg-* (drill-down), tanpa file baru.

### Pasar dan usaha (`label: foto-stok` bila dari stok berlisensi bebas, selain itu `ilustrasi-ai`)
| P | Id | Produk | Adegan |
|---|---|---|---|
| 1 | tk-warung-etalase | toko-autopilot | rak toko kelontong dengan toples dan barang tanpa merek terbaca |
| 1 | tk-produk-keripik | toko-autopilot, katalog-lokal | keripik dalam kemasan polos kraft, di meja kayu |
| 2 | tk-produk-batik | katalog-lokal | kain batik terlipat, motif generik |
| 2 | tk-produk-kopi | katalog-lokal | biji kopi dalam kantong kraft polos |
| 1 | kl-karung-pasir | katalog-lokal | tumpukan karung pasir di gudang |
| 1 | kl-pompa-air | katalog-lokal | pompa air portabel tanpa merek |
| 2 | kl-terpal | katalog-lokal | gulungan terpal biru |
| 1 | sp-pasar-cabai | sinyal-pasar | tumpukan cabai merah di lapak pasar tradisional |
| 1 | sp-pasar-lapak | sinyal-pasar | lorong pasar pagi, lapak sayur, tanpa wajah |
| 2 | sp-pasar-beras | sinyal-pasar | karung beras polos dan takaran |
| 1 | ru-tempat-usaha | rapor-usaha | depan toko kecil dengan rolling door, tanpa papan nama |
| 1 | km-lokasi-usaha | kenal-mitra | usaha rumahan (produksi tempe): tangan, nampan, daun |
| 2 | km-gudang | kenal-mitra | gudang kecil berisi kardus polos |
| 1 | pm-ulasan-pesanan | pantau-merek | pesanan makanan dalam kotak polos di meja (foto ulasan pelanggan) |
| 1 | pm-ulasan-kemasan-rusak | pantau-merek | kemasan penyok/robek saat diterima |
| 2 | pm-ulasan-produk | pantau-merek | produk dipegang tangan di dekat jendela |
| 2 | ie-panen-padi | indeks-ekonomi | sawah menguning siap panen, tanpa orang |

Bukan foto (tetap vektor pindaian, digarap lajur produk): KTP/NIB/NPWP spesimen (Kenal Mitra, Cek Berkas), surat masuk + tanda tangan/stempel spesimen generik (Naskah Pintar), nota/struk (Toko Autopilot, Pajak Beres), dokumen tender (Awas Belanja, TenderPilot).

Anggaran kasar: WebP 960 q72 ±90–170 KB, AVIF ±60–110 KB; satu cerita menampilkan ≤ 3–4 foto pada 480/960 → ≤ 400 KB. Total repo ±36 × 3 lebar × 2 format ≈ 8–12 MB. Disk tersisa ±9,9 GB (dicek 21 Nov).

## 8. Gerbang bagian 1 (diperiksa integrator)
`npx tsc --noEmit`; `npx tsx src/demo-kit/world/__tests__/world.selftest.ts`; `npx tsx src/lib/__tests__/motion-css.selftest.ts`; `node tools/gate-t10.mjs`; grep byte kontrol kosong; build default base + `tools/budget.mjs` (sapa-warga, meja-pimpinan, radar-isu, siaga-wilayah, home); e2e `tests/e2e/tahap13/*`, `tahap5/tour*`, rantai, tahap11/12 Radar, tahap7 regions dan inp, dijalankan berurutan.

## 9. Bagian 1 selesai (integrator WF 13-1, 21 Nov 2026)

Kit cerita, kit foto, ref foto di world, jembatan motion, cerita Sapa Warga dan 23 foto P1 sudah ada dan lolos gerbang bagian 1 (tsc, selftest world/radar/motion, ai-proxy, gate-t10, grep byte kontrol, build, budget, e2e). Uji buang (file `story.ts` sementara untuk produk lain, lalu dihapus) membuktikan: menambah satu file sudah cukup, tombol muncul hanya untuk produk yang punya `story.ts`, dan hilang lagi saat file dihapus.

### 9.1 Cara lajur bagian 2 menambah cerita
1. Buat **satu file** `src/demos/<slug>/story.ts`, isinya `import { defineStory } from '../../demo-kit/story/define'` dan `export default defineStory({...})`. Jangan menyentuh `registry.ts`, `TopBar.tsx`, `vite.config.ts` atau file bersama lain.
2. **Impor:** hanya `defineStory` dan `import type` (mis. `StoryCtx` dari `../../demo-kit/story/types`). Tidak boleh mengimpor barrel world, `index.tsx`, model, strings, atau komponen produk (siklus chunk = semua demo crash di build produksi; impor modul produk memecah chunk first load). Fungsi bantu ditulis di file itu sendiri.
3. **Isi skrip:** `id` (`<slug>-<cerita>`), `product`, `title`/`summary` ID+EN, `duration` (detik pada 1×, ±60–90), `speakers`, `steps`. Opsional: `role`, `q` (query awal, mis. `{ tab: 'left' }`), `clock`, `photos` (id untuk prefetch, boleh memakai `{region}`), `storageKeys` (kunci UI produk; awalan `local:` untuk localStorage, akhiran `*` untuk awalan), `audioLangs` (biarkan kosong sampai Tahap 15).
4. **Langkah:** `beat`, `say` (teks ID+EN, tanpa bahasa tahap internal), `photo` (`asset` id manifest, `fallback` nama adegan, `caption`), `click`/`focus` (selector `data-*` milik produk), `type`, `await` (`sel`, `event`, atau `until` bila memang perlu world-steps), `run` (kode cepat dan idempoten). Selector yang dibuat saat jalan: `ctx.click(sel)` / `ctx.focus(sel)`. World: `ctx.world.get()` / `await ctx.world.settled()`. Tata letak ponsel (< 640 px, tab): `ctx.phone()`.
5. **Hook:** tambahkan `data-<produk>="…"` di komponen produk sendiri bila belum ada; jangan memakai teks tombol sebagai selector.
6. **Uji:** `tests/e2e/tahap13/<slug>-story.spec.ts` dengan helper `tests/e2e/tahap13/helpers.ts` (`play`, `probe`, `setRate(page, 3)`, `worldSig`, `expectRestored`); pola: `sapa-warga-story.spec.ts` dan `sapa-warga-story-matrix.spec.ts` (0 fallback, selesai ≤ 2 × `duration`, world sama sebelum/sesudah, ID dan EN, 1440 dan 375, Ambil alih memulihkan).
7. **Ukuran:** satu `story.ts` menambah ±60 B ke first load setiap demo. Ruang tersisa terhadap target 175 KB (ukuran terbesar ID/EN/Bandung/Padang, build 21 Nov): Radar Isu 173,7 (sisa 1,3), Sinyal Pasar ·pemilik-toko EN 174,8 (sisa 0,2; batas keras 180), Sapa Warga Bandung 172,4, Meja Pimpinan EN 171,9, Rapor Usaha EN 171,3, Indeks Ekonomi ·kepala-daerah 172,7 (ukuran Indeks Ekonomi naik-turun ±7 KB antar-run karena chunk mesin dimuat tergantung waktu). Home JS 252,94 KB (batas 253,6). Kode baru untuk cerita atau foto di produk yang ketat harus lazy (dimuat saat interaksi).

### 9.2 Cara memakai foto (SimPhoto + manifest)
- Komponen: `import { SimPhoto } from '../../demo-kit/media/SimPhoto'` (atau barrel `demo-kit/media`). Props: `id`, `fallback` (node SVG yang sudah ada, wajib), opsional `alt`, `sizes`, `aspect` (bila diberi, kotak tetap dan foto cover-fill; tanpa itu rasio aset), `exif {at, place}`, `chips`, `eager`, `className`. Tampilkan SimPhoto hanya di layar yang dibuka lewat interaksi, atau di dalam chunk lazy, agar foto tetap 0 KB first load (diukur: 0 permintaan `/media/` di 18 demo × 3 region/bahasa × 2 lebar).
- **Jangan** mengimpor `media/manifest.ts` secara statis; SimPhoto memuatnya sendiri (`loadMediaManifest()`); `prefetchMedia(ids, width)` untuk awal cerita.
- Id region: `<id>-<regionId>`; resolver jatuh ke id netral, lalu ke fallback SVG. Id yang belum ada di manifest aman dipakai (fallback), jadi layar boleh merujuk id P2.
- Foto memuat chip tertanam di pojok kanan bawah ("Ilustrasi AI · SIMULASI"): jangan menaruh UI di pojok itu. Chip DOM ada di kiri atas, EXIF di kiri bawah.
- Bukti foto Sapa Warga di produk lain: pakai chunk lazy `src/demos/sapa-warga/evidence.tsx` (`ComplaintEvidence`, `ClusterEvidence`, `RadarEvidence`, `EvidencePhoto`). File itu milik Sapa Warga; lajur G1 memakainya, perubahan lewat handoff.
- Ref foto di world: `Complaint.photo` (`true` atau `PhotoRef`), `Ticket.afterPhoto`; baca dengan `photoRefOf(c, regionId)` dari barrel world (di kode produk, bukan di `story.ts`).

### 9.3 Foto yang tersedia per produk (manifest, 21 Nov)
| Produk | Id siap (AVIF+WebP) | Belum ada (P2, fallback SVG) |
|---|---|---|
| sapa-warga | `sw-genangan-{bojonegoro,bandung,padang}` (480/960/1600), `sw-air-rumah-{bojonegoro,bandung,padang}`, `sw-surut-bojonegoro`, `sw-petugas`, `sw-lampu`, `sw-lubang` (480/960) | `sw-surut-bandung`, `sw-surut-padang`, `sw-sesudah`, `sw-genangan` (netral) |
| siaga-wilayah | `sg-cctv-sungai-normal-bojonegoro`, `sg-cctv-sungai-siaga-bojonegoro`, `sg-cctv-sungai-siaga-bandung` (16:9, 480/960/1600) | `sg-cctv-sungai-siaga-padang` |
| meja-pimpinan | memakai ulang `sw-*` dan `sg-*` | — |
| radar-isu | memakai ulang `sw-genangan-*`, `sg-cctv-sungai-normal-bojonegoro` | `ri-bendungan-normal` |
| toko-autopilot | `tk-warung-etalase`, `tk-produk-keripik` | — |
| katalog-lokal | `kl-karung-pasir`, `kl-pompa-air`, `tk-produk-keripik` (grup toko-autopilot) | `tk-produk-batik`, `tk-produk-kopi`, `kl-terpal` |
| sinyal-pasar | `sp-pasar-cabai`, `sp-pasar-lapak` | `sp-pasar-beras` |
| rapor-usaha | `ru-tempat-usaha` | — |
| kenal-mitra | `km-lokasi-usaha` | `km-gudang` |
| pantau-merek | `pm-ulasan-pesanan`, `pm-ulasan-kemasan-rusak` | `pm-ulasan-produk` |
| indeks-ekonomi | — | `ie-panen-padi` |
| naskah-pintar, cek-berkas, awas-belanja, pajak-beres, juara-jualan, tenderpilot, inti | tidak ada foto (spesimen dokumen tetap vektor pindaian) | — |

Semua foto berlabel `ilustrasi-ai` (belum ada `foto-stok`). Total `public/media` 5,3 MB saat itu (21 Nov sore); 7,1 MB setelah bagian 2. Membuat foto P2: prompt sudah ada di `tools/media.mjs` (ASSETS, `media: null`); hasilkan di Canva, isi media id, ekspor JPG 1600 ke `.shots/t13-c/raw/<id>.jpg`, lalu `node tools/media.mjs --only <id>` (menulis manifest + credits). Butuh foto yang tidak ada di daftar: tulis di handoff (WF 13-3).

### 9.4 Catatan terbuka
- Pertanyaan untuk pemilik: hak pakai komersial foto Canva AI di paket pemilik (dicatat di `docs/assets/credits.md`). Sampai dikonfirmasi, foto dianggap aset demo.
- Sapa Warga: kartu tiket dan kartu petugas menyebut "Dinas PUPR" untuk laporan banjir, sementara salinan klasifikasi lain mengisyaratkan BPBD. Narasi cerita memakai "OPD yang menangani" sehingga tetap benar. Peringatan dev `[map] 2–3 MapViews mounted` muncul selama cerita (LocPin / OfficerCard / peta klaster di satu layar).

## 10. Bagian 2 selesai (integrator WF 13-2, 22 Nov 2026)

Enam lajur (G1–G6) selesai; integrator menerapkan handoff, menjalankan gerbang, dan mencatat hasilnya di sini. Ke-18 produk kini punya `src/demos/<slug>/story.ts` dan tombol "Putar cerita" / "Play story" (tidak ada yang kurang). Semua `story.ts` hanya mengimpor `defineStory` dan `import type` (diperiksa dengan grep). Durasi di tabel = nilai `duration` yang dideklarasikan (detik pada 1×); e2e berjalan pada rate 3 dan selesai jauh di bawah 2 × durasi. First load = `tools/budget.mjs` pada build default base (gzip -9, JS+JSON di luar home, setelah networkidle + 3 s; terburuk dari ID/EN/Bandung/Padang EN, plus peran landing yang diukur). Peran bertanda * tidak ada di `ROLE_LANDINGS` budget dan diukur lajur dengan metode yang sama. Permintaan `/media/` pada first load: 0 di semua demo.

### 10.1 Per produk

| Produk | Cerita (id · durasi) | Realisme dikerjakan | Dipangkas (§D #34) dan alasannya | Foto | First load terburuk (KB) |
|---|---|---|---|---|---|
| Sapa Warga | `sapa-warga-banjir` · 90 s (bagian 1) | bagian 1 | — | `sw-genangan-{region}`, `sw-surut-{region}` | 173,5 (Bandung ID) |
| Siaga Wilayah | `siaga-wilayah-banjir` · 85 s | still CCTV pos pantau 5 menit sesuai tinggi muka air (`Cctv.tsx`, lazy; nama kamera, jam, lokasi digambar UI); "Respons lapangan": 3 tim (TRC BPBD, pompa PUPR, dapur umum Dinsos) dengan ETA, km, status mengikuti jam world (`Response.tsx`, lazy); laporan foto warga mengonfirmasi prakiraan | rute tim di peta (MapStage eager, butuh kerja layer, usaha tinggi); video CCTV langsung (sengaja hanya still) | `sg-cctv-sungai-{normal,siaga}-<region>`, `sw-genangan-<region>` | 167,5 (EN); peran pertanian 171,9* |
| Meja Pimpinan | `meja-pimpinan-pagi` · 85 s | tombol "Bukti foto" di item briefing (klaster/aduan berfoto) → `ClusterEvidence` Sapa Warga atau `PhotoEvidence.tsx` baru (lazy); motion Briefing/InstructionDialog ke token | drill-down CCTV dari item sungai (butuh impor lazy kode Siaga ke Meja, risiko pecah chunk/anggaran); suara briefing rekaman (Tahap 15; slot audio mp-01..09 sudah ada) | memakai ulang `sw-*` | 173,5 (EN); kepala-opd EN 175,3* (di atas target 175, di bawah batas 180) |
| Radar Isu | `radar-isu-bendungan` · 85 s | lampiran foto pembanding di draf klarifikasi (chunk Clarify lazy): `ri-bendungan-normal` + chip waktu/tempat + keterangan muka air vs batas siaga; tab lazy memudar masuk (CSS token) | pratinjau unggahan di akun resmi (risiko peniruan akun, anggaran) | `ri-bendungan-normal`, `sw-genangan-{region}` | 174,9 (EN Bojonegoro; batas 175) |
| Naskah Pintar | `naskah-pintar-pagi` · 85 s | surat contoh mengikuti region (`scan.ts`: kop, Wali Kota/Bupati, kecamatan/kelurahan, sungai); semua stempel bertuliskan SPESIMEN di tengah + "( tanda tangan spesimen )"; cap terima "DITERIMA" bernomor agenda saat surat dibaca; state memori dipisah per scope world (`scope.ts`) | posisi stempel per tata letak surat (dampak rendah, butuh koordinat per surat); tanpa foto (§9.3) | — | 151,2 (EN); kepala-daerah EN 162,9* |
| Cek Berkas | `cek-berkas-loket` · 80 s | galeri loket perizinan: berkas izin usaha CV fiktif, kartu NPWP tersamar, akta pendirian agak miring dengan stempel notaris fiktif (`permit.ts`, chunk lazy hanya di loket perizinan); KTP kepala keluarga di galeri Dinsos; klik baris field menandai kotaknya | spesimen lokasi Kenal Mitra (koordinat tidak mengikuti region); varian NPWP palsu (kit belum punya cek nama lintas dokumen, AI tidak bisa menjelaskannya dengan jujur) | — | 169,0 (EN); dinsos EN 177,3* (HEAD 175,8; di atas target, di bawah batas) |
| Awas Belanja | `awas-belanja-pompa` · 80 s | "Asal harga pasar" (`sources.ts`): 5 titik harga bertanggal per item, mediannya sama persis dengan harga pasar tabel, strip min–maks dengan tanda HPS; "Dokumen HPS" (`HpsDoc.tsx`, lazy): pindaian vektor rincian HPS, lambang generik, tanda tangan PPK spesimen, stempel SPESIMEN, watermark SIMULASI, OCR yang mencocokkan tabel | foto pasar (bukti di sini harga dan dokumen; foto tidak menambah bukti); tautan ke katalog nyata (aturan kejujuran) | — | 156,3 (EN); inspektorat EN 156,3* |
| Toko Autopilot | `toko-autopilot-banjir` · 85 s | struk termal 58 mm digambar ulang (vektor: tinta abu monospace, garis putus, tepi sobek, nomor, kasir, referensi QRIS fiktif, tanda SIMULASI); toko keranjang/PO direset di kanvas cerita | foto produk di grid Kasir (peran kasir mendarat di sana: foto akan masuk first load); foto gudang di detail Prediksi (dampak rendah) | `tk-warung-etalase` | 170,0 (EN); kasir 160,1, supplier 162,3 |
| Pajak Beres | `pajak-beres-tutup-bulan` · 85 s | `onReview` no-op §8.3 diperbaiki (antrian kosong → tombol "Lihat hasilnya di Jurnal"); nota statis tampil sebagai foto HP di meja (latar statis, chip "Foto HP · diterima HH:MM"; dokumen tetap vektor); motion OCR/terbang ke jurnal dari token | foto produk (daftar §9.3 kosong); langkah Tanya Pajak di cerita (durasi) | — | 169,6 (EN); konsultan-pajak 159,3 |
| Katalog Lokal | `katalog-lokal-darurat` · 90 s | foto etalase UMKM per kategori di laci Bandingkan (SimPhoto 16:9, lazy saat ditekan); transisi warna dihapus (hanya transform/opacity) | foto di tabel etalase sisi UMKM (peran pemilik-toko mendarat di sana) | `kl-karung-pasir`, `kl-terpal`, `kl-pompa-air`, `tk-produk-keripik`, `tk-produk-batik`, `tk-produk-kopi` | 165,0 (pemilik-toko EN); ukpbj 159,7 |
| Juara Jualan | `juara-jualan-coaching` · 85 s | slot rekaman: "Rekaman panggilan / Arsip chat WA", nomor pelanggan tersamar stabil (0812-••••-417), baris persetujuan rekaman, "rekaman dan nomor simulasi" | audio panggilan rekaman (butuh aset suara Tahap 15; slot jj-01..09 ada) | — | 166,1 (EN); agen-sales 150,5 |
| Kenal Mitra | `kenal-mitra-verifikasi` · 90 s | foto lokasi usaha KYB dengan chip GPS/EXIF dan vonis kecamatan (chunk LocationCheck lazy); progres alur HP/KYB per scope world | cabang peran bank dan skrining CV di cerita (anggaran 90 s untuk KYC + selisih KYB) | `km-gudang` (fallback sampai siap), `km-lokasi-usaha` | 158,2 (bank-mitra EN) |
| Rapor Usaha | `rapor-usaha-modal` · 85 s | "Foto tempat usaha" di laci bank (lazy) dengan chip EXIF dan status cocok/tidak dengan KYB Kenal Mitra; uiStore dan penghitung "sejak sesi dimulai" per scope; crossfade tab | KTP spesimen di Rapor Usaha (cek identitas milik Kenal Mitra); langkah tax.ready di cerita (durasi) | `ru-tempat-usaha` | 172,6 (EN) |
| Pantau Merek | `pantau-merek-banjir` · 90 s | handle pelanggan disamarkan di semua tempat (aliran, ulasan, kutipan klaster, lembar balasan massal, konteks AI, draf: "Kak @xx***NN"); ±1 dari 5 ulasan pengiriman/kualitas membawa foto pelanggan (Reviews lazy) | nama platform marketplace/peta (keputusan Tahap 11: tetap generik); `pm-ulasan-pesanan` tidak dipakai (kotak makanan, toko ini menjual barang rumah tangga/banjir) | `pm-ulasan-kemasan-rusak`, `pm-ulasan-produk` | 166,8 (pemilik-toko EN) |
| Sinyal Pasar | `sinyal-pasar-banjir` · 85 s | "Bukti survei lapangan" di laci harga (lazy): foto lapak per komoditas, chip EXIF waktu + pasar; ui store direset saat masuk/keluar cerita | tidak ada baris §8.3 sendiri; UI first load tambahan tidak ditambah (pemilik-toko dekat batas) | `sp-pasar-lapak`, `sp-pasar-cabai`, `sp-pasar-beras` | 176,1 (pemilik-toko EN; di atas target 175, di bawah batas 180) |
| Indeks Ekonomi | `indeks-ekonomi-banjir` · 85 s | cerita yang jelas (§8.3); foto panen tertunda di laci kecamatan saat siaga banjir (lazy); glide peringkat dari token | time-lapse 12 bulan (lambat, peta sudah tampil); tampilan Bappeda/Dinkop di cerita (persona Bupati) | `ie-panen-padi` (fallback sampai siap) | 167,7 (kepala-daerah EN); bappeda EN 166,4 (sekali 174,1, waktu chunk mesin) |
| TenderPilot | `tenderpilot-darurat` · 85 s | baris sumber di bawah judul tender; "Lihat pengumuman" (`Notice.tsx`, lazy): halaman vektor bergaya pindaian dari tender world, PPK hanya jabatan, tanpa lambang/stempel, SPESIMEN · SIMULASI; "Siapkan lewat Pajak Beres" untuk syarat pajak yang kurang; draf dan stagger per scope world; motion ke token | tinggi skeleton sesuai isi (belum diukur); tautan modal kerja ke Rapor Usaha (klaim produk baru); gauge masih menganimasi stroke-dasharray (sudah token, belum ditulis ulang) | — | 158,6 (EN) |
| GAMADA Inti | `inti-jejak` · 75 s | panel "Integritas jejak audit": rantai sidik FNV-1a, verifikasi "Utuh N dari N", berlabel simulasi; tombol cepat "Coba lihat sebagai" (bank/pemilik toko/kepala daerah); crossfade modul | tinggi skeleton; catatan residensi/retensi data (klaim yang tidak ditunjukkan demo) | — | 157,8 (EN) |

Home JS 253,59 KB (batas 253,6). `/tur` 86,9 KB, EN 94,5; `/tur/7` 89,8 KB.

### 10.2 Handoff yang diterapkan integrator
- `tests/e2e/tahap13/story-kit.spec.ts`: semua produk kini punya cerita, jadi cek "tanpa tombol" pindah ke panggung tur (`/tur/2`, `mode="tour"`), plus Meja Pimpinan kini harus menampilkan tombol.
- `shell/DemoShell.tsx`: toast yang muncul di satu scope world (catatan rantai dari cerita) ditutup saat scope berganti, sehingga tidak menutupi tombol × dock di 375 atau sandbox pengunjung.
- `docs/ExtractPanel.tsx`: baris field juga bereaksi pada klik (bukan hanya hover/fokus).
- `docs/samples/letters.ts`: bagian tengah stempel sampel kit selalu "SPESIMEN" (tidak ada nama instansi berbentuk stempel asli); menutupi tur dan pemakai lain.
- Dicoba lalu dibatalkan: memindah `DEMO_MOTION` ke modul khusus demo. Home turun ke 252,97 KB, tetapi setiap demo naik ±0,5 KB (budget menghitung di luar home) dan Radar Isu EN menjadi 175,4 (> 175). `DEMO_MOTION` tetap di `motion.ts`.
- Uji (tanpa melemahkan): `tahap13/helpers.ts` `worldSig` mengurutkan kunci `meta.seq` (modul world yang dimuat belakangan menaruh penghitungnya di posisi lain; nilainya tetap harus sama: Siaga 375 gagal hanya karena urutan kunci). `pajak-beres-story.spec.ts`: tombol `review-done` hanya hidup sesaat pada rate 3, jadi kemunculannya dicatat MutationObserver lalu diperiksa setelah cerita selesai (sebelumnya polling yang bisa terlewat); tes `?cerita=1` tidak memanggil `attach()` karena reload sesudahnya membuang modul yang dimuat (seperti versi lajur sebelum `attach()` ditambahkan).
- `tenderpilot/PriceCard.tsx`: chip "−3% / Saran / +3%" menjadi `radiogroup` + `role="radio"` `aria-checked` (pilihan eksklusif). Crawl no-dead-controls TenderPilot gagal (regresi bagian 2, hijau di HEAD): chip yang sudah terpilih terbaca sebagai tombol mati; opsi radio yang tercentang memang dikecualikan crawler.
- `motion-tokens.css` tidak perlu dibangkitkan ulang: lajur tidak mengubah `CSS_MOTION` (selftest 15 properti cocok).

### 10.3 Gerbang bagian 2 (22 Nov)
`npx tsc -b` bersih; selftest world (2969), radar (553), peta Radar (76), motion-css (15 properti), foto (lewat world), ui lolos; `server/ai-proxy` `npm test` 143 lolos; `node tools/gate-t10.mjs` PASS; grep byte kontrol kosong; tidak ada `test.only`; `npm run build` (base bawaan) lolos; `tools/budget.mjs` seperti §10.1; 0 permintaan `/media/` di 18 demo × 1440/375 pada first load. E2E: `tests/e2e/tahap13/*` 73/73 (setelah perbaikan §10.2); suite penuh 838 tes, 833 lolos pada jalan pertama (2 worker). Lima yang gagal: crawl TenderPilot (diperbaiki, 16/16 spec TenderPilot + a11y/targets hijau), crawl Juara Jualan "Tugaskan coaching" (gagal juga sendirian DAN di HEAD eaf5547 di worktree terpisah: bukan regresi; dialog lazy kadang belum terpasang saat crawler menekan Escape), dan 3 INP@390 (awas-belanja, cek-berkas, pantau-merek). INP@390 dibandingkan dengan HEAD dalam kondisi sama: HEAD gagal pantau-merek 3/3, pohon ini lolos pantau-merek 3/3 tetapi gagal meja-pimpinan 1 dan indeks-ekonomi 2 pada jalan berikutnya; sendirian (1 worker) pohon ini lolos 6/6 untuk keduanya, HEAD gagal meja 1/3 (256 ms). Kesimpulan: noise throttle mesin, tanpa regresi yang konsisten. `selftest recorder` Naskah Pintar gagal di HEAD juga (`import.meta.env` di tsx), di luar daftar gerbang.

### 10.4 Catatan untuk bagian 3 (verifikasi + skor persona)
- **Ekosistem yang dimuat cerita:** cerita yang memicu `flood.alert` atau mengganti peran ke sisi Usaha Pintar/Pasar Daerah memuat modul world itu; patch boot-nya (tabel ext bersemai, `seq.marketOps`) lalu juga berlaku pada world pengunjung setelah pulih. Tidak ada event cerita yang bocor (event dan audit sama), tetapi `meta.seq` berbeda. Spec cerita memuat kedua ekosistem (`__gamada.ensure`) sebelum tanda tangan "sebelum". Ini perilaku pemuatan platform yang sama dengan membuka produk itu; perbaikan di kit (pramuat modul cerita sebelum snapshot, atau tanda tangan tanpa tabel ext) bisa dipertimbangkan, belum dikerjakan.
- **State UI modul produk:** store/Map tingkat modul tidak direset kit saat cerita masuk/pulih. Naskah Pintar, Kenal Mitra, Rapor Usaha, Sinyal Pasar, Pantau Merek, TenderPilot, Inti, Toko Autopilot sudah memisahkannya per `world.scope()`. Produk baru wajib melakukan hal sama (aturan §1.4).
- **Selector portal:** `findHook` mencari di `.dk-shell` lalu `[role="dialog"] <sel>`. Selector cerita untuk isi dialog harus menunjuk elemen DI DALAM dialog; selector yang diawali `[role="dialog"]` atau kelas leluhur dialog (mis. className Drawer) tidak pernah cocok.
- **Ukuran ketat:** Radar Isu EN 174,9 (batas 175), home 253,59 (batas 253,6), Sinyal Pasar pemilik-toko EN 176,1, Cek Berkas dinsos EN 177,3, Meja Pimpinan kepala-opd EN 175,3 (ketiganya di atas target 175, di bawah batas 180). Tambahan apa pun di first load butuh pemangkasan dulu. Peran dinsos, kepala-opd, naskah kepala-daerah, awas inspektorat belum ada di `ROLE_LANDINGS`.
- **Foto yang diminta lajur:** `sg-cctv-sungai-normal-{bandung,padang}` (kini jatuh ke sketsa SVG), `pm-ulasan-paket` (paket utuh di teras, tanpa teks/logo) atau `pm-ulasan-pesanan` dipakai untuk toko makanan. Masih fallback SVG: `tk-produk-kopi`, `kl-terpal`, `sp-pasar-beras`, `km-gudang`, `pm-ulasan-produk`, `ie-panen-padi` (bila belum selesai dibuat).
- **Durasi 1×:** belum ada lajur yang mengukur cerita pada 1× dengan jam; skor persona sebaiknya menonton minimal satu cerita per kelompok pada 1×.
- **Belum dikerjakan (di luar file lajur):** transisi rute `/demo/:slug` dan `/tur` tanpa lompatan chrome (`PageCurtain`/`RootLayout`); tinggi skeleton yang cocok (`.dk-shell-skel`, kit `Skeleton`).
- **Uji sensitif beban:** crawl no-dead-controls Juara Jualan (`tests/e2e/tahap3/juara-jualan.spec.ts`, "Tugaskan coaching": kini gagal juga sendirian dan di HEAD; perlu ditelusuri di bagian 3, kemungkinan Escape tiba sebelum dialog lazy mendaftar ke tumpukan overlay); INP@390 dipengaruhi throttle mesin.

## 11. Bagian 3 · putaran perbaikan (integrator FRI, 22 Nov 2026)

Lajur FR-up dan FR-pd memperbaiki temuan persona di file produknya; integrator menerapkan handoff file bersama:
- **Tender (world/up):** setiap templat tender punya instansi penerbit tetap (`TENDER_TPL[].opd`: RTLH → Disperkim, Posyandu → Dinkes, renovasi sekolah → Disdik, Linmas → Satpol PP, pipa air → PUPR, ATK → Kecamatan, dst.); tarikan rng tetap sama. Di kota, judul "Desa" menjadi "Kelurahan" (`kotaTitle`), juga alamat profil dan pelanggan pra-pesan. NIB/NPWP spesimen toko berbeda per daerah (Bojonegoro tetap).
- **Banjir (engine, lazy):** faktor permintaan per jenis barang (`FLOOD_DEMAND_BY_TAG`: karung pasir ×4,4 = +340 %, terpal ×3,2, pompa ×2,6); payload `stock.forecastChanged.factors`; banner memakai faktor tertinggi.
- **Toast rantai:** toast PO menjelaskan pra-pesan WA yang dipicunya ("Pra-pesan pelanggan masuk lewat WA untuk stok PO …"); beberapa `ledger.reviewed` berturut-turut menjadi satu toast yang diperbarui.
- **Kenal Mitra:** gambar KTP di KYC mencetak NIK tersamar (`352211 271179 ••••`), sampel bersama tidak diubah (Cek Berkas tetap menampilkan NIK utuh sebagai bukti konsistensi).
- **Pantau Merek:** unggahan berbahasa Inggris di aliran ID diberi tag penjelasan.
- **Mode Cerita:** "Ambil alih" memunculkan toast "Anda kembali ke sandbox sendiri …" (lewat `useShellOptional().toast`, tanpa tambahan first load).
- **Sinyal Pasar:** status "Perlu dipantau" untuk pasangan ≥ 5 % di atas pola musiman dan ≥ 10 % naik sepekan (belum anomali); KPI "Pelanggan UMKM" menghitung langganan toko skenario walau modul Usaha Pintar belum dimuat (tidak lagi 198 → 199 setelah cerita).
- **Jejak AI:** jawaban di dunia cerita hanya disimpan di memori dan hanya tampil selama cerita (Inti "Agen berjalan (sesi ini)" tidak naik setelah cerita).
- **Rapor Usaha EN:** label pembanding memakai nama jenis usaha berbahasa Inggris.

Tidak dikerjakan: skor toko yang sama di semua daerah (butuh ±50 B di generator first load, Radar Isu EN sudah 174,96 dari batas 175); +10 per baris jurnal (dipatok tes 710 → 740); jam dunia selama cerita (semua node jejak Inti 07.00); toast menumpuk/dock menutupi grafik; Laporan Pajak Beres untuk persona BPR; peran pemilik Juara Jualan; ch14 tur (angka tur dibaca dari state tur, tidak ditemukan angka tetap).

Ukuran setelah putaran ini: Radar Isu EN 179.164 B (174,96 KB), home 259.683 B (253,60 KB, batas 253,6 = 259.686 B: sisa 3 B), Sinyal Pasar pemilik-toko EN 176,7.

## 12. Bagian 3 · gerbang akhir (FIN, 23 Nov 2026)

- **Runner (`story/runner.ts`):** sebelum snapshot, runner menunggu antrean kejadian alami kosong (`naturalBacklog() === 0`, maks. ±3 s, pola yang sama dengan `jumpTo`). Di halaman lambat, jam pengunjung bisa sudah melewati menit yang kejadiannya belum diputar; tanpa tunggu ini, menit itu diputar ke world pengunjung setelah pulih (`meta.seq` bergeser). `ctx.fallback` diabaikan setelah run dihentikan (Ambil alih/×), sehingga `find()` yang terputus tidak lagi mencatat fallback sesudah `end:takeover`.
- **Uji:** `awas-belanja-story.spec.ts` uji dokumen HPS menunggu header (count-up) sama dengan HPS di world sebelum membacanya.
- Laporan: `docs/build/tahap13-laporan.md`; screenshot: `docs/shots/demo/tahap-13/`.

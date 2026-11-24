# Tahap 14: kontrak lajur (region pack Provinsi DIY, helper pemerintahan/istilah wilayah, pack stub, kepemilikan file)

Acuan: spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md` §9 (9.1–9.3), §11, §12; rencana `docs/build/tahap14-plan.md` (keputusan §D #35–41 mengikat); catatan risiko `docs/build/tahap9-16-rencana.md` ("**T14**"). Ditulis oleh agen kontrak (CON) WF 14 pada Sen 23 Nov 2026, basis HEAD 1367e1d. Semua antarmuka di bawah **sudah ada di kode dan lolos `tsc -b`**. Lajur mengisi implementasinya tanpa mengubah bentuk publiknya. Bila sebuah lajur butuh perubahan bentuk, catat di handoff, jangan ubah sendiri file bersama atau file milik lajur lain.

## 0. Ringkas

| Bagian | File | Status setelah kontrak |
|---|---|---|
| Skema `provinsi` | `src/demo-kit/region/types.ts` | `type: 'provinsi'`, `nameEn`, `kabupaten[]`, `terms`, `kecamatan[].kabupatenId`, `opd[].level`, `scenario.lahar`, landmark `gunung`/`bandara`/`pantai`, `RegionGeo.kabupaten`, `hazards.lahar`. Pack lama valid tanpa perubahan. |
| Registry | `src/demo-kit/region/regions.ts` | entri `diy` (bukan default; `DEFAULT_REGION_ID` tetap `bojonegoro`) |
| Validator | `tools/region/validate.mjs` | invarian provinsi, kode Kemendagri multi-kabupaten, batas ukuran khusus provinsi, cek lahar |
| Loader/wire/topo | `region/loader.ts`, `wire.ts`, `topo.ts` | field baru ikut lewat apa adanya (round trip `pack.min.json`/`geo.min.json` dicek validate). Helper teks dipindah dari loader (lihat §6). |
| Helper pemerintahan + istilah | `src/demo-kit/region/gov.ts` (baru) | `govShort`, `govLong`, `headTitle`, `OPD_HEAD`, `leaderDesk`, `sentToDesk`, `areaOf`, `kabupatenOf`, `unitTerms`, `kecamatanWord/Head`, `desaWord/Head`, `isProvince` |
| Label picker | `src/demo-kit/i18n/index.ts` | `regionLabel` mandiri + `REGION_TYPE_LABEL`, `provinceLabel` |
| Pack stub `diy` | `src/demo-kit/region/packs/diy/*`, generator `tools/region/stub-diy.mjs` | valid; 5 kab/kota, 19 kapanewon/kemantren, 60 kalurahan/kelurahan, geometri placeholder berlabel. Lajur B menggantinya. |
| Alert lahar | `src/demo-kit/world/types.ts` | `Alert.variant?: 'lahar'` (opsional, tanpa byte runtime) |
| Selftest | `world/__tests__/region.selftest.ts` (`runGovSelftest`), `world.selftest.ts` | `REGION=diy` didukung; lulus untuk keempat region |
| Alat ukur | `tools/chunk-diff.mjs` (baru) | gzip -9 per chunk: `dist/` vs build privat |

## 1. Hasil uji kontrak (CON, 23 Nov)
- `npx tsc -b` bersih.
- `node tools/region/validate.mjs`: 4 pack lulus. bandung, bojonegoro, padang ukurannya identik dengan HEAD. diy (stub): pack.min 8,9 KB gz, geo.min 1,2, desa.min 1,1.
- Uji negatif validator pada salinan sementara: id kecamatan tanpa prefiks, kode Kemendagri di luar kabupatennya, `kabupatenId` tak dikenal, gunung lahar bukan `gunung`. Semua tertangkap.
- `world.selftest`: Bojonegoro 2989/0, Bandung 2971/0, Padang 2971/0, **`REGION=diy` 3118/0**.
- `node tools/gate-t10.mjs`: PASS. grep byte kontrol: kosong.
- Dev server privat (5291, sudah dimatikan): `/demo/sapa-warga?region=diy`, `meja-pimpinan`, `siaga-wilayah`, `cek-berkas&lang=en`, `/tur?region=diy` tampil; 0 error console; zod dev-check pack diy lolos di browser; picker menunjukkan "DIY".
- Build privat (`.shots/t14-con/dist`, sudah dihapus) dibandingkan `dist/` HEAD, gzip -9 per chunk:
  - `demo-core` −823 B
  - `regions` +95 B (entri diy + 3 URL pack)
  - `layers` +59 B (3 jenis landmark; hanya demo peta)
  - Bersih **−728 B di first load setiap demo**.
  - `region.js` (lab, lazy) +859 B, `mini-pack` (lab, lazy) +127 B.
  - Home: 0 B (`SITE_COUNTS.regions` 3 → 4, jumlah byte sama).

## 2. Skema dan invarian (`region/types.ts`, ditegakkan `validate.mjs`)

```ts
type: 'kabupaten' | 'kota' | 'provinsi'
nameEn?: string                       // "Special Region of Yogyakarta" (EN name when "<shortName> <type>" is wrong)
kabupaten?: Kabupaten[]               // ONLY and ALWAYS in a provinsi pack, Kemendagri order
terms?: UnitTerms                     // optional, non-provinsi packs (absent = kecamatan/desa)
kecamatan[i].kabupatenId?: string     // required in provinsi, forbidden elsewhere
opd[i].level?: 'provinsi' | 'kabupaten'
scenario.lahar?: { riverIds: string[]; volcanoLandmarkId: string }
LandmarkKind += 'gunung' | 'bandara' | 'pantai'
RegionGeo.kabupaten?: FeatureCollection          // provinsi only; properties.id = Kabupaten.id
RegionGeo.hazards.lahar?: FeatureCollection      // properties: id, riverId, name, level, derived: true, note "… bukan peta resmi"

Kabupaten  = { id, name: "Kabupaten Sleman", shortName: "Sleman", kind: 'kabupaten'|'kota', kemendagri: "34.04", terms: UnitTerms, centroid? }
UnitTerms  = { kecamatan: 'kecamatan'|'kapanewon'|'kemantren', desa: 'desa'|'kalurahan' }
```

Invarian provinsi (error di validate):
1. **Id kecamatan:** selalu `${kabupatenId}-${slug(name)}`, unik se-pack. Contoh: `bantul-jetis` dan `yogyakarta-jetis`, jadi "Jetis" ganda aman. Id desa tetap `${kecamatanId}-${slug(name)}` (aturan wire.ts). Nama kecamatan yang sama dengan nama kabupaten (`bantul-bantul`, `gunungkidul-wonosari`) sah.
2. **Kode Kemendagri:** kode kecamatan `34.xx.yy` berada di dalam kode kabupatennya. Kode kabupaten unik dan satu provinsi. Aturan lama "satu kabupaten" tetap berlaku untuk pack non-provinsi.
3. **Kabupaten:** minimal 2 kabupaten. Setiap kabupaten punya ≥ 1 kecamatan. Kabupaten `kind: 'kota'` hanya berisi `kind: 'kelurahan'`. Bila `geo.kabupaten` ada, fiturnya tepat satu per kabupaten. Bila tidak ada, hanya warning.
4. **`kind` desa tetap status hukum** (`desa`/`kelurahan`). Kalurahan di 4 kabupaten DIY = `kind: 'desa'` + `terms.desa: 'kalurahan'`. Jadi `wire.ts`, world, dan semua cabang "Desa X/Kelurahan X" tetap jalan. Kata tampilan diambil dari `gov.ts`.
5. **Lahar:**
   - setiap `scenario.lahar.riverIds` ada di `rivers`;
   - `volcanoLandmarkId` adalah landmark `gunung`;
   - setiap fitur `hazards.lahar` punya `riverId` dari daftar itu, `derived: true`, dan note "bukan peta resmi";
   - wajib ada source layer `hazards.lahar`.
6. **Scenario:** `meetingKecamatanId`/`embankmentDesaId` harus ada (cek baru, berlaku untuk semua pack; pack lama lolos).
7. **`kabupaten[]`/`kabupatenId`/`geo.kabupaten` di pack non-provinsi = error.**

**Lahar dingin (keputusan #35)** adalah varian banjir, bukan jenis bahaya baru:
- `Alert.kind` tetap `'banjir'`, dengan `variant: 'lahar'` dan `riverId` ∈ `scenario.lahar.riverIds`.
- Lajur E membuat alert ini di world. Lajur D menggambar `geo.hazards.lahar` dan menandai alert ber-`variant`.

## 3. Helper (`src/demo-kit/region/gov.ts`), ID + EN, judul jabatan saja

Tanpa import runtime. Tidak masuk `demo-core`, jadi demo hanya membayar fungsi yang dipanggilnya (tree-shaken). Masukan: `RegionPack`, baris `REGIONS`, atau `areaOf(...)`.

| Fungsi | Bojonegoro (kabupaten) | Bandung/Padang (kota) | DIY (provinsi) |
|---|---|---|---|
| `govShort(r)` | Pemkab Bojonegoro / Bojonegoro Regency Government | Pemkot Bandung / Bandung City Government | Pemda DIY / DIY Regional Government |
| `govLong(r)` (kop surat; pemanggil meng-uppercase) | Pemerintah Kabupaten Bojonegoro | Pemerintah Kota Bandung | Pemerintah Daerah Daerah Istimewa Yogyakarta / Government of the Special Region of Yogyakarta |
| `headTitle(r)`: penanda tangan, pemberi persetujuan, penerima briefing | Bupati / Regent | Wali Kota / Mayor | **Sekda DIY / DIY Regional Secretary** |
| `OPD_HEAD` (persetujuan tingkat dinas di DIY) | | | Kepala OPD / Head of agency |
| `leaderDesk(r)` | meja Bupati / the Regent's desk | meja Wali Kota / the Mayor's desk | **meja Gubernur / the Governor's desk** |
| `sentToDesk(r)` | Dikirim ke meja Bupati | Dikirim ke meja Wali Kota | **Dikirim ke meja Gubernur / Sent to the Governor's desk** |
| `areaOf(pack, kecId)`: kab/kota penerbit dokumen lokal (KTP, KK, NIB) | pack | pack | kabupaten/kota unit itu, mis. `{ name: 'Kabupaten Sleman', shortName: 'Sleman', type: 'kabupaten' }`. Lalu `govShort(areaOf(..))` → Pemkab Sleman, `headTitle(areaOf(..))` → Bupati. |
| `kabupatenOf(pack, kecId)` | undefined | undefined | `Kabupaten` |
| `kecamatanWord` / `kecamatanHead` | Kecamatan / Camat | Kecamatan / Camat | Kapanewon / Panewu (4 kabupaten); Kemantren / Mantri Pamong Praja (Kota Yogyakarta) |
| `desaWord(p, kecId, kind)` / `desaHead` | Desa / Kepala Desa; Kelurahan / Lurah | Kelurahan / Lurah | Kalurahan / Lurah; Kelurahan / Lurah |
| `unitTerms`, `isProvince` | | | |

Aturan pakai:
- **"Pemkab" literal tidak boleh ada lagi di teks UI/world.** Gunakan `govShort(pack)`. Di world gunakan `currentRegion()` (pack penuh). `RegionRef` world tidak membawa `type`, dan sengaja tidak diubah supaya JSON world pack lama tetap byte-identik.
- Kata wilayah: ID diawali huruf besar. Di tengah kalimat ID pakai `.toLowerCase()`. EN memakai istilah lokal apa adanya (Kapanewon, Panewu, Lurah), kecuali kecamatan/desa umum (District, Village).
- **Helper baru jangan ditambahkan ke `gov.ts`** (file bersama). Taruh helper lokal di file lajur sendiri, atau minta integrator.
- `regionLabel(entry, lang)` (`demo-kit/i18n`): DIY tampil "Daerah Istimewa Yogyakarta" dengan sub "Provinsi · DIY". EN: "Special Region of Yogyakarta", sub "Province · DIY".
- `regionText` sekarang di `region/text.ts`, khusus lab. **Jangan** impor dari kode demo.

## 4. Pack stub `diy` dan id stabil (lajur B wajib mempertahankannya)

Stub dibuat `node tools/region/stub-diy.mjs`. Semua isinya placeholder berlabel:
- "geometri placeholder (kotak …), bukan batas resmi";
- kode Kemendagri per kapanewon belum diverifikasi;
- angka simulasi;
- contoh ngoko/krama.

Stub cukup untuk lajur C/D/E bekerja sekarang. Pack nyata dari B (`fetch-diy.mjs` + `build-diy.mjs`, HDX COD-AB ID3401–3404, ID3471, OSM) **mengganti** isinya. Setelah itu B **menghapus `tools/region/stub-diy.mjs`**.

Id berikut dipakai lajur lain dan **harus tetap sama** di pack nyata. Bila ejaan HDX berbeda, B memetakan ejaannya, tetapi id dan nama tampilan mengikuti ejaan umum ("Gunungkidul", "Gedongtengen"):

| Jenis | Id |
|---|---|
| kabupaten | `kulon-progo` (34.01), `bantul` (34.02), `gunungkidul` (34.03), `sleman` (34.04), `yogyakarta` (34.71, kind `kota`) |
| terms | 4 kabupaten `{ kecamatan: 'kapanewon', desa: 'kalurahan' }`; `yogyakarta` `{ kecamatan: 'kemantren', desa: 'desa' }` (semua unitnya kelurahan) |
| kecamatan | `yogyakarta-jetis`, `yogyakarta-gondokusuman`, `yogyakarta-danurejan`, `yogyakarta-gondomanan`, `yogyakarta-gedongtengen`, `sleman-cangkringan`, `sleman-pakem`, `sleman-ngaglik`, `sleman-mlati`, `sleman-depok`, `bantul-jetis`, `bantul-bantul`, `bantul-kretek`, `kulon-progo-kokap`, `kulon-progo-wates`, `kulon-progo-temon`, `gunungkidul-wonosari`, `gunungkidul-semanu`, `gunungkidul-tepus` (pack nyata: 78, semua dengan prefiks) |
| desa | `yogyakarta-jetis-cokrodiningratan`, `yogyakarta-gondokusuman-terban`, `yogyakarta-gondomanan-ngupasan`, `sleman-cangkringan-glagaharjo`, `sleman-cangkringan-kepuharjo`, `sleman-pakem-hargobinangun`, `kulon-progo-kokap-hargowilis` |
| sungai | `kali-code`, `kali-gendol`, `kali-boyong`, `kali-opak`, `kali-progo`, `kali-winongo`, `kali-gajah-wong`, `kali-oyo` |
| landmark | `gunung-merapi` (gunung), `waduk-sermo` (bendungan), `kompleks-kepatihan` (kantor), `rsup-dr-sardjito` (rs), `bandara-yia` (bandara), `pantai-parangtritis`, `pantai-glagah`, `pantai-indrayanti` (pantai) |
| pasar | `pasar-beringharjo`, `pasar-kranggan`, `pasar-bantul`, `pasar-argosari`, `pasar-wates`, `pasar-sleman` |
| scenario | `floodRiverId: 'kali-code'`, `damLandmarkId: 'waduk-sermo'`, `floodKecamatanIds: ['yogyakarta-jetis','yogyakarta-gondokusuman','yogyakarta-danurejan']`, `shopMarketId: 'pasar-beringharjo'`, `meetingKecamatanId: 'yogyakarta-jetis'`, `embankmentDesaId: 'yogyakarta-jetis-cokrodiningratan'`, `lahar: { riverIds: ['kali-gendol','kali-boyong','kali-code'], volcanoLandmarkId: 'gunung-merapi' }` |
| opd (level) | provinsi: `bpbd` (BPBD DIY), `bappeda`, `inspektorat`, `pupr` (PUPESDM), `dinsos`, `dinkes`, `disdik`, `dlh` (DLHK), `dishub`, `diskominfo`, `disperindag`, `diskopumkm`, `distan` (DPKP), `satpolpp`, `ukpbj` (Biro PBJ). kabupaten: `disdukcapil`, `dpmptsp`, `bapenda` (BKAD), `perumda-am` (PDAM), `kecamatan` (Kapanewon/Kemantren). Layanan adminduk/perizinan memakai OPD level `kabupaten` (keputusan #38). |

Lajur C/D/E **membaca nama lewat id dari pack** (`floodAnchor`, `pack.landmarks.find(...)`), tidak menulis nama tempat DIY secara literal di kode bersama. Teks skenario khusus DIY (lajur E) boleh menyebut Merapi, Gendol, Sermo, Beringharjo, tetapi tetap mengambil nama dari pack bila tersedia.

Yang wajib B kirim di pack nyata:
- 5 kab/kota, 78 kapanewon/kemantren (kode Kemendagri terverifikasi dan dicek di build, seperti Bojonegoro), ±438 kalurahan/kelurahan;
- `geo.kabupaten` (dissolve dari kecamatan supaya arc dipakai bersama) dan `hazards.lahar` turunan berlabel;
- `hazards.drought` Gunungkidul bila sempat;
- sources HDX (CC BY-IGO) dan OSM (ODbL);
- `content/diy.mjs`: sapaan dan ≥ 12 template ngoko/krama berlabel "contoh" dengan ID+EN. Tanpa gempa/tsunami.
- `data/sim-diy.mjs` berlabel simulasi;
- bagian `diy` di `packs/README.md` (sekalian koreksi: `REGIONS` kini ada di `region/regions.ts`, bukan `loader.ts`).

## 5. Aturan kejujuran (tegas)
- **Gubernur DIY adalah orang nyata.**
  - Tidak boleh ada kutipan, pernyataan, keputusan, tanda tangan, foto, sapaan, atau "arahan Gubernur" atas nama beliau.
  - Satu-satunya pemakaian jabatan itu adalah tujuan kiriman: "dikirim ke meja Gubernur" (`sentToDesk`/`leaderDesk`).
  - Persetujuan, tanda tangan, disposisi, dan briefing di DIY → `headTitle` (Sekda DIY) atau `OPD_HEAD` (Kepala OPD). Keduanya jabatan saja, tanpa nama.
  - Selftest `runGovSelftest` menjaga bahwa helper peran tidak pernah memuat "Gubernur/Governor/Sultan".
- **Pejabat nyata lain** (bupati, wali kota, sekda, panewu, lurah, kepala dinas) hanya ditulis sebagai jabatan, tanpa nama.
- **Instansi nyata hanya sebagai unit** (BPBD DIY, Dinkes DIY, BPPTKG). Tidak ada data, angka, kutipan, atau rilis palsu yang diatribusikan kepada mereka. Data sensor dan status Merapi/lahar = simulasi berlabel. Kalimat seperti "menurut BPPTKG …" dengan angka karangan dilarang.
- **Hoaks** ("Waduk Sermo jebol", "Merapi erupsi besar, segera mengungsi"): kartu dan pratinjau simulasi ber-watermark SIMULASI. Akun fiktif yang netral, tidak meniru media atau akun nyata. Tidak boleh handle outlet nyata, dan tidak boleh pola handle resmi (`@humas…diy`, `@bpbddiy` dst.).
- **Geodata nyata hanya** HDX COD-AB (CC BY-IGO) dan OSM (ODbL), dengan atribusi. Selebihnya simulasi berlabel. Zona banjir/lahar turunan berlabel "bukan peta resmi".
- **Bahasa:** contoh ngoko/krama berlabel "contoh" (tidak ada penutur asli, keputusan #40). Tidak ada skenario gempa/tsunami (#41). DIY bukan default di halaman mana pun.
- **Header dan User-Agent HTTP** (fetch HDX/Overpass) memakai nama klien generik, tanpa nama atau email.

## 6. Ukuran (ketat)
- Batas: setiap demo ≤ 180 KB gzip (target 175) **di keempat region**; Radar Isu ≤ 175; home JS ≤ 253,6 KB (259.686 B); perf home turun ≤ 5%.
- **Sumbangan CON ke ruang gerak:** `regionText` beserta tabel kategori, bahasa, provinsi dan formatter pindah dari `loader.ts` (grup `demo-core`) ke `region/text.ts` (lab saja). `regionLabel` kini mandiri. Hasilnya `demo-core` −823 B. Dikurangi biaya entri DIY (+95 B `regions`) dan landmark baru (+59 B, peta saja), **setiap demo −728 B di first load**. Radar Isu (Bojonegoro, EN) kira-kira 174,25 KB, sisa ±767 B. **Ruang ini cadangan untuk pack DIY di first load Radar Isu dan Sapa Warga.** Lajur jangan menghabiskannya untuk fitur.
- **Pack DIY** masuk first load setiap demo:
  - `pack.min.json` wajib di semua demo;
  - `geo.min.json` di Meja Pimpinan dan Siaga Wilayah.
  - Batas validator khusus provinsi: pack.min 17,5 KB gz, geo.min 18, desa.min 40 (lazy). Di atas pack kab/kota terbesar (pack 15,4, geo 14,4), validator memberi **warning** dengan selisih byte.
  - **Target B: pack.min ≤ 15,4 KB gz, geo.min ≤ 14,4 KB gz** (sama dengan Bojonegoro). Caranya:
    - buang `code` BPS (opsional);
    - `mainSector` pendek;
    - landmark ≤ 30;
    - simplifikasi kecamatan lebih kasar (DIY 3.133 km² hampir seluas Bojonegoro, tetapi kecamatannya 78);
    - geometri kabupaten dari arc kecamatan.
  - Setiap byte di atas target dibayar dari cadangan ±767 B di atas, atau dipangkas integrator.
  - Ukuran terburuk saat ini (`.shots/budget.json`, HEAD): Meja Pimpinan Kepala OPD EN 179.568 B, termasuk pack + geo Bojonegoro 30.516 B. Sisa ke 180 KB (184.320 B) adalah 4.752 B + 728 B.
- **Kode khusus DIY wajib lazy.** Dimuat hanya bila `regionId === 'diy'` atau saat aksi pengguna, lewat `import()`. Ini berlaku untuk drill-down provinsi, lapisan lahar, teks skenario DIY, dan bab tur DIY. Tidak boleh ada tambahan eager di home, `demo-core`, atau chunk awal demo tanpa pemangkasan setara. Ukur dengan build privat lalu `node tools/chunk-diff.mjs dist/assets .shots/t14-<label>/dist/assets` (gzip -9 per chunk).
- `gov.ts` kecil. Bila dipakai di modul eager, ±0,2–0,5 KB per demo. Lebih baik dipanggil di modul yang sudah lazy (surat, briefing, ringkasan). Di Radar Isu: hanya di chunk lazy (`clarify-text.ts` dan sejenisnya).

## 7. Kepemilikan file

**File bersama: tidak diedit lajur mana pun** (perubahan hanya oleh integrator):
- `src/demos/registry.ts`, `vite.config.ts`, `playwright.config.ts`, `src/demo-kit/CONTRACTS.md`;
- `src/demo-kit/region/{types,regions,loader,wire,topo,anchor,gov,text}.ts`;
- `src/demo-kit/i18n/index.ts`, `src/demo-kit/shell/**`, `src/demo-kit/world/types.ts`;
- `src/lib/**`, `src/index.css`, `src-art/`, `tools/budget.mjs`, `tools/region/{validate,encode-geo}.mjs`, `tools/region/lib/**`;
- tes lama di `tests/e2e/tahap2..13/**`, termasuk `tahap7/regions.spec.ts` (REGION_IDS + `diy`) dan `tahap2/region-lang.spec.ts`.

| Lajur | Milik (boleh diedit) | Catatan |
|---|---|---|
| **B** pipeline dan pack | `tools/region/fetch-diy.mjs`, `tools/region/build-diy.mjs`, `tools/region/content/diy.mjs`, `tools/region/data/sim-diy.mjs`, `tools/region/stub-diy.mjs` (hapus setelah pack nyata jadi), `tools/region/.cache/diy/` (gitignore), `src/demo-kit/region/packs/diy/**`, `src/demo-kit/region/packs/README.md`, `tests/e2e/tahap14/b-*.spec.ts` | Pertahankan id §4. Fetch berjalan di latar dengan cache. Overpass/HDX gagal (502) → cadangan berlabel simulasi. |
| **C** hardcode dan istilah | `src/demo-kit/docs/**` (`nik.ts`: `BOJONEGORO_KEMENDAGRI` :27, `BOJONEGORO_NIK_REGIONS` :102 → berbasis pack/`areaOf`; `docs/index.ts`; `samples/{identity,letters,finance,house,cv-data,permits}.ts`; `extract.ts:34`; `Stamp.tsx`), `src/demo-kit/media/**` (`samples.ts:26` klip rapat "Camat" → `kecamatanHead`), `src/demo-kit/ai/**` (`live.ts:146` `groupBy` + `'kabupaten'`; fixture), `src/demo-kit/world/{texts.ts,scenario-texts.ts,session.ts,names.ts,labels.ts}` (`texts.ts:281` dan `scenario-texts.ts:37` "Pemkab" → `govShort`; `scenario-texts.ts:20` `@info.darurat.jatim` → handle fiktif netral tanpa provinsi; `session.ts:24` default → `DEFAULT_REGION_ID`), `src/demo-kit/sources/**`, `src/demo-kit/docs`-lab di `src/demo-kit/_showcase/{docs,frames}.tsx`, dan **setiap `src/demos/<slug>/**` kecuali `meja-pimpinan` dan `siaga-wilayah`**. Contoh: `cek-berkas/regional.ts` (`POST` + `'34': '55'`), `naskah-pintar/{model,scan,strings,scenario}.ts`, `awas-belanja/{model,scenario,strings}.ts`, `radar-isu/{clarify-text,sources}.ts`, `radar-isu/live/index.ts`, `indeks-ekonomi/strings.ts`, `sapa-warga/**`, `pajak-beres`, `kenal-mitra`. Tes: `tests/e2e/tahap14/c-*.spec.ts` | Kenal Mitra, Naskah Pintar, dan Pajak Beres perlu regionalisasi spesimen seperti Cek Berkas. Radar Live: `diy` tidak punya collector, jadi jatuh ke Simulasi tanpa error. Jangan sentuh `world/` selain 5 file yang disebut. |
| **D** UX provinsi | `src/demos/meja-pimpinan/**` (`strings.ts` `leaderTitle()`/`regionLabel()` → delegasi ke `gov.ts`; agregasi 5 kab/kota + drill-down lazy), `src/demos/siaga-wilayah/**` (lapisan lahar Gendol/Boyong/Code dari `geo.hazards.lahar`, alert `variant: 'lahar'`), `src/demo-kit/map/**` (`layers.ts`, `flood.ts`, `MapView`, batas `geo.kabupaten`), `src/demo-kit/_showcase/{map,region}.tsx`. Tes: `tests/e2e/tahap14/d-*.spec.ts` | Drill-down dan lahar dimuat hanya bila `isProvince(pack)` / `pack.scenario.lahar`. Map kit ikut ke semua demo peta, jadi tambahan eager harus nol. |
| **E** skenario dan tur | Skenario DIY di world sebagai **file baru** `src/demo-kit/world/diy/**` plus titik kait di `src/demo-kit/world/{seed.ts,flood-scenario.ts,satu-daerah.ts,story.ts,natural*.ts,engine*.ts,reducers*.ts,sd/**,inti/**,up/**,pd/**,__tests__/**}`; `src/demo-kit/tour/**` (pemilih region di opener, bab DIY: teks/fakta dari pack, narasi `narration.*` per region secara lazy); `src/content/tour.ts`; kartu tur DIY di situs (`src/routes/**`, `src/sections/**`, `src/content/**`; **bukan** di bundle home, jadi taruh di `/tur` atau `/ekosistem`). Tes: `tests/e2e/tahap14/tour-diy*.spec.ts`, `tests/e2e/tahap14/e-*.spec.ts` | Alur §9.3: hujan Merapi → peringatan lahar Gendol/Code (`Alert` banjir `variant: 'lahar'`) → foto warga bantaran Code via Sapa Warga → hoaks Sermo/Merapi → bantahan dengan data sensor simulasi → klarifikasi Humas → dampak Beringharjo/UMKM → `sentToDesk(pack)`. Pack lama tetap byte-identik di world (selftest). `WORLD.version` naik bila bentuk world berubah. |
| **Integrator** | semua file bersama di atas; `REGION_IDS` + `diy` di `tahap7/regions.spec.ts` (pilih opsi dengan "DIY": sub-baris picker "Provinsi · DIY"); `tahap2/region-lang.spec.ts`; `tests/e2e/tahap11/helpers.ts` REGIONS; `tools/budget.mjs` (+ `?region=diy`); `CONTRACTS.md` | Ukur ukuran dan perf, lalu pangkas bila perlu. |

Konflik world C↔E diselesaikan begini:
- C hanya boleh mengedit 5 file world yang disebut di tabel.
- E tidak mengedit kelima file itu. Varian teks DIY ditaruh E di `world/diy/*.ts`, lalu dipanggil dari konsumennya.
- Bila E perlu baris di `scenario-texts.ts`, E menitip lewat handoff ke integrator.

## 8. Tes dan alat per lajur
- **Mutex:** `node .shots/t13-2-lock.mjs acquire <label>` sebelum build/e2e/budget, lalu `release <label>` segera sesudahnya.
- **Playwright privat:** `.shots/t14-<label>/pw.config.ts`, salinan `playwright.config.ts` dengan:
  - `PORT` B 4291, C 4292, D 4293, E 4294;
  - `OUT` `.shots/t14-<label>/dist`;
  - `workers: 1`.
- **Setelah e2e:** `git restore docs/build/tahap7-inp.json docs/build/tahap7-a11y.json`.
- **Selftest:** `npx tsx src/demo-kit/world/__tests__/world.selftest.ts` dan `REGION=diy …` (juga bandung, padang). `node tools/region/validate.mjs`.
- **Gerbang:** `node tools/gate-t10.mjs` dan grep byte kontrol harus bersih.
- **INP@390** goyah karena throttle. Bandingkan dengan HEAD sebelum menyebutnya regresi.
- **Ukuran per chunk:** build privat (`npx vite build --outDir .shots/t14-<label>/dist --emptyOutDir`), lalu `node tools/chunk-diff.mjs dist/assets .shots/t14-<label>/dist/assets`. Jangan pernah membangun ke `dist/` (preview 4173 milik integrator).

## 9. Celah yang diketahui (handoff)
- `RegionRef` world tidak membawa `type`/`kabupatenId`. Pakai `currentRegion()` (pack) dan `kabupatenOf(pack, kecId)`.
- Selftest Tahap 7 "kota says Kelurahan" hanya untuk `type === 'kota'`. Untuk DIY, jaminannya ada di `runGovSelftest` ("no unit is called Kecamatan/Desa in DIY"). Teks yang benar-benar tampil (klip rapat, surat) wajib diuji lajur C/E.
- Contoh yang terlihat di dev (stub): Sapa Warga menulis "Kel. Cokrodiningratan, Kec. Jetis", padahal seharusnya "Kemantren Jetis". Ini tugas C (`kecamatanWord`).
- `meja-pimpinan/strings.ts` `leaderTitle(type)` masih memberi "Bupati" untuk `provinsi`. Tugas D, lewat `headTitle`.
- `CommandPalette` memakai `r.name` di kedua bahasa (sama seperti region lain).
- Pack stub tidak punya `roads`, `drought`, MPP, maupun kecamatan lengkap. Demo yang mencari kecamatan tertentu di luar daftar §4 harus jatuh ke fallback tanpa error.
- `tools/radar-regions.mjs` membaca **semua** folder pack. Bila dijalankan, `diy` ikut ke `regions.gen.ts` di server Radar Live. Ini milik C: jalankan hanya setelah pack nyata B ada, atau biarkan `diy` tanpa Live (fallback Simulasi). `src/demos/radar-isu/live/index.ts` masih mendaftar 3 region.

## Integrasi selesai (INT, Sen 23 Nov 2026)

Integrator WF 14. Belum ada yang di-commit. `dist/` adalah build default terakhir (base `/`), disajikan preview 4173.

### Yang masuk
- **Pack DIY nyata** dari lajur B (78 kapanewon/kemantren, 438 kalurahan/kelurahan, `geo.kabupaten`, lahar, kekeringan). Stub sudah tidak ada. Dua sapaan Basa Jawa di `content/diy.mjs` ditulis ulang supaya terbaca sebagai Basa Jawa oleh `detectLang` (sebelumnya 3/5); pack dibangun ulang dari cache (geo/desa identik, pack.min 15.728 B gz).
- **Perbaikan handoff:**
  - `validate.mjs`: `warn` kini fungsi (crash `warn is not a function` hilang).
  - `world/reactions.ts` `harvest→supply-signal`: di pack provinsi, pangsa dihitung dari kab/kota unit yang terdampak. Selftest `world.selftest` memanggil `setCurrentRegion(pack)` di bagian rantai (seperti store di browser). `REGION=diy` kini **3222/0** (sebelumnya 2 gagal C10).
  - `world/reducers.ts` + `world/types.ts`: `flood.alert` menerima dan menyimpan `variant: 'lahar'`. Judul bawaan tanpa "Kec." di pack provinsi.
  - `siaga-wilayah/Broadcast.tsx`: area draf dicocokkan per id lalu per nama, unit banjir skenario didahulukan (Jetis Bantul vs Kota Yogyakarta). `Alerts.tsx` mengirim id. Tur DIY lolos tanpa patch.
  - `pajak-beres/model.ts`: pemasok "luar daerah" pada nota tertulis "luar DIY" / "luar Bojonegoro" (tempat kini terlihat di layar pertama DIY).
  - `sapa-warga/model.ts`: aturan banjir mengenali "Kali X mundhak", "toya … mlebet", "lahar" (voice note Ibu Siti di DIY kini membuat aduan; story Sapa Warga DIY 0 fallback).
  - `meja-pimpinan/query.ts` + `server/ai-proxy/src/schemas.ts` + prompt Meja: `groupBy: 'kabupaten'` (aduan per kab/kota di pack provinsi; selainnya dibaca `'none'`). Paritas klien/server lolos.
  - `tools/radar-regions.mjs`: hanya menulis region yang ada di `RegionId` server (DIY tanpa collector, Radar Live DIY tetap jatuh ke Simulasi). `regions.gen.ts` identik dengan HEAD; `tsc` server bersih.
  - `vite.config.ts`: grup chunk `regions` (registry + URL pack). Tanpa ini URL pack terpisah ke chunk kecil `desa.min` dan home JS +12 B di atas batas.
- **Tes:** `diy` di `tahap7/regions.spec.ts` (18 × 4; nama pendek "DIY" dan nama kab/kota ikut dihitung; Naskah Pintar "Setujui sebagai Sekda DIY"), `tahap2/region-lang.spec.ts`, `tahap11/helpers.ts` REGIONS, `tahap11/radar-focus`, `tahap3/pajak-beres`. `tahap14/d-provinsi.spec.ts`: story Siaga DIY memuat modul eco sebelum tanda tangan (seperti tahap13); tes lahar kini juga memancarkan peringatan banjir biasa supaya kedua cabang benar-benar diuji. Baru: `tahap14/int-stories.spec.ts` (story Sapa Warga ID dan Radar Isu EN di DIY).
- **Alat dan dok:** `tools/budget.mjs` mengukur setiap demo di DIY ID + EN, peran di DIY EN, dan `/tur?region=diy`. `src/demo-kit/CONTRACTS.md` bagian Tahap 14. `packs/README.md` catatan pack provinsi.

### Gerbang
- `npx tsc -b` bersih; `tsc` server bersih. `npm run build` (validate 4 pack) lolos.
- World selftest: Bojonegoro 3081/0, Bandung 3063/0, Padang 3063/0, DIY 3222/0. Selftest radar 553/0, map 76/0, motion-css, ui, viz, region/diy/pd/photos/tour/up lolos.
- `npm --prefix server/ai-proxy test`: lolos semua (74/161/141/143). Tes AI klien (matcher, stream, fallback, structured-parity) lolos.
- `gate-t10` PASS. Grep byte kontrol kosong. Tidak ada `test.only`.
- E2E (config default):
  - `tahap14/*`: lolos semua (28 + 2 story baru).
  - Matriks region 18 × 4 + region-lang + radar + pajak-beres: lolos.
  - Tur Tahap 5 dan story Tahap 13 (Sapa, Siaga, Meja, Radar; Bojonegoro/Bandung/Padang): lolos. Satu kali Siaga 375 gagal saat 2 worker (fallback berantai, 1,9 menit), lalu lolos 3/3 sendirian.
  - **Suite penuh sekali: 901/910 lolos.** 9 yang gagal semuanya INP@390 (`tahap7/inp.spec.ts`). Dibandingkan dengan HEAD 794c4a4 dengan kondisi sama (worktree terpisah, 1 worker, hanya INP@390): sekarang 3 gagal/63, HEAD 3 gagal/63, skenario yang gagal berbeda-beda; p50 96 vs 88 ms, p90 168 vs 184 ms. Ini goyangan throttle, bukan regresi.
- Shell selftest (`shell.selftest.mjs`, terhadap 4173): 1 gagal, "1280 en /demo/indeks-ekonomi NAME CUT". Gagal yang sama di build HEAD, jadi bukan dari Tahap 14.
- `recorder.selftest.ts` (Naskah Pintar) crash `import.meta.env` di tsx. Sama di HEAD (sudah ada sebelumnya).

### Ukuran (gzip -9, `tools/budget.mjs`, build default; KB = 1024 B)
- **Home JS 259.684 B** (≤ 259.686, sisa 2 B).
- **Radar Isu:** ID 173,3 · EN 174,8 (179.018 B) · Bandung 172,3 · Padang EN 172,1 · DIY ID 173,2 · **DIY EN 174,8 (178.989 B)**. Semua ≤ 175 KB.
- **Setiap demo ≤ 180 KB di keempat region.** Yang terberat: Cek Berkas dinsos EN 178,7 (DIY EN 178,7), Meja Pimpinan Kepala OPD DIY EN 176,9, Sinyal Pasar pemilik toko EN 176,3, Meja Pimpinan DIY EN 175,1. Di atas target 175 tapi di bawah batas: Cek Berkas dinsos (sudah sebelumnya), Meja Kepala OPD EN 175,3 + DIY EN, Sinyal Pasar pemilik toko, Meja DIY EN.
- Per demo (ID / EN / Bandung / Padang EN / DIY / DIY EN): Sapa Warga 156,5/158,0/174,2/155,3/156,4/158,0 · Meja 171,9/173,5/166,6/163,4/173,6/175,1 · Siaga 166,8/168,4/161,5/158,3/167,8/169,4 · Indeks Ekonomi 165,3/166,8/160,0/156,8/163,4/164,9 · demo lain di DIY sama dengan Bojonegoro ±0,1.
- `/tur` 90,0 / EN 97,7; `/tur?region=diy` 90,6 / EN 98,4. `/ekosistem` 30,9 (kartu DIY +0,5).
- Perubahan terakhir sesudah pengukuran penuh (`query.ts`, lazy): `demo-core` +10 B, `index` +7, `HomeSections` −1. Home diukur ulang: 259.684 B. Radar Isu EN ≈ 179.030 B.
- **Perf home** (`tools/perf.mjs`, median 3, CPU 4×, HEAD 794c4a4 dari worktree terpisah): idle 56,0 → 59,2 fps; hero→tranquility 32,2 → 31,4 (−2,5%); tranquility→biodiversity 34,2 → 34,1; konten 46,3 → 45,8 (−1,1%); kembali ke hero 44,0 → 44,5. Rata-rata +1,1%. Tidak ada yang turun > 5%. 0 error console.

### Masalah terbuka
- Teks world yang masih memakai "Kec." / "Desa" / "Balai Desa" di DIY: alamat seed (Sapa Warga sudah memperbaikinya saat tampil), baris audit, KYB `up/mitra.ts`, `pd/reactions.ts`, alasan `econ.updated` dan `supply.signal`. `mentionText` belum menerima id unit (nama tempat tanpa kata Kapanewon/Kemantren). Klip rapat banjir di tur (`world-steps.ts`) dan `region.selftest` masih memakai kata Camat.
- Nama pos ukur di DIY "Kali Code · pos DIY" (seed).
- Template aduan Basa Jawa DIY selain banjir sebagian tidak tertangkap `classifyReport` Sapa Warga (air bersih, jalan, sampah dst. dari pack DIY). Pesan tetap dijawab bot, tapi belum menjadi aduan.
- Radar Live DIY belum ada (perlu collector dan `RegionId` server). Sekarang jatuh ke Simulasi tanpa error.
- `groupBy: 'kabupaten'` hanya untuk metrik aduan.
- `leaderTitle()` Meja menyalin tabel `headTitle` secara inline (menghemat chunk `gov` 659 B di first load Meja). Dipertahankan.
- Pack: alur Kali Oyo perkiraan (berlabel). Tidak ada landmark Malioboro. Hanya 2 dari 4 kantor Pemkab dan tanpa Balai Kota (tidak dikarang).
- Ruang gerak tipis: home sisa 2 B, Radar Isu sekitar 170 B. Tahap 15 tidak bisa menambah apa pun eager tanpa pemangkasan setara.
- Perbaikan pra-Tahap 14 yang belum disentuh: shell selftest fit 1280 EN Indeks Ekonomi; `recorder.selftest` di tsx.

# Tahap 14: Region pack Provinsi DIY dan tur "Satu Hari di DIY"

Acuan:
- Spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md`: §9 (9.1–9.3), §11, §12 baris 14.
- Rencana induk `docs/build/tahap9-16-rencana.md`: bagian B (T14), D #35–41, catatan risiko T14.
- Kontrak region: `src/demo-kit/region/` dan `src/demo-kit/region/packs/README.md`.

Basis: Tahap 13 selesai (commit lokal 9b0763a, gerbang persona 8,1).

Pemilik meminta tahap 11–16 dikerjakan terus tanpa menunggu persetujuan. Karena itu pertanyaan §13 yang belum dijawab diputuskan dengan default §D, dan semuanya dicatat di laporan tahap.

## Tujuan (kriteria selesai)
- **Region pack `diy`** bertipe `provinsi`, berisi 5 kabupaten/kota, kapanewon/kemantren dan kalurahan/kelurahan.
  - Pack lama tetap valid tanpa perubahan.
  - `validate.mjs` lolos untuk semua pack.
- **18 demo × 4 region** (Bojonegoro, Bandung, Padang, DIY) lolos e2e.
- **Bojonegoro tetap default.**
- **Tur "Satu Hari di DIY"** (`/tur?region=diy`, pemilih region di opener) berjalan dari awal sampai akhir dengan skenario §9.3:
  1. hujan Merapi dan peringatan lahar dingin;
  2. laporan foto warga bantaran Code;
  3. hoaks Sermo/Merapi dan bantahannya;
  4. klarifikasi Humas;
  5. dampak ke Beringharjo dan UMKM;
  6. ringkasan dikirim ke meja Gubernur.
- **Hardcode Bojonegoro dihapus** dari lokasi di §9.3, dan sebutan "Pemkab" diganti helper Pemkab/Pemkot/Pemda yang sesuai region.
- **Meja Pimpinan versi provinsi** menggabungkan 5 kabupaten/kota dengan drill-down (lazy).
- **Siaga Wilayah** punya lapisan lahar dingin (Gendol, Boyong, Code).
- **Gubernur DIY:** tidak ada kutipan, pernyataan, keputusan, atau sapaan personal atas nama beliau. Instansi nyata hanya disebut sebagai unit (mis. BPBD DIY).

## Keputusan (default §D, tanpa jawaban pemilik)
| # | Hal | Keputusan |
|---|---|---|
| 35 | Lahar dingin | Varian banjir dengan lapisan peta sendiri, bukan jenis bahaya baru di seluruh world |
| 36 | Batas ukuran pack provinsi | Batas file pack khusus provinsi dinaikkan, dan geometri kabupaten dibuat lazy bila perlu. Batas 180 KB per demo tetap berlaku untuk DIY. |
| 37 | Pengganti peran "Bupati" di DIY | Sekda DIY atau Kepala OPD. Ringkasan cukup "dikirim ke meja Gubernur", tanpa sapaan personal. |
| 38 | Layanan | Realistis: adminduk dan perizinan di Disdukcapil/DPMPTSP kab/kota, OPD provinsi untuk urusan provinsi |
| 39 | Istilah wilayah | Kapanewon/kalurahan di 4 kabupaten; kemantren/kelurahan di Kota Yogyakarta. Panewu, mantri pamong praja, lurah. |
| 40 | Penutur asli Jogja | Tidak ada. Contoh ngoko/krama diberi label "contoh". |
| 41 | Gempa/tsunami; DIY sebagai default | Tidak ada skenario gempa/tsunami. DIY bukan default di halaman mana pun; kartu tur DIY ditampilkan terpisah di situs. |

## Pembagian kerja: satu workflow (§11: finder → implementasi → verifikasi adversarial → kritik kelengkapan)
1. **Kontrak dan skema** (1 agen):
   - skema `provinsi` (`kabupaten[]`, `kabupatenId`), `validate.mjs`, loader, `wire.ts`/`topo.ts`;
   - jenis landmark baru: gunung, bandara, pantai;
   - pack stub DIY yang valid, supaya lajur lain bisa bekerja;
   - helper istilah wilayah dan pimpinan;
   - kepemilikan file per lajur, dalam `docs/build/tahap14-contract.md`.
2. **Empat lajur paralel:**
   - **B** pipeline HDX/OSM dan konten: `fetch-diy`, `build-diy`, `content/diy.mjs`, `sim-diy.mjs`, pack nyata.
   - **C** hardcode dan istilah: kit/docs/world dan semua demo kecuali milik D/E.
   - **D** UX provinsi: Meja Pimpinan drill-down, lahar di Siaga, peta kabupaten.
   - **E** skenario DIY di world, tur DIY, pemilih region, kartu tur di situs.
3. **Integrasi:** gerbang, batas ukuran, matriks region, tur DIY.
4. **Verifikasi adversarial:** 3 skeptis, masing-masing diuji penyanggah:
   - kejujuran (orang/instansi nyata, lisensi data, label simulasi);
   - UI matriks 4 region;
   - tur DIY dari awal sampai akhir.
5. **Perbaikan, kritik kelengkapan, dan penutup:** e2e penuh, screenshot `docs/shots/demo/tahap-14/`, laporan `docs/build/tahap14-laporan.md`.

## Gerbang
- typecheck, build (termasuk `validate.mjs` untuk semua pack), selftest world (juga `REGION=diy`), radar, proxy, `gate-t10`, byte kontrol bersih.
- Matriks e2e region: `REGION_IDS` ditambah `diy`, jadi 18 demo × 4 region.
- Tur DIY berjalan penuh 2 kali, lalu e2e penuh dijalankan berurutan; 0 error console.
- Batas ukuran:
  - setiap demo ≤ 180 KB, termasuk di DIY;
  - Radar Isu ≤ 175;
  - home JS ≤ 253,6 KB (sekarang tepat di batas, jadi kode DIY wajib lazy).
- Perf home tidak turun lebih dari 5%.

## Risiko
- Ukuran pack provinsi. Mitigasinya geometri kabupaten lazy.
- Home JS sudah di batas, jadi tidak ada tambahan eager di home.
- Id kecamatan bertabrakan ("Jetis" di Bantul dan Kota Yogya) dan ejaan HDX yang berbeda.
- Overpass/HDX bisa gagal (502). Datanya dicache di `tools/region/.cache/diy`, dan bila gagal dipakai cadangan berlabel simulasi.
- Aturan orang nyata lebih ketat untuk Gubernur DIY.

## Waktu
Rencana induk 14–18 jam. Dengan laju nyata T11–T13 (±50–60%), perkiraannya ±9–11 jam: mulai Senin 23 Nov ±04.00, selesai **Senin 23 Nov ±15.00**. Setelah itu langsung lanjut ke Tahap 15.

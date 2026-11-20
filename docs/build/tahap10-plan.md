# Tahap 10: Hapus Karya, rapikan IA, bersihkan nama lama

Acuan:
- Spesifikasi `docs/PROMPT-VSCODE-TAHAP9-16.md`: §2 keputusan 1–2, §5, §11, §12 baris 10.
- Rencana induk: `docs/build/tahap9-16-rencana.md`, bagian B (T10), G (cek pointer) dan H (yang terlewat).

Disetujui pemilik pada Jumat 20 Nov 2026 ±16.55 ("mulai tahap 10"). Tahap 9 (audit) dilewati atas keputusan pemilik.

## Keputusan (default disetujui)
| # | Hal | Keputusan |
|---|---|---|
| 1 | `/proses` | Dikeluarkan dari navigasi dan sitemap, lalu diarahkan ke `/faq` |
| 2 | Sistem Automasi | Dihapus, tidak dilebur ke Pantau Merek |
| 3 | Pantau Merek | Cukup perbaiki copy (hapus klaim "memakai mesin Analisis Radar Isu"), tanpa tab Analisis baru |
| 4 | `docs/products/*.md` | Dihapus; tetap ada di riwayat git |
| 5 | `<title>` dan meta | Ditulis ulang ke posisi ekosistem |
| 6 | Data kontak `site.ts` | Tetap placeholder sampai pemilik mengirim datanya; wajib terisi paling lambat T16 |
| 7 | `/panel/phonefarm` | Diarahkan ke `/ekosistem` |
| 8 | `_placeholder` | Dihapus di T10, dimajukan dari T13, karena gerbang grep tidak bisa kosong selama folder itu ada |
| 9 | Angka Why dan testimoni | Diganti angka ekosistem yang benar dan dibingkai ulang ke ekosistem |
| 10 | Tautan "website & aplikasi custom" dan GitHub di footer | Tetap. Tautan ke konsultasi WA; GitHub pindah ke baris bawah footer |

## Pembagian kerja (workflow `docs/build/workflows/tahap10.js`)
1. **Implementasi.** 3 lajur paralel, kepemilikan file terpisah.
   - **A. Rute, nav, footer, sitemap dan penghapusan.**
     - Rute dan halaman: `router.tsx`, `routeLoaders.ts`, `RootLayout`, `Navbar.tsx`, `Footer.tsx`, `/faq`, `/proses`.
     - Penghapusan: `Karya*`, `work.ts`, PhoneFarm, `_placeholder` dan `registry.ts`, `docs/products`.
     - Lain-lain: `public/sitemap.xml`, JSON-LD, `site.ts`.
   - **B. Teks dan copy.**
     - Kamus bahasa: `src/content/i18n/{id,en,eco}.ts`, `faq.ts`.
     - Copy produk: `radar-isu/copy.ts`, `pantau-merek/copy.ts`, `toko-autopilot` (anchor `#kasir`).
     - Halaman situs: section home (Portfolio, Why, Services, testimoni), Lab.
     - CSS: `eco.css` dan `site.css` `.karya-merged*`.
     - Komentar nama lama; `index.html` (title dan meta).
   - **C. Tes dan gerbang.** Memperbarui `routes.spec`, `tahap2/radar-isu.spec`, `tahap6/{links,site}.spec`, `tahap6/copy.check`, dan `polish.spec` (rujukan `_placeholder`). Menambah `tests/e2e/tahap10/` (redirect, crawl DOM nama lama) dan `tools/gate-t10.mjs`.
2. **Integrasi dan gerbang** (1 agen). Menyatukan ketiga lajur dan memperbaiki error tsc. Gerbang: typecheck, build (termasuk validate), batas ukuran, e2e penuh berurutan, perf ×3, dan grep byte kontrol.
3. **Verifikasi adversarial** (2 skeptis) dan **kritik kelengkapan** (1 agen), paralel.
4. **Perbaikan dan gerbang akhir** (1 agen). Menjalankan ulang tes terdampak, membuat screenshot `docs/shots/demo/tahap-10/`, dan menulis laporan `docs/build/tahap10-laporan.md`.

## Gerbang tahap
- Gerbang nama lama memakai `tools/gate-t10.mjs`, versi **tanpa peka huruf besar-kecil** dari dua perintah §5.2. Hasilnya harus kosong.
- Pengecualian yang tercatat: path redirect di `router.tsx`, `routeLoaders.ts` dan tes redirect; `line-through` yang sah, yaitu harga coret dan pemakaian lain yang ditemukan, dicatat per file.
- `npm run typecheck`, `npm run build`, e2e relevan dan e2e penuh (berurutan), 0 error console.
- Batas ukuran demo ≤ 180 KB (target ≤ 175), home JS ≤ 253,6 KB, perf home median 3 run dengan toleransi ≤ 5%.
- Tes tidak dilemahkan; setiap redirect punya tes.

## Waktu
±6 jam (5–7,5), mulai Jumat 20 Nov ±17.00, perkiraan selesai ±23.00. Di akhir tahap berhenti sampai pemilik membalas "lanjut tahap 11", dan rencana Tahap 11 dilaporkan dulu.

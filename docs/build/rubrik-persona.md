# Rubrik persona GAMADA

Dipakai sebagai gerbang Tahap 13 dan Tahap 16. Tahap 9 (audit) dilewati atas keputusan pemilik pada 20 Nov 2026. Karena itu tidak ada skor awal, dan anchor kalibrasi dinilai pertama kali di Tahap 13.

Keputusan pemilik pada 20 Nov 2026:
- Gerbang "rata-rata ≥ 8, tidak ada produk < 7" dihitung dari persona sasaran tiap produk. Persona non-sasaran tetap dilaporkan, tetapi tidak menggagalkan.
- Paling banyak 1 putaran perbaikan dan penilaian ulang. Sesudah itu pemilik yang memutuskan.


**Persona.** Masing-masing menilai secara buta terhadap persona lain.
1. Bupati/Wali Kota: waktu 10 menit, peduli citra, risiko politik, hasil nyata ke warga.
2. Kadis Kominfo/Humas: teknis menengah, peduli integrasi, keamanan data, hoaks, beban staf.
3. Direktur BPR: peduli risiko kredit, kepatuhan OJK/PDP, angka yang bisa dipertanggungjawabkan.
4. Pemilik usaha menengah (3 cabang): peduli waktu, uang, kemudahan, bukti hemat.

**Sasaran per produk** (dipakai untuk gerbang T13/T16 bila pemilik menyetujui default #7):

| Ekosistem | Persona sasaran |
|---|---|
| Satu Daerah | Bupati, Kominfo |
| Usaha Pintar | Pemilik usaha; Direktur BPR untuk kenal-mitra dan tenderpilot |
| Pasar Daerah dan Inti | Bupati, Direktur BPR |
| Situs dan tur | Semua persona |

**Skala 1–10, definisi per angka:**

| Skor | Kejelasan nilai | Kredibilitas data | Momen wow | Kelancaran | Kepercayaan |
|---|---|---|---|---|---|
| 1 | Tidak bisa menebak fungsi produk | Kosong, NaN, lorem, jelas salah | Tidak ada | Error/crash, demo terhenti | Tampak data pribadi nyata atau kutipan pejabat nyata |
| 2 | Fungsi tertebak, untuk siapa tidak | Angka bertentangan antar layar | Efek tanpa makna | Tombol mati/layar kosong di alur utama | Klaim fitur yang tidak ada |
| 3 | Jelas setelah > 60 detik membaca | Angka bulat karangan, nama generik ("Desa A") | Fitur bagus tapi harus dicari | Perlu presenter menjelaskan agar bisa lanjut | Tanpa label simulasi di layar yang bisa di-screenshot |
| 4 | Jelas ≤ 60 detik, manfaat abstrak ("efisiensi") | Masuk akal, tanpa waktu/satuan/sumber | Ada momen, lambat atau datar | Jalan, tapi lag > 500 ms atau lompatan layout | Label ada tapi mudah terlewat; kontak TODO |
| 5 | Jelas ≤ 60 detik, manfaat umum tanpa contoh | Konsisten, tempat nyata region, tanpa sumber | Satu momen jelas, biasa saja | Jalan dengan beberapa kekakuan (transisi terpotong) | Label jelas; tanpa penjelasan data/PDP |
| 6 | Jelas ≤ 60 detik dengan contoh kasus | Ada waktu dan satuan; foto kartun atau sumber tanpa tautan | Satu momen kuat dalam 3 menit | Lancar di desktop, cacat di 375/768 | Ada bagian Keamanan & Data umum |
| 7 | Jelas ≤ 30 detik, contoh mengenai masalah persona | Sumber/asal tertulis, angka cocok lintas produk | Dua momen; satu membuat persona berhenti dan melihat | Lancar desktop dan ponsel, tanpa penjelasan | Jelas siapa yang memutuskan (manusia); AI tidak memvonis |
| 8 | Paham dalam 10 detik, manfaat terukur (jam/rupiah/risiko) | Ditambah bukti visual realistis berlabel simulasi | Momen menyelesaikan masalah nyata persona di depan mata | Ditambah transisi halus, tanpa lompatan, mudah diambil alih | Jejak audit dan persetujuan manusia terlihat di alur |
| 9 | Persona bisa menjelaskan ke atasan dalam 1 kalimat | Persona tidak menemukan celah saat menggali 3 klik | Persona ingin menunjukkan ke orang lain | Bisa dipresentasikan tanpa latihan; cerita/tur jalan sendiri | Persona akan meloloskannya ke uji coba |
| 10 | Persona langsung menyebut di mana dipakai di instansinya | Persona mengira data nyata sampai melihat label (yang tetap terlihat) | Persona minta jadwal demo untuk timnya saat itu | Terasa seperti produk kelas dunia yang sudah jadi | Persona merasa lebih aman dari vendor sekarang |

Aturan skor:
- Skor produk per persona adalah rata-rata 5 kriteria. Skor produk adalah rata-rata persona (sasaran dan semua dilaporkan terpisah). Skor situs dan tur dinilai terpisah.
- Setiap skor wajib mengutip 1 shot atau langkah sebagai bukti. Tiap persona boleh melakukan paling banyak ±5 cek live sendiri.
- **Kalibrasi** sebelum menilai: keempat persona menilai 2 anchor bersama.
  - Anchor buruk: `/faq` (stub) di 1440.
  - Anchor baik: `/demo/radar-isu` tab Live di 1440 setelah 30 detik.
  - Bila selisih antarpersona > 2 poin di satu kriteria, orkestrator menjelaskan definisi rubrik satu kali, lalu persona menilai ulang anchor itu. Skor anchor dicatat untuk T16.


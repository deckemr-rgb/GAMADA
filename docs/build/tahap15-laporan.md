# Tahap 15 · Naskah dan integrasi dubbing

Basis `3a3ab48`. Rekaman untuk rilis menunggu akses penyedia dan persetujuan sampel. Katalog produksi masih kosong. Pengunjung mendapat narasi teks atau transkrip berwaktu yang ada di demo.

## Yang tersedia

- Naskah lisan Indonesia untuk 40 bab, termasuk ringkasan Bojonegoro dan DIY. Naskah tur memakai kejadian skenario dan menghindari angka yang bergantung pada seed.
- 163 slot Mode Cerita dari 18 produk, dengan versi Bojonegoro dan DIY. Pengekspor menghasilkan 42 trek kanonik untuk briefing, rapat banjir, dan panggilan Juara Jualan dari world seed 2026. Totalnya 408 trek naskah. Audio briefing, rapat, dan panggilan hanya cocok bila seluruh transkrip sama dengan rekaman.
- Tur mendukung suara, volume, subtitel, kecepatan dengan pitch tetap, jeda, pergantian bab, dan cue pada Catatan Presenter. `?off=audio` dan `?off=dubbing` mematikan pemuatan rekaman. Mode Cerita dan pemutar demo kembali ke teks bila aset belum tersedia atau pemutaran gagal. Voice note Basa Jawa tetap transkrip dan waveform.

## Pemeriksaan audio

Kedua naskah bab 6 diuji dengan sinyal nada sebagai fixture. Masing-masing berdurasi 7.100 ms. Loudness hasil pengodean −15,99 LUFS untuk Opus dan −16,02 LUFS untuk AAC. Cue berasal dari waktu hasil render setiap kalimat dan jeda 400 ms. Uji ini memeriksa pipeline teknis. Pelafalan, irama suara, dan durasi dubbing yang sebenarnya masih memerlukan sampel rekaman.

`node tools/dubbing/verify-browser.mjs` memakai fixture DIY untuk memeriksa cadangan AAC saat Opus rusak, jeda, volume, dan pergantian seed di Chrome. Pada dua titik uji 0,75× dan 1,5×, cue sesuai dan selisih dari waktu yang dituju 0 ms.

## Penyedia untuk tiga sampel

| Kandidat | Akses dan keluaran | Sumber |
|---|---|---|
| Google Cloud Chirp 3 HD `id-ID-Chirp3-HD-Orus` | Token Google Cloud TTS. Adaptor memakai teks biasa untuk suara Chirp, dan pipeline menyisipkan jeda di hasil render. | [Daftar suara](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types), [harga](https://cloud.google.com/text-to-speech/pricing) |
| Azure Speech `id-ID-GadisNeural` | Kunci Speech dan region resource. Adaptor memakai SSML dengan keluaran PCM mono. | [Dukungan bahasa dan suara](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support), [referensi REST](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech) |
| ElevenLabs Multilingual v2 | Kunci dan ID suara katalog. Dokumentasinya memasukkan Indonesia dan mengaitkan penggunaan komersial dengan paket berbayar serta hak atas materi masukan. | [Dokumentasi TTS](https://elevenlabs.io/docs/overview/capabilities/text-to-speech), [harga API](https://elevenlabs.io/pricing/api) |

## Menjalankan pipeline lokal

```powershell
node tools/dubbing/render.mjs
node tools/dubbing/canonical.mjs
node tools/dubbing/render.mjs --mode=fixture
node tools/dubbing/verify-browser.mjs
node tools/dubbing/render.mjs --mode=sample --provider=azure --voice=id-ID-GadisNeural
node tools/dubbing/render.mjs --mode=production --provider=azure --approval=.shots/dubbing-approval.json --extra=.shots/dubbing-kanonik.json
```

- Variabel penyedia bernama `GOOGLE_TTS_ACCESS_TOKEN` dengan opsional `GOOGLE_TTS_PROJECT`, `AZURE_SPEECH_KEY` dengan opsional `AZURE_SPEECH_REGION`, atau `ELEVENLABS_API_KEY`. Simpan kredensial di lingkungan lokal.
- Sampel bab 6 untuk dua region masuk ke `.shots/dubbing-sampel/`. Fixture nada masuk ke `.shots/dubbing-fixture/`. Keduanya berada di luar aset rilis.
- Catatan persetujuan produksi memuat `provider`, `owner`, `reviewers` berisi dua penutur asli, `commercialLicense`, dan `voices` dengan ID suara `narr` serta pemetaan per tokoh bila diperlukan. Rekaman manusia dapat diproses lewat `--provider=human --wavs=<folder>` dengan satu WAV bernomor per cue.
- Produksi menulis Opus dan AAC mono 56 kbps, cue JSON, dan katalog yang dipakai aplikasi. Pipeline memeriksa durasi bab, keselarasan cue, dan loudness hasil pengodean.

/** radar-isu — /produk/radar-isu page copy (Tahap 6 plan §3.1). Sources: spec §11 P4, products.ts; the #analisis anchor copy lives in i18n/eco.ts. */
import type { ProductCopy } from '../copy-types'

export const copy: ProductCopy = {
  pitch: {
    id: 'Hoaks "bendungan jebol" tertangkap saat baru mulai menyebar, lengkap dengan bukti dari data sungai, dan draf klarifikasi siap dalam hitungan detik.',
    en: 'A "dam burst" hoax is caught as it starts to spread, with evidence from river data, and a draft clarification is ready in seconds.',
  },
  problems: [
    {
      title: { id: 'Hoaks lebih cepat dari klarifikasi', en: 'Hoaxes outrun clarifications' },
      body: { id: 'Saat Humas tahu, pesan palsu sudah beredar di banyak grup. Klarifikasi datang ketika warga sudah panik.', en: 'By the time Public Relations knows, the fake message is in many groups. The clarification arrives after people panic.' },
    },
    {
      title: { id: 'Pemantauan manual', en: 'Manual monitoring' },
      body: { id: 'Staf membuka media sosial dan portal berita satu per satu, tanpa gambaran volume dan sentimen.', en: 'Staff open social media and news sites one by one, with no picture of volume or sentiment.' },
    },
    {
      title: { id: 'Bukti tersebar di dinas lain', en: 'Evidence sits in other agencies' },
      body: { id: 'Data tinggi muka air yang membantah hoaks ada di sistem lain, dan butuh waktu untuk dimintakan.', en: 'The water-level data that disproves the hoax lives in another system and takes time to request.' },
    },
  ],
  steps: [
    {
      title: { id: 'Pantauan live', en: 'Live monitoring' },
      body: { id: 'Mention berita dan media sosial bergulir dengan badge sentimen; topik dikelompokkan menjadi klaster.', en: 'News and social mentions scroll by with sentiment badges; topics are grouped into clusters.' },
    },
    {
      title: { id: 'Peringatan hoaks', en: 'Hoax alert' },
      body: { id: 'Kartu peringatan menunjukkan skor kemungkinan hoaks, kecepatan sebar, akun penyebar awal, dan bukti pembanding dari Siaga Wilayah.', en: 'The alert card shows a hoax likelihood score, spread speed, first spreaders and counter-evidence from Siaga Wilayah.' },
    },
    {
      title: { id: 'Susun klarifikasi', en: 'Draft the clarification' },
      body: { id: 'Pilih nada, lalu AI menyusun rilis pers, caption media sosial, dan teks infografis. Setelah terbit, kurva sentimen terpantau pulih.', en: 'Pick a tone and the AI drafts a press release, a social caption and infographic text. After publishing, sentiment is tracked as it recovers.' },
    },
  ],
  highlights: [
    {
      title: { id: 'Hoaks dengan buktinya', en: 'A hoax with its evidence' },
      body: { id: 'Narasi bendungan jebol dibandingkan dengan tinggi muka air normal dari Siaga Wilayah, di kartu yang sama.', en: 'The dam-burst story is set against normal water levels from Siaga Wilayah, on the same card.' },
      frame: 'hoaks',
    },
    {
      title: { id: 'Klarifikasi dalam hitungan detik', en: 'A clarification in seconds' },
      body: { id: 'Tiga format sekaligus, siap ditinjau Humas sebelum terbit.', en: 'Three formats at once, ready for Public Relations to review before publishing.' },
      frame: 'klarifikasi',
    },
    {
      title: { id: 'Analisis Mendalam', en: 'Deep Analysis' },
      body: { id: 'Hingga 4 kata kunci: volume per platform, sentimen, topik, kutipan kunci yang tertaut ke sumbernya, dan saran pertanyaan survei, dengan ekspor XLSX dan JSON.', en: 'Up to 4 keywords: volume per platform, sentiment, topics, key quotes linked to their sources and suggested survey questions, with XLSX and JSON export.' },
    },
  ],
  roles: {
    humas: { id: 'Tahu lebih dulu, punya bukti, dan menerbitkan klarifikasi sebelum isu membesar.', en: 'Knows first, has evidence, and publishes a clarification before the issue grows.' },
    'kepala-daerah': { id: 'Menerima peringatan isu penting langsung di Meja Pimpinan.', en: 'Receives important issue alerts directly in Meja Pimpinan.' },
  },
  relations: {
    'siaga-wilayah': { id: 'Data tinggi muka air menjadi bukti pembanding.', en: 'Water-level data becomes the counter-evidence.' },
    'sapa-warga': { id: 'Lonjakan aduan warga menjadi topik yang dipantau.', en: 'Spikes in citizen complaints become monitored topics.' },
    'meja-pimpinan': { id: 'Hoaks yang terdeteksi masuk ke briefing pimpinan.', en: "Detected hoaxes go into the head's briefing." },
    'pantau-merek': { id: 'Cara pantau yang serupa, untuk reputasi merek di sisi usaha.', en: 'A similar way of listening, applied to brand reputation on the business side.' },
  },
  dataNote: {
    id: 'Nama bendungan dan wilayah memakai geografi {region} yang sebenarnya. Semua media, akun, unggahan, dan angka sentimen adalah fiktif.',
    en: 'Dam and area names follow the real geography of {region}. All media outlets, accounts, posts and sentiment figures are fictional.',
  },
  security: {
    title: { id: 'Keamanan & Data untuk Radar Isu Live', en: 'Security & Data for Radar Isu Live' },
    points: [
      {
        title: { id: 'Dasar pemrosesan', en: 'Legal basis' },
        body: {
          id: 'Kepentingan yang sah (UU 27/2022 tentang PDP, Pasal 20 ayat (2) huruf f) dan, bagi pemda, tugas pelayanan publik. Rumusan ini masih ditinjau penasihat hukum.',
          en: 'Legitimate interest (PDP Law 27/2022, Article 20(2)(f)) and, for local governments, a public service task. A legal adviser is still reviewing this wording.',
        },
      },
      {
        title: { id: 'Data yang disimpan', en: 'What is kept' },
        body: {
          id: 'Dari konten publik saja: tautan, judul, cuplikan pendek, waktu dan angka interaksi. Tidak ada teks penuh, foto atau video yang diunduh ulang.',
          en: 'From public content only: the link, headline, a short snippet, the time and engagement counts. No full text, and no photo or video is downloaded.',
        },
      },
      {
        title: { id: 'Retensi 30 hari', en: '30-day retention' },
        body: {
          id: 'Data live terhapus otomatis setelah 30 hari. Hasil pencarian web disimpan paling lama 1 jam dan tidak pernah tampil ke pengunjung umum.',
          en: 'Live data is deleted automatically after 30 days. Web search results are kept for at most 1 hour and are never shown to public visitors.',
        },
      },
      {
        title: { id: 'Permintaan hapus', en: 'Erasure requests' },
        body: {
          id: 'Permintaan hapus diproses dari mode presenter: unggahan dihapus dan alamatnya dicatat agar tidak pernah dikumpulkan lagi.',
          en: 'Erasure requests are handled in presenter mode: the post is deleted and its address is recorded so it is never collected again.',
        },
      },
      {
        title: { id: 'Handle warga disamarkan', en: 'Citizens’ handles pseudonymised' },
        body: {
          id: 'Handle warga biasa diganti nama samaran sejak dikumpulkan dan handle aslinya tidak disimpan. Media, akun resmi dan akun terverifikasi tampil utuh.',
          en: 'An ordinary citizen’s handle is replaced by a pseudonym at collection and the real handle is never stored. Media, official and verified accounts appear in full.',
        },
      },
      {
        title: { id: 'AI tidak memvonis', en: 'The AI never rules' },
        body: {
          id: 'AI hanya memberi skor dan alasan. Label hoaks muncul setelah klaim cocok dengan cek fakta dan ditinjau Humas; selain itu tertulis perlu verifikasi.',
          en: 'The AI gives only a score and its reasons. The hoax label appears after the claim matches a fact check and the Comms Office reviewed it; otherwise it says needs verification.',
        },
      },
      {
        title: { id: 'Hak warga dan pengendali data', en: 'Citizens’ rights and the data controller' },
        body: {
          id: 'Di setiap pemasangan, pemda pemasang adalah pengendali data. Warga meminta akses, koreksi, keberatan atau penghapusan (UU 27/2022 Pasal 5–13) lewat kontak atau formulir resmi pemda itu, lalu operator menjalankan penghapusan dari mode presenter. Bila terjadi kebocoran, pemda memberi tahu warga yang terdampak dan lembaga PDP paling lambat 3 × 24 jam (Pasal 46). Rumusan ini masih ditinjau penasihat hukum.',
          en: 'In every installation, the local government that runs it is the data controller. Citizens ask for access, correction, objection or erasure (PDP Law 27/2022, Articles 5–13) through that local government’s official contact or form, and the operator carries out the erasure in presenter mode. After a data breach, the local government notifies the people affected and the PDP authority within 3 × 24 hours (Article 46). A legal adviser is still reviewing this wording.',
        },
      },
    ],
  },
  faq: [
    {
      q: { id: 'Sumber apa saja yang dipantau?', en: 'Which sources are monitored?' },
      a: { id: 'Di demo, semua media, akun, dan lembaga cek fakta adalah fiktif; nama platform seperti TikTok atau YouTube hanya menunjukkan jenis kanal. Setiap cerita dan peringatan menampilkan daftar sumbernya (platform, akun, waktu, jangkauan), dan tombol Buka sumber membuka pratinjau bertanda SIMULASI di dalam demo. Pada server yang dipasang (Docker), mode Live mengumpulkan berita publik dan cek fakta dari sumber terbuka; pencarian langsung hanya untuk presenter.', en: 'In the demo every outlet, account and fact-check organisation is fictional; platform names such as TikTok or YouTube only describe the channel type. Every story and alert lists its sources (platform, account, time, reach), and Open source shows a preview marked SIMULATION inside the demo. On an installed server (Docker), Live mode collects public news and fact checks from open sources; direct search is for the presenter only.' },
    },
    {
      q: { id: 'Apakah klarifikasi terbit otomatis?', en: 'Is the clarification published automatically?' },
      a: { id: 'Tidak. AI menyiapkan draf; Humas yang meninjau dan memutuskan untuk menerbitkan.', en: 'No. The AI prepares drafts; Public Relations reviews and decides to publish.' },
    },
    {
      q: { id: 'Bisakah menganalisis isu tertentu lebih dalam?', en: 'Can it look deeper into one specific issue?' },
      a: { id: 'Bisa. Tab Analisis Mendalam menerima hingga 4 kata kunci dalam periode 7, 14, atau 30 hari, lalu menampilkan volume, sentimen, topik, kutipan kunci, dan saran pertanyaan survei. Hasilnya bisa diekspor ke XLSX dan JSON.', en: 'Yes. The Deep Analysis tab takes up to 4 keywords over 7, 14 or 30 days and shows volume, sentiment, topics, key quotes and suggested survey questions. Results export to XLSX and JSON.' },
    },
    {
      q: { id: 'Bisakah membuat laporan harian?', en: 'Can it make a daily report?' },
      a: { id: 'Bisa. Tab Laporan menyusun laporan harian yang bisa dicetak atau disimpan sebagai PDF, lengkap dengan daftar sumber per cerita dan cek fakta. Ekspor XLSX dan JSON memuat semua sumber beserta alamatnya.', en: 'Yes. The Report tab builds a daily report you can print or save as PDF, with the sources of each story and the fact checks. The XLSX and JSON exports carry every source with its address.' },
    },
  ],
  miniCaption: [
    { id: 'Pantauan berjalan normal', en: 'Monitoring runs as usual' },
    { id: 'Volume tiba-tiba melonjak', en: 'Volume suddenly spikes' },
    { id: 'Peringatan hoaks dengan bukti', en: 'Hoax alert with evidence' },
    { id: 'Draf klarifikasi siap', en: 'Draft clarification ready' },
    { id: 'Sentimen pulih setelah terbit', en: 'Sentiment recovers after publishing' },
  ],
}

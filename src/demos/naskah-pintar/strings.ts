/**
 * naskah-pintar/strings.ts — every visible string of Naskah Pintar, ID + EN (same shape). Officials by title only.
 */
import { useI18n } from '../../lib/i18n'

type Lang = 'id' | 'en'

/** English singular / plural */
const pl = (n: number, one: string, many: string) => (n === 1 ? one : many)

const id = {
  frame: 'Naskah Pintar: notulen, surat masuk, tindak lanjut',
  tabsLabel: 'Bagian Naskah Pintar',
  tabMeeting: 'Rapat',
  tabLetters: 'Surat Masuk',
  tabFollow: 'Tindak Lanjut',
  /* phones: three tabs must fit in ~326 px */
  tabShort: { rapat: 'Rapat', surat: 'Surat', tindak: 'Tugas' },
  askAi: 'Tanya AI',
  myUnit: 'Unit kerja saya',
  loading: 'Memuat…',
  simulated: 'Rekaman & data simulasi',

  /* role notes */
  roleNote: {
    sekretariat: 'Sekretariat menyiapkan notulen dan draf disposisi, lalu mengajukannya ke Sekda untuk disetujui.',
    'kepala-daerah': 'Anda menyetujui disposisi sebagai Bupati dan memantau tindak lanjut semua OPD.',
    'kepala-opd': 'Anda melihat disposisi dan tindak lanjut untuk unit Anda saja.',
  },

  /* instruction banner */
  instrTitle: 'Instruksi Kepala Daerah diterima',
  instrBody: (opds: string, n: number) => `Nota dinas didisposisikan ke ${opds}; ${n} tindak lanjut dibuat otomatis.`,
  instrTitleMine: (t: string) => `Instruksi Anda pukul ${t} sudah diteruskan`,
  instrBodyMine: (opds: string, n: number) => `Menjadi nota dinas untuk ${opds}; ${n} tindak lanjut dipantau di papan. Banner ini hilang sendiri setelah tugasnya selesai.`,
  instrOpen: 'Lihat nota dinas',
  instrTasks: 'Lihat tindak lanjut',
  dismiss: 'Tutup pemberitahuan',

  /* meeting */
  mTitleHint: 'Hari ini',
  mPlace: 'Ruang Rapat Sekretariat Daerah',
  mParticipants: (n: number) => `${n} peserta`,
  mStatus: { terjadwal: 'Terjadwal', siap: 'Rekaman siap', berlangsung: 'Berlangsung', selesai: 'Notulen jadi' },
  mLead: {
    terjadwal: 'Putar rekaman: notulen dan tindak lanjut akan menulis dirinya sendiri.',
    siap: (t: string) => `Rapat usai pukul ${t}, notulennya belum ada. Putar rekamannya: transkrip, notulen, dan tindak lanjut OPD menulis dirinya sendiri.`,
    berlangsung: 'Rapat berjalan, notulen dan tindak lanjut menulis dirinya sendiri.',
    selesai: (n: number) => `Notulen selesai · ${n} tindak lanjut terbagi ke OPD.`,
  },
  mPlay: 'Putar rekaman contoh',
  mPause: 'Jeda',
  mResume: 'Lanjutkan',
  mReplay: 'Putar ulang',
  mSkip: 'Lewati ke akhir',
  mSkipShort: 'Lewati',
  mMini: 'Pemutar rekaman ringkas',
  mRecord: 'Rekam / ketik rapat',
  mSpeed: 'Kecepatan rekaman',
  mFast: 'Cepat ×3',
  mVoice: 'Suara asli',
  mModeText: 'Mode teks · tanpa suara',
  mModeTts: 'Suara sintetis',
  mTimeline: 'Linimasa rekaman',
  mOf: 'dari',
  mTranscript: 'Transkrip langsung',
  mTranscriptEmpty: 'Tekan “Putar rekaman contoh”. Transkrip muncul per pembicara, lengkap dengan cap waktu.',
  mFromHere: 'Putar dari sini',
  mCollapse: 'Sembunyikan',
  mExpand: 'Tampilkan',
  mDone: (n: number) => `Rapat selesai · ${n} tindak lanjut sudah ada di papan OPD`,
  mWillMake: (d: number, a: number) => `Setelah diputar: notulen, ${d} keputusan, ${a} tindak lanjut ber-PIC`,
  mWriting: (n: number, t: number) => `AI menulis notulen · ${n}/${t} tindak lanjut sudah dikirim ke OPD`,
  mToMp: 'Pantau di Meja Pimpinan',
  mWho: 'Peserta dalam rekaman',
  mFormat: 'Format tata naskah dinas',
  mToastTitle: 'Notulen rapat tersimpan',
  mToastBody: (n: number) => `${n} tindak lanjut sudah di papan OPD.`,
  mToastAct: 'Lihat papan tugas',

  /* minutes */
  nTitle: 'Notulen',
  nWriting: 'AI sedang menulis',
  nParticipants: 'Peserta',
  nAgenda: 'Agenda',
  nTopics: 'Pokok bahasan',
  nDecisions: 'Keputusan',
  nActions: 'Tindak lanjut',
  nSummary: 'Ringkasan AI',
  nSummaryWait: 'Ringkasan disusun setelah rapat selesai.',
  nPreTitle: 'Saat rekaman diputar, AI menulis notulen ini sendiri:',
  nPre: {
    who: 'Peserta, agenda dan pokok bahasan',
    decisions: (n: number) => `${n} keputusan rapat`,
    actions: (n: number, o: number) => `${n} tindak lanjut lengkap dengan PIC dan tenggat, langsung masuk papan ${o} unit kerja`,
    paper: 'Ringkasan AI dan notulen format tata naskah dinas, siap cetak',
    cross: 'Tindak lanjutnya ikut terpantau di Meja Pimpinan; instruksi dari sana masuk ke Surat Masuk sebagai nota dinas.',
  },
  nTask: 'Uraian',
  nPic: 'PIC',
  nDue: 'Tenggat',
  nStatus: 'Status',
  nYourUnit: 'Unit Anda',
  nLiveCheck: (d: number, a: number) => `Dicek AI Live: ${d} keputusan, ${a} tindak lanjut`,
  lanesTitle: 'Papan tindak lanjut per OPD',
  lanesHint: 'Kartu terbang ke kolom OPD penanggung jawab.',
  laneWait: 'Belum ada',
  laneOpen: (opd: string, n: number) => `${opd}: ${n} tindak lanjut. Buka di papan tindak lanjut`,

  /* recorder */
  rTitle: 'Rekam atau ketik rapat Anda',
  rLead: 'Bicara di dekat mikrofon (pengenalan suara peramban) atau tempel transkrip. AI menyusun keputusan dan tindak lanjutnya.',
  rFor: 'Rapat yang dicatat',
  rStart: 'Mulai rekam',
  rStop: 'Berhenti',
  rListening: 'Mendengarkan…',
  rText: 'Transkrip',
  rPlaceholder: 'Contoh: Keputusan rapat, Disperindag menyiapkan operasi pasar beras besok pukul 10.00. Diskominfo menyiarkan jadwalnya hari ini.',
  rSample: 'Isi contoh',
  rSampleText: 'Selamat siang, rapat pengendalian inflasi kita mulai. Harga beras naik tiga persen minggu ini. Keputusan rapat: operasi pasar beras digelar di {market}. Disperindag siapkan operasi pasar besok pukul sepuluh. Dinas Pertanian laporkan stok gabah petani paling lambat lusa. Diskominfo siarkan jadwal operasi pasar hari ini.',
  rExtract: 'Susun notulen dengan AI',
  rResult: (d: number, a: number) => `${d} keputusan · ${a} tindak lanjut ditemukan`,
  rNone: 'AI belum menemukan tindak lanjut. Tambahkan kalimat berisi tugas, unit, dan tenggat.',
  rSave: (n: number) => `Simpan ${n} tindak lanjut`,
  rSaved: (n: number) => `${n} tindak lanjut tersimpan ke papan OPD`,
  rClose: 'Kembali ke rekaman contoh',
  rAlready: 'Tindak lanjut dari transkrip ini sudah tersimpan. Ubah transkrip untuk menyimpan lagi.',
  rErr: {
    denied: 'Akses mikrofon ditolak. Anda tetap bisa mengetik atau menempel transkrip.',
    nomic: 'Mikrofon tidak ditemukan. Ketik atau tempel transkrip di bawah.',
    network: 'Layanan pengenal suara tidak terjangkau. Ketik atau tempel transkrip.',
    'no-speech': 'Tidak ada suara terdengar. Coba lagi atau ketik transkrip.',
    unsupported: 'Bahasa ini tidak didukung pengenal suara peramban.',
    other: 'Perekaman berhenti. Ketik atau tempel transkrip.',
  } as Record<string, string>,

  /* official minutes */
  oTitle: 'Notulen resmi (tata naskah dinas)',
  oPrint: 'Cetak / Simpan PDF',
  oClose: 'Tutup',
  oGov: (r: string) => `PEMERINTAH ${r.toUpperCase()}`,
  oSecretariat: 'SEKRETARIAT DAERAH',
  oAddr: 'Jalan Pemuda · Pusat Pemerintahan Kabupaten',
  oHead: 'NOTULEN RAPAT',
  oNumber: 'Nomor',
  oDayDate: 'Hari/tanggal',
  oTime: 'Waktu',
  oPlace: 'Tempat',
  oChair: 'Pimpinan rapat',
  oChairV: 'Sekretaris Daerah',
  oNo: 'No.',
  oSignChair: 'Pimpinan Rapat,',
  oSignClerk: 'Notulis,',
  oSignChairT: 'SEKRETARIS DAERAH',
  oSignClerkT: 'Bagian Organisasi Setda',
  oEsign: 'ditandatangani secara elektronik (dummy)',
  oFoot: 'Dokumen simulasi GAMADA · bukan dokumen resmi',
  oSim: 'simulasi',

  /* letters */
  lLead: 'Surat pindaian berantakan jadi disposisi rapi dalam tiga detik.',
  lInbox: 'Kotak surat masuk',
  lFilter: 'Saring surat',
  lPending: 'Perlu disposisi',
  lAll: 'Semua',
  lMine: 'Untuk unit saya',
  lEmpty: 'Tidak ada surat di daftar ini.',
  lEmptyMine: 'Belum ada disposisi untuk unit ini.',
  lBack: 'Kembali ke daftar surat',
  lReceived: 'Diterima',
  lNumber: 'Nomor',
  lFrom: 'Dari',
  lScan: 'pindaian',
  lRead: 'Baca & susun disposisi',
  lReread: 'Baca ulang',
  lReading: (n: number, t: number) => `Membaca surat… ${n}/${t}`,
  lStraight: 'Meluruskan pindaian…',
  lAiThinking: 'AI meringkas dan mengklasifikasi…',
  lSummary: 'Ringkasan AI (3 baris)',
  lClass: 'Jenis',
  lSifat: 'Sifat',
  lDue: 'Tenggat',
  lNone: 'Tidak ada',
  lDraft: 'Draf disposisi',
  lTo: 'Kepada',
  lInstr: 'Instruksi',
  lNote: 'Catatan',
  lApprove: 'Setujui',
  lApproveAs: (by: string) => `Setujui sebagai ${by}`,
  lEdit: 'Ubah',
  lSaveApprove: 'Simpan & setujui',
  lCancel: 'Batal',
  lAddOpd: 'Tambah OPD tujuan',
  lPickOpd: 'Pilih OPD…',
  lRemoveOpd: (o: string) => `Hapus ${o}`,
  lNeedOpd: 'Pilih minimal satu OPD tujuan.',
  lApproved: (by: string, at: string) => `Didisposisikan oleh ${by} · ${at}`,
  lTasksMade: (n: number) => `${n} tindak lanjut dibuat untuk OPD tujuan`,
  lSeeTasks: 'Lihat tindak lanjut',
  lStamp: 'DISPOSISI',
  /** the Secretariat's receipt stamp (agenda number), put on a letter once it is registered and read */
  lAgenda: 'DITERIMA',
  lAgendaBy: 'Sekretariat Daerah',
  lAgendaNo: (n: string, date: string) => `No. agenda ${n} · ${date}`,
  lFields: (n: number) => `Kolom terbaca (OCR): ${n}`,
  lConf: 'keyakinan',
  lArchive: 'Arsip surat',
  lDispo: 'Disposisi',
  lNotaFrom: 'Instruksi Kepala Daerah',
  lNota: 'NOTA DINAS',
  lNotaTo: 'Yth.',
  lNotaHal: 'Hal',
  lNotaBody: 'Sehubungan dengan perkembangan situasi terkini, dengan ini diinstruksikan:',
  lNotaClose: 'Demikian untuk dilaksanakan dan dilaporkan hasilnya.',
  lOpdView: 'Disposisi untuk unit Anda. Tugasnya ada di papan tindak lanjut (tab Tindak Lanjut, di HP: Tugas).',
  lOpdWho: 'Disposisi disusun Sekretariat dan disetujui atas nama Sekda atau Bupati.',
  lTryAsSetda: 'Coba sebagai Sekretariat',
  lToastTitle: 'Disposisi terkirim',
  lToastBody: (opds: string) => `Diteruskan ke ${opds} beserta tindak lanjutnya.`,
  lPrompt: 'Tekan “Baca & susun disposisi” untuk mulai membaca.',
  lAiMode: { sim: 'Simulasi', live: 'Live' },
  lFellBack: 'Live sibuk, dijawab Simulasi',
  by: { sekretariat: 'Sekda a.n. Bupati', 'kepala-daerah': 'Bupati', 'kepala-opd': 'Kepala OPD' },
  cls: { undangan: 'Undangan', permohonan: 'Permohonan', laporan: 'Laporan', edaran: 'Edaran', 'nota-dinas': 'Nota dinas', lainnya: 'Lainnya' } as Record<string, string>,
  sifat: { segera: 'Segera', biasa: 'Biasa', rahasia: 'Rahasia' } as Record<string, string>,
  lStatus: { masuk: 'Perlu disposisi', didisposisi: 'Didisposisi' },

  /* follow-ups */
  fLead: 'Semua tugas dari rapat, surat, dan instruksi pimpinan, dengan tenggat yang tidak terlupa.',
  fOpen: 'Terbuka',
  fLate: 'Lewat tenggat',
  fToday: 'Jatuh tempo hari ini',
  fDone: 'Selesai',
  fView: 'Tampilan',
  fByOpd: 'Per OPD',
  fByStatus: 'Per status',
  fByDue: 'Daftar tenggat',
  fLateOnly: 'Lewat tenggat saja',
  fBoard: 'Papan tindak lanjut',
  fStatus: { baru: 'Baru', proses: 'Diproses', selesai: 'Selesai' },
  fSrc: { meeting: 'Rapat', instruction: 'Instruksi pimpinan', letter: 'Disposisi surat', manual: 'Manual' },
  fStart: 'Mulai proses',
  fFinish: 'Tandai selesai',
  fReopen: 'Buka lagi',
  fRemind: 'Kirim pengingat',
  fReminded: (t: string) => `Diingatkan ${t}`,
  fEmpty: 'Tidak ada tindak lanjut di sini.',
  fEmptyLate: 'Tidak ada yang lewat tenggat. Semua tepat waktu.',
  fShowAll: 'Tampilkan semua tugas',
  fDoneLanes: (n: number) => `${n} OPD tuntas`,
  fDoneLanesHint: (n: number) => `Tampilkan ${n} OPD yang semua tugasnya selesai`,
  fPrevLane: 'Kolom OPD sebelumnya',
  fNextLane: 'Kolom OPD berikutnya',
  fLanesInfo: (a: number, b: number, n: number) => `OPD ${a}–${b} dari ${n}`,
  fItem: 'Tindak lanjut',
  fOpd: 'OPD',
  fAction: 'Aksi',
  fCount: (n: number) => `${n} tugas`,
  fDoneN: (n: number) => `${n} selesai`,
  fNew: 'baru',
  fAgain: (d: string) => `Ditugaskan ulang (tugas yang sama sebelumnya: ${d})`,
  fThread: (n: number) => `Satu urusan pompa dengan ${n} tugas lain; selesai bersama saat pompa tiba`,
  fXlink: { 'cek-berkas': 'Lanjut di Cek Berkas', 'siaga-wilayah': 'Lihat di Siaga Wilayah' } as Record<'cek-berkas' | 'siaga-wilayah', string>,

  /* reminder */
  wTitle: 'Kirim pengingat WhatsApp',
  wTo: 'Kepada',
  wNumber: 'nomor fiktif',
  wDrafting: 'AI menyusun pesan…',
  wSend: 'Kirim pengingat',
  wSent: (t: string) => `Terkirim ${t}`,
  wClose: 'Tutup',
  wEdit: 'Ubah pesan sebelum dikirim',
  wPreview: 'Pratinjau pesan',
  wToast: (pic: string) => `Pengingat terkirim ke ${pic}`,
  wStaff: (opd: string) => `Kabid pelaksana ${opd}`,
  wFromOpd: (opd: string) => `Kepala ${opd}`,
  wFromSetda: 'Sekretariat Daerah',

  /* assistant */
  aTitle: 'Tanya Naskah Pintar',
  aLead: 'Tanya soal rapat, surat, dan tindak lanjut. Jawaban diambil dari data di layar.',
  aPlaceholder: 'Mis. tindak lanjut apa yang lewat tenggat?',
  aSend: 'Kirim',
  aSendLabel: 'Kirim pertanyaan',
  aStop: 'Hentikan',
  aInput: 'Pertanyaan untuk AI',
  aConversation: 'Percakapan dengan AI',
  aYou: 'Anda',
  aAi: 'AI',
  aSuggest: 'Saran pertanyaan',
  aStarters: ['Tindak lanjut apa yang lewat tenggat?', 'Berapa surat yang belum didisposisi?', 'Apa keputusan rapat banjir hari ini?', 'Sing durung rampung apa wae?'],
  aSteps: 'Langkah agent',

  /* time */
  today: 'Hari ini',
  tomorrow: 'Besok',
  yesterday: 'Kemarin',
  dayFmt: (d: number) => (d > 0 ? `${d} hari lagi` : `${-d} hari lalu`),

  /* demo clock (phones: the shell's clock sits in a menu) */
  clockLabel: (t: string) => `Jam dunia demo ${t}`,

  /* Kepala Daerah desk */
  ldLabel: 'Ringkasan untuk Kepala Daerah',
  ldWaiting: (n: number) => `Menunggu keputusan Anda (${n})`,
  ldNone: 'Tidak ada surat yang menunggu keputusan Anda.',
  ldOpen: 'Baca & setujui',
  ldMeeting: 'Rapat banjir 06.30',
  ldProgress: (run: number, done: number, n: number) => `${done} selesai · ${run} berjalan · dari ${n} tindak lanjut`,
  ldNoMinutes: 'Notulen belum ada. Putar rekamannya di tab Rapat.',
  ldNoMinutesShort: 'notulen belum ada',
  ldAllDone: (n: number) => `${n} dari ${n} tindak lanjut selesai`,
  ldWaitingShort: (n: number) => `${n} surat menunggu keputusan Anda`,
  ldMeetingShort: 'Rapat banjir',
  ldExpand: 'Ringkasan',
  ldCollapse: 'Ciutkan',
  ldAll: (n: number) => `Lihat semua ${n} surat`,
  ldLateOld: (n: number, top: string, topN: number) => (n ? `Di luar rapat ini: ${n} tindak lanjut lama lewat tenggat${top ? ` (terbanyak ${top}, ${topN})` : ''}` : 'Di luar rapat ini: tidak ada tindak lanjut yang lewat tenggat'),
  ldLateSee: 'Lihat yang lewat tenggat',
  ldToMeeting: 'Ke tab Rapat',
  ldBoard: 'Lihat papan',
  ldLate: (n: number) => (n ? `${n} tindak lanjut OPD lewat tenggat` : 'Tidak ada tindak lanjut yang lewat tenggat'),

  /* the working day (scenario events while the clock runs) */
  dayToast: (t: string) => `Pembaruan OPD hingga pukul ${t}`,
  dayMore: (n: number) => `…dan ${n} pembaruan lain`,
  daySee: 'Lihat papan',
  dayNotes: {
    a4p: 'BPBD menyiapkan naskah peringatan dini untuk desa bantaran.',
    a5p: '{camat} mulai menyiapkan Balai {Desa} untuk evakuasi.',
    a2i: 'Pinjam pakai 4 pompa disetujui; pompa tiba di lokasi genangan. Instruksi {head} 09.15 soal pompa selesai.',
    a1p: 'Dinas PUPR mulai menangani tanggul {desa}; tim dan 1.500 karung pasir berangkat.',
    a4: 'BPBD menyiarkan peringatan dini ke desa bantaran.',
    a3p: 'Dinsos mulai memverifikasi 50 berkas bansos banjir.',
    a2: 'Pinjam pakai 4 pompa disetujui; pompa tiba di lokasi genangan.',
    a5: 'Balai {Desa} siap sebagai titik evakuasi.',
    a6: '{camat} melaporkan titik evakuasi siap.',
    a1: 'Rembesan tanggul {desa} tertangani.',
    a3: 'Dinsos menuntaskan verifikasi 50 berkas bansos.',
    instr: '{head} mengirim instruksi soal pompa (nota dinas di Surat Masuk); nota dinas PUPR tentang pompa ikut ditindaklanjuti.',
  } as Record<string, string>,
  daySeed: (title: string, opd: string) => `${opd} menuntaskan “${title}”.`,
  daySeedStart: (title: string, opd: string) => `${opd} mulai mengerjakan “${title}”.`,

  /* meeting: what it produced (simulated estimate) */
  mBenefit: (n: number) => ['Rapat 30 menit → notulen siap begitu rekaman selesai', `${n}/${n} tindak lanjut punya PIC dan tenggat`, '±2 jam kerja notulis dihemat (perkiraan simulasi)'],
  mBenefitLabel: 'Hasil rapat ini',
  mBenefitPreLabel: 'Yang akan dihasilkan rapat ini',
  mBenefitPre: (n: number) => ['Rapat 30 menit → notulen siap dalam ±70 detik (simulasi)', `${n} tindak lanjut otomatis punya PIC dan tenggat`, '±2 jam kerja notulis dihemat (perkiraan simulasi)'],
  mMiniActs: (n: number, t: number) => `${n}/${t} tugas`,

  /* official minutes */
  oConclusion: 'Kesimpulan',

  /* recorder */
  rLater: 'terjadwal nanti',
  rNoMeeting: 'Rapat lain (tanpa jadwal)',

  /* letters: maker-checker, history, links to the meeting */
  lSubmit: 'Ajukan ke Sekda',
  lWaitSekda: 'Diajukan ke Sekda · menunggu persetujuan (TTE simulasi)',
  lWaitHow: 'Sekda menyetujui saat jam dunia berjalan beberapa menit, atau setujui sekarang sebagai Sekda (simulasi pemisahan tugas).',
  lAsSekda: 'Setujui sebagai Sekda (simulasi)',
  lTrailInstr: (t: string) => `Ditindaklanjuti lewat instruksi Kepala Daerah ${t}`,
  lLinkInstr: (opd: string, no: number) => `${opd}: lanjutkan tindak lanjut rapat no. ${no} (tanpa tugas baru).`,
  lTrail: 'Riwayat surat (simulasi)',
  lTrailReceived: (t: string) => `Diterima ${t}`,
  lTrailRead: (t: string, lo: number, hi: number) => `Dibaca AI ${t} · keyakinan OCR ${lo}–${hi}%`,
  lTrailDraft: (t: string, edited: boolean) => `Draf ${edited ? 'diubah Sekretariat' : 'AI tanpa perubahan'} · diajukan ${t}`,
  lTrailApproved: (by: string, t: string) => `Disetujui ${by} ${t} · TTE simulasi`,
  lTrailDone: (by: string, t: string) => `Didisposisikan ${by} ${t}`,
  lTrailTasks: (n: number) => `${n} tindak lanjut dibuat`,
  lTrailLinked: (no: number) => `Ditautkan ke tindak lanjut rapat no. ${no}`,
  lLinked: (no: number, pic: string, due: string) => `Sudah ditangani di rapat 06.30: tindak lanjut no. ${no} · ${pic} · ${due}`,
  lLinkOpt: 'Tautkan ke tindak lanjut yang ada (tanpa tugas ganda)',
  lLinkedDone: (no: number) => `Ditautkan ke tindak lanjut rapat no. ${no}; tidak ada tugas ganda.`,
  lAwait: 'Menunggu disposisi Sekretariat',
  lForUnit: 'Akan didisposisikan ke unit Anda',
  lLetterDate: 'Tanggal surat',

  /* assistant: where an answer came from (no internal tool names on screen) */
  aTools: {
    group_by_opd: 'Sumber: papan tindak lanjut per OPD',
    query_action_items: 'Sumber: daftar tindak lanjut',
    query_letters: 'Sumber: kotak surat masuk',
    extract_minutes: 'Sumber: transkrip rapat',
    baca_transkrip: 'Membaca transkrip',
    ocr_surat: 'Membaca pindaian surat',
    classify_letter: 'Klasifikasi surat',
    draft_disposition: 'Draf disposisi',
    draft_reminder: 'Draf pengingat',
  } as Record<string, string>,
  aToolOther: 'Sumber: data Naskah Pintar',
}

type Dict = typeof id

const en: Dict = {
  frame: 'Naskah Pintar: minutes, incoming letters, follow-ups',
  tabsLabel: 'Naskah Pintar sections',
  tabMeeting: 'Meeting',
  tabLetters: 'Incoming',
  tabFollow: 'Follow-ups',
  tabShort: { rapat: 'Meeting', surat: 'Letters', tindak: 'Tasks' },
  askAi: 'Ask AI',
  myUnit: 'My agency',
  loading: 'Loading…',
  simulated: 'Simulated recording & data',

  roleNote: {
    sekretariat: 'The secretariat prepares minutes and disposition drafts, then submits them to the Regional Secretary for approval.',
    'kepala-daerah': 'You approve dispositions as the Regent and watch every agency’s follow-ups.',
    'kepala-opd': 'You see dispositions and follow-ups for your own agency only.',
  },

  instrTitle: 'Instruction from the Regional Head received',
  instrBody: (opds: string, n: number) => `Memo dispositioned to ${opds}; ${n} ${pl(n, 'follow-up', 'follow-ups')} created automatically.`,
  instrTitleMine: (t: string) => `Your ${t} instruction has been passed on`,
  instrBodyMine: (opds: string, n: number) => `It is now a memo to ${opds}; ${n} ${pl(n, 'follow-up is', 'follow-ups are')} tracked on the board. This banner goes away once the work is done.`,
  instrOpen: 'View the memo',
  instrTasks: 'View follow-ups',
  dismiss: 'Dismiss notice',

  mTitleHint: 'Today',
  mPlace: 'Regional Secretariat meeting room',
  mParticipants: (n: number) => `${n} participants`,
  mStatus: { terjadwal: 'Scheduled', siap: 'Recording ready', berlangsung: 'In progress', selesai: 'Minutes ready' },
  mLead: {
    terjadwal: 'Play the recording: the minutes and follow-ups will write themselves.',
    siap: (t: string) => `The meeting ended at ${t} and has no minutes yet. Play its recording: the transcript, minutes and agency follow-ups write themselves.`,
    berlangsung: 'The meeting runs; minutes and follow-ups write themselves.',
    selesai: (n: number) => `Minutes done · ${n} ${pl(n, 'follow-up', 'follow-ups')} shared out to the agencies.`,
  },
  mPlay: 'Play the sample recording',
  mPause: 'Pause',
  mResume: 'Resume',
  mReplay: 'Replay',
  mSkip: 'Skip to the end',
  mSkipShort: 'Skip',
  mMini: 'Compact recording player',
  mRecord: 'Record / type a meeting',
  mSpeed: 'Recording speed',
  mFast: 'Fast ×3',
  mVoice: 'Real time voice',
  mModeText: 'Text mode · silent',
  mModeTts: 'Synthetic voice',
  mTimeline: 'Recording timeline',
  mOf: 'of',
  mTranscript: 'Live transcript',
  mTranscriptEmpty: 'Press “Play the sample recording”. The transcript appears speaker by speaker, with timestamps.',
  mFromHere: 'Play from here',
  mCollapse: 'Hide',
  mExpand: 'Show',
  mDone: (n: number) => `Meeting over · ${n} ${pl(n, 'follow-up is', 'follow-ups are')} on the agency board`,
  mWillMake: (d: number, a: number) => `Once played: minutes, ${d} decisions, ${a} follow-ups with an owner`,
  mWriting: (n: number, t: number) => `The AI is writing the minutes · ${n}/${t} follow-ups sent to the agencies`,
  mToMp: 'Track it in Meja Pimpinan',
  mWho: 'Speakers in the recording',
  mFormat: 'Official memo format',
  mToastTitle: 'Meeting minutes saved',
  mToastBody: (n: number) => `${n} ${pl(n, 'follow-up', 'follow-ups')} on the agency board.`,
  mToastAct: 'See the task board',

  nTitle: 'Minutes',
  nWriting: 'AI is writing',
  nParticipants: 'Participants',
  nAgenda: 'Agenda',
  nTopics: 'Discussion',
  nDecisions: 'Decisions',
  nActions: 'Follow-ups',
  nSummary: 'AI summary',
  nSummaryWait: 'The summary is written when the meeting ends.',
  nPreTitle: 'While the recording plays, the AI writes these minutes itself:',
  nPre: {
    who: 'Participants, agenda and discussion points',
    decisions: (n: number) => `${n} meeting ${pl(n, 'decision', 'decisions')}`,
    actions: (n: number, o: number) => `${n} ${pl(n, 'follow-up', 'follow-ups')} with a person in charge and a due date, straight onto the boards of ${o} work units`,
    paper: 'An AI summary and the minutes in the official memo format, ready to print',
    cross: 'The follow-ups are tracked in Meja Pimpinan too; its instructions arrive in Incoming as a memo.',
  },
  nTask: 'Task',
  nPic: 'Owner',
  nDue: 'Due',
  nStatus: 'Status',
  nYourUnit: 'Your agency',
  nLiveCheck: (d: number, a: number) => `Checked by Live AI: ${d} ${pl(d, 'decision', 'decisions')}, ${a} ${pl(a, 'follow-up', 'follow-ups')}`,
  lanesTitle: 'Follow-up board by agency',
  lanesHint: 'Cards fly to the column of the agency in charge.',
  laneWait: 'None yet',
  laneOpen: (opd: string, n: number) => `${opd}: ${n} ${pl(n, 'follow-up', 'follow-ups')}. Open on the follow-up board`,

  rTitle: 'Record or type your meeting',
  rLead: 'Speak near the microphone (the browser’s speech recognition) or paste a transcript. The AI drafts the decisions and follow-ups.',
  rFor: 'Meeting being minuted',
  rStart: 'Start recording',
  rStop: 'Stop',
  rListening: 'Listening…',
  rText: 'Transcript',
  rPlaceholder: 'Example: Decision: Trade prepares a rice market operation tomorrow at 10:00. Communications broadcasts the schedule today.',
  rSample: 'Fill an example',
  rSampleText: 'Good afternoon, let us open the inflation control meeting. Rice prices rose three percent this week. Decision: a rice market operation is held at the city market. Trade prepares the market operation tomorrow at ten. Agriculture reports farmers’ grain stocks within two days. Communications broadcasts the market operation schedule today.',
  rExtract: 'Draft the minutes with AI',
  rResult: (d: number, a: number) => `${d} ${pl(d, 'decision', 'decisions')} · ${a} ${pl(a, 'follow-up', 'follow-ups')} found`,
  rNone: 'The AI found no follow-ups yet. Add sentences with a task, an agency and a deadline.',
  rSave: (n: number) => `Save ${n} ${pl(n, 'follow-up', 'follow-ups')}`,
  rSaved: (n: number) => `${n} ${pl(n, 'follow-up', 'follow-ups')} saved to the agency board`,
  rClose: 'Back to the sample recording',
  rAlready: 'The follow-ups from this transcript are already saved. Change the transcript to save again.',
  rErr: {
    denied: 'Microphone access was denied. You can still type or paste a transcript.',
    nomic: 'No microphone found. Type or paste a transcript below.',
    network: 'The speech service is unreachable. Type or paste a transcript.',
    'no-speech': 'No speech heard. Try again or type the transcript.',
    unsupported: 'This language is not supported by the browser’s speech recognition.',
    other: 'Recording stopped. Type or paste a transcript.',
  },

  oTitle: 'Official minutes (government memo format)',
  oPrint: 'Print / Save as PDF',
  oClose: 'Close',
  oGov: (r: string) => {
    const m = /^(Kabupaten|Kota)\s+(.+)$/i.exec(r.trim())
    return m ? `${(m[2] ?? '').toUpperCase()} ${(m[1] ?? '').toLowerCase() === 'kota' ? 'CITY' : 'REGENCY'} GOVERNMENT` : `GOVERNMENT OF ${r.toUpperCase()}`
  },
  oSecretariat: 'REGIONAL SECRETARIAT',
  oAddr: 'Jalan Pemuda · Regency government centre',
  oHead: 'MEETING MINUTES',
  oNumber: 'Number',
  oDayDate: 'Day/date',
  oTime: 'Time',
  oPlace: 'Venue',
  oChair: 'Chaired by',
  oChairV: 'Regional Secretary',
  oNo: 'No.',
  oSignChair: 'Chair,',
  oSignClerk: 'Minute taker,',
  oSignChairT: 'REGIONAL SECRETARY',
  oSignClerkT: 'Organisation Division, Secretariat',
  oEsign: 'electronically signed (dummy)',
  oFoot: 'GAMADA simulated document · not an official document',
  oSim: 'simulated',

  lLead: 'A messy scanned letter becomes a clean disposition in three seconds.',
  lInbox: 'Incoming letters',
  lFilter: 'Filter letters',
  lPending: 'Needs disposition',
  lAll: 'All',
  lMine: 'For my agency',
  lEmpty: 'No letters in this list.',
  lEmptyMine: 'No dispositions for this agency yet.',
  lBack: 'Back to the letters',
  lReceived: 'Received',
  lNumber: 'Number',
  lFrom: 'From',
  lScan: 'scan',
  lRead: 'Read & draft disposition',
  lReread: 'Read again',
  lReading: (n: number, t: number) => `Reading the letter… ${n}/${t}`,
  lStraight: 'Straightening the scan…',
  lAiThinking: 'AI is summarising and classifying…',
  lSummary: 'AI summary (3 lines)',
  lClass: 'Type',
  lSifat: 'Priority',
  lDue: 'Deadline',
  lNone: 'None',
  lDraft: 'Disposition draft',
  lTo: 'To',
  lInstr: 'Instruction',
  lNote: 'Note',
  lApprove: 'Approve',
  lApproveAs: (by: string) => `Approve as ${by}`,
  lEdit: 'Edit',
  lSaveApprove: 'Save & approve',
  lCancel: 'Cancel',
  lAddOpd: 'Add a recipient agency',
  lPickOpd: 'Choose an agency…',
  lRemoveOpd: (o: string) => `Remove ${o}`,
  lNeedOpd: 'Choose at least one recipient agency.',
  lApproved: (by: string, at: string) => `Dispositioned by ${/^(Regent|Mayor|Regional|DIY|Assistant)/.test(by) ? 'the ' : ''}${by} · ${at}`,
  lTasksMade: (n: number) => `${n} ${pl(n, 'follow-up', 'follow-ups')} created for the recipient agencies`,
  lSeeTasks: 'View follow-ups',
  lStamp: 'DISPOSITION',
  lAgenda: 'RECEIVED',
  lAgendaBy: 'Regional Secretariat',
  lAgendaNo: (n: string, date: string) => `Agenda no. ${n} · ${date}`,
  lFields: (n: number) => `Fields read (OCR): ${n}`,
  lConf: 'confidence',
  lArchive: 'Letter archive',
  lDispo: 'Disposition',
  lNotaFrom: 'Regional Head instruction',
  lNota: 'INTERNAL MEMO',
  lNotaTo: 'To',
  lNotaHal: 'Subject',
  lNotaBody: 'In view of the latest situation, the following is hereby instructed:',
  lNotaClose: 'To be carried out and reported back.',
  lOpdView: 'A disposition for your agency. Its tasks are on the follow-up board (Follow-ups tab, Tasks on a phone).',
  lOpdWho: 'The Secretariat drafts dispositions; they are approved for the Regional Secretary or the Regent.',
  lTryAsSetda: 'Try as the Secretariat',
  lToastTitle: 'Disposition sent',
  lToastBody: (opds: string) => `Forwarded to ${opds} together with its follow-ups.`,
  lPrompt: 'Press “Read & draft disposition” to start reading.',
  lAiMode: { sim: 'Simulation', live: 'Live' },
  lFellBack: 'Live busy, answered by Simulation',
  by: { sekretariat: 'Regional Secretary for the Regent', 'kepala-daerah': 'Regent', 'kepala-opd': 'Head of agency' },
  cls: { undangan: 'Invitation', permohonan: 'Request', laporan: 'Report', edaran: 'Circular', 'nota-dinas': 'Internal memo', lainnya: 'Other' },
  sifat: { segera: 'Urgent', biasa: 'Normal', rahasia: 'Confidential' },
  lStatus: { masuk: 'Needs disposition', didisposisi: 'Dispositioned' },

  fLead: 'Every task from meetings, letters and the Regional Head’s instructions, with deadlines nobody forgets.',
  fOpen: 'Open',
  fLate: 'Overdue',
  fToday: 'Due today',
  fDone: 'Done',
  fView: 'View',
  fByOpd: 'By agency',
  fByStatus: 'By status',
  fByDue: 'Deadline list',
  fLateOnly: 'Overdue only',
  fBoard: 'Follow-up board',
  fStatus: { baru: 'New', proses: 'In progress', selesai: 'Done' },
  fSrc: { meeting: 'Meeting', instruction: 'Regional Head instruction', letter: 'Letter disposition', manual: 'Manual' },
  fStart: 'Start work',
  fFinish: 'Mark done',
  fReopen: 'Reopen',
  fRemind: 'Send reminder',
  fReminded: (t: string) => `Reminded ${t}`,
  fEmpty: 'No follow-ups here.',
  fEmptyLate: 'Nothing overdue. Everything is on time.',
  fShowAll: 'Show all tasks',
  fDoneLanes: (n: number) => `${n} ${pl(n, 'agency', 'agencies')} up to date`,
  fDoneLanesHint: (n: number) => `Show ${n} ${pl(n, 'agency', 'agencies')} whose tasks are all done`,
  fPrevLane: 'Previous agency column',
  fNextLane: 'Next agency column',
  fLanesInfo: (a: number, b: number, n: number) => `Agencies ${a}–${b} of ${n}`,
  fItem: 'Follow-up',
  fOpd: 'Agency',
  fAction: 'Action',
  fCount: (n: number) => `${n} ${pl(n, 'task', 'tasks')}`,
  fDoneN: (n: number) => `${n} done`,
  fNew: 'new',
  fAgain: (d: string) => `Assigned again (same task earlier: ${d})`,
  fThread: (n: number) => `One pump matter with ${n} other ${pl(n, 'task', 'tasks')}; all close when the pumps arrive`,
  fXlink: { 'cek-berkas': 'Continue in Cek Berkas', 'siaga-wilayah': 'See in Siaga Wilayah' } as Record<'cek-berkas' | 'siaga-wilayah', string>,

  wTitle: 'Send a WhatsApp reminder',
  wTo: 'To',
  wNumber: 'fictional number',
  wDrafting: 'AI is drafting the message…',
  wSend: 'Send reminder',
  wSent: (t: string) => `Sent ${t}`,
  wClose: 'Close',
  wEdit: 'Edit the message before sending',
  wPreview: 'Message preview',
  wToast: (pic: string) => `Reminder sent to ${pic}`,
  wStaff: (opd: string) => `Implementing division head, ${opd}`,
  wFromOpd: (opd: string) => `Head of ${opd}`,
  wFromSetda: 'Regional Secretariat',

  aTitle: 'Ask Naskah Pintar',
  aLead: 'Ask about meetings, letters and follow-ups. Answers come from the data on screen.',
  aPlaceholder: 'E.g. which follow-ups are overdue?',
  aSend: 'Send',
  aSendLabel: 'Send the question',
  aStop: 'Stop',
  aInput: 'Question for the AI',
  aConversation: 'Conversation with the AI',
  aYou: 'You',
  aAi: 'AI',
  aSuggest: 'Suggested questions',
  aStarters: ['Which follow-ups are overdue?', 'How many letters still need a disposition?', 'What did the flood meeting decide today?', 'Sing durung rampung apa wae?'],
  aSteps: 'Agent steps',

  today: 'Today',
  tomorrow: 'Tomorrow',
  yesterday: 'Yesterday',
  dayFmt: (d: number) => (d > 0 ? `in ${d} days` : `${-d} days ago`),

  clockLabel: (t: string) => `Demo world clock ${t}`,

  ldLabel: 'Summary for the Regional Head',
  ldWaiting: (n: number) => `Waiting for your decision (${n})`,
  ldNone: 'No letter is waiting for your decision.',
  ldOpen: 'Read & approve',
  ldMeeting: 'Flood meeting 06:30',
  ldProgress: (run: number, done: number, n: number) => `${done} done · ${run} under way · of ${n} follow-ups`,
  ldNoMinutes: 'No minutes yet. Play its recording in the Meeting tab.',
  ldNoMinutesShort: 'no minutes yet',
  ldAllDone: (n: number) => `${n} of ${n} follow-ups done`,
  ldWaitingShort: (n: number) => `${n} ${pl(n, 'letter waits', 'letters wait')} for your decision`,
  ldMeetingShort: 'Flood meeting',
  ldExpand: 'Summary',
  ldCollapse: 'Fold',
  ldAll: (n: number) => `See all ${n} letters`,
  ldLateOld: (n: number, top: string, topN: number) => (n ? `Outside this meeting: ${n} older ${pl(n, 'follow-up is', 'follow-ups are')} overdue${top ? ` (most: ${top}, ${topN})` : ''}` : 'Outside this meeting: no follow-up is overdue'),
  ldLateSee: 'See the overdue ones',
  ldToMeeting: 'Go to Meeting',
  ldBoard: 'View the board',
  ldLate: (n: number) => (n ? `${n} agency ${pl(n, 'follow-up is', 'follow-ups are')} overdue` : 'No follow-up is overdue'),

  dayToast: (t: string) => `Agency updates up to ${t}`,
  dayMore: (n: number) => `…and ${n} more ${pl(n, 'update', 'updates')}`,
  daySee: 'View the board',
  dayNotes: {
    a4p: 'BPBD drafts the early warning for the riverside villages.',
    a5p: 'The Head of {kec} starts preparing {hall} for evacuation.',
    a2i: 'The loan of 4 pumps is approved; the pumps reach the flooded area. The {head}’s 09:15 pump instruction is done.',
    a1p: 'Public Works starts on the {desa} embankment; the team and 1,500 sandbags are on their way.',
    a4: 'BPBD broadcasts early warnings to the riverside villages.',
    a3p: 'Social Affairs starts verifying the 50 flood-aid files.',
    a2: 'The loan of 4 pumps is approved; the pumps reach the flooded area.',
    a5: '{hall} is ready as an evacuation point.',
    a6: 'The Head of {kec} reports the evacuation point ready.',
    a1: 'The {desa} embankment seepage is under control.',
    a3: 'Social Affairs finishes verifying the 50 aid files.',
    instr: 'The {head} sends an instruction about the pumps (memo in Incoming); PUPR’s pump memo is handled with it.',
  },
  daySeed: (title: string, opd: string) => `${opd} completes “${title}”.`,
  daySeedStart: (title: string, opd: string) => `${opd} starts work on “${title}”.`,

  mBenefit: (n: number) => ['30-minute meeting → minutes ready as the recording ends', `${n}/${n} follow-ups have an owner and a deadline`, '~2 hours of minute-taking saved (simulated estimate)'],
  mBenefitLabel: 'What this meeting produced',
  mBenefitPreLabel: 'What this meeting will produce',
  mBenefitPre: (n: number) => ['30-minute meeting → minutes in about 70 seconds (simulated)', `${n} follow-ups get an owner and a deadline automatically`, '~2 hours of minute-taking saved (simulated estimate)'],
  mMiniActs: (n: number, t: number) => `${n}/${t} tasks`,

  oConclusion: 'Conclusions',

  rLater: 'later today',
  rNoMeeting: 'Another meeting (not scheduled)',

  lSubmit: 'Submit to the Regional Secretary',
  lWaitSekda: 'Submitted to the Regional Secretary · awaiting approval (simulated e-signature)',
  lWaitHow: 'The Regional Secretary approves once the world clock has run a few minutes, or approve now as the Regional Secretary (simulated separation of duties).',
  lAsSekda: 'Approve as Regional Secretary (simulated)',
  lTrailInstr: (t: string) => `Handled through the Regional Head’s ${t} instruction`,
  lLinkInstr: (opd: string, no: number) => `${opd}: continue meeting follow-up no. ${no} (no new task).`,
  lTrail: 'Letter history (simulated)',
  lTrailReceived: (t: string) => `Received ${t}`,
  lTrailRead: (t: string, lo: number, hi: number) => `Read by the AI ${t} · OCR confidence ${lo}–${hi}%`,
  lTrailDraft: (t: string, edited: boolean) => `${edited ? 'Draft edited by the Secretariat' : 'AI draft unchanged'} · submitted ${t}`,
  lTrailApproved: (by: string, t: string) => `Approved by ${/^(Regent|Mayor|Regional|DIY|Assistant)/.test(by) ? 'the ' : ''}${by} ${t} · simulated e-signature`,
  lTrailDone: (by: string, t: string) => `Dispositioned by ${/^(Regent|Mayor|Regional|DIY|Assistant)/.test(by) ? 'the ' : ''}${by} ${t}`,
  lTrailTasks: (n: number) => `${n} ${pl(n, 'follow-up', 'follow-ups')} created`,
  lTrailLinked: (no: number) => `Linked to meeting follow-up no. ${no}`,
  lLinked: (no: number, pic: string, due: string) => `Already handled in the 06:30 meeting: follow-up no. ${no} · ${pic} · ${due}`,
  lLinkOpt: 'Link to the existing follow-up (no duplicate task)',
  lLinkedDone: (no: number) => `Linked to meeting follow-up no. ${no}; no duplicate task.`,
  lAwait: 'Awaiting the Secretariat’s disposition',
  lForUnit: 'Will be dispositioned to your agency',
  lLetterDate: 'Letter date',

  aTools: {
    group_by_opd: 'Source: follow-up board by agency',
    query_action_items: 'Source: follow-up list',
    query_letters: 'Source: incoming letters',
    extract_minutes: 'Source: meeting transcript',
    baca_transkrip: 'Reading the transcript',
    ocr_surat: 'Reading the scanned letter',
    classify_letter: 'Classifying the letter',
    draft_disposition: 'Disposition draft',
    draft_reminder: 'Reminder draft',
  },
  aToolOther: 'Source: Naskah Pintar data',
}

export const STR: Record<Lang, Dict> = { id, en }
export type NpDict = Dict

export function useStr(): Dict {
  return STR[useI18n().lang]
}

/* ------------------------------------------------------------------ agencies (OPD) */

/** English names for the region pack's OPD ids (the pack only carries Indonesian names). */
const OPD_EN: Record<string, string> = {
  bappeda: 'Planning Agency (Bappeda)',
  inspektorat: 'Inspectorate',
  pupr: 'Public Works (PUPR)',
  perkim: 'Housing Office',
  bpbd: 'Disaster Agency (BPBD)',
  disdukcapil: 'Civil Registry',
  dpmptsp: 'One-Stop Permit Office',
  bapenda: 'Revenue Agency',
  dinsos: 'Social Affairs (Dinsos)',
  dinkes: 'Health Office',
  disdik: 'Education Office',
  dlh: 'Environment Office',
  dishub: 'Transport Office',
  diskominfo: 'Communications Office',
  disperindag: 'Trade & Industry Office',
  diskopumkm: 'Cooperatives & SME Office',
  distan: 'Agriculture Office',
  satpolpp: 'Civil Service Police',
  ukpbj: 'Procurement Unit',
  'perumda-am': 'Water Utility',
  kecamatan: 'District office',
}
const OPD_ID_OVERRIDE: Record<string, string> = { kecamatan: 'Kecamatan' }

export function opdLabel(opd: { id: string; short: string } | undefined, opdId: string, lang: Lang, compact = false): string {
  if (lang === 'en') {
    const en = OPD_EN[opdId] ?? opd?.short ?? opdId
    return compact ? en.replace(/\s*\(.*\)$/, '') : en
  }
  // Tahap 14: a provinsi pack names its own unit office ("Kapanewon/Kemantren"), not the national "Kecamatan"
  return (PROV ? undefined : OPD_ID_OVERRIDE[opdId]) ?? opd?.short ?? opdId
}

const PIC_EN: Record<string, string> = {
  'Kadis PUPR': 'Head of Public Works',
  'Kepala Dinas PUPR': 'Head of Public Works',
  Kadinsos: 'Head of Social Affairs',
  'Kalaksa BPBD': 'Head of the Disaster Agency',
  'Kepala BPBD': 'Head of the Disaster Agency',
  'Kepala Dinsos': 'Head of Social Affairs',
  Camat: 'District Head',
  Panewu: 'Panewu',
  'Mantri Pamong Praja': 'Mantri Pamong Praja',
  Sekda: 'Regional Secretary',
  Bupati: 'Regent',
  'Wali Kota': 'Mayor',
  'Kepala Daerah': 'Regional Head',
}
/** common Indonesian agency short names → OPD id (PIC strings only carry the short name) */
const OPD_SHORT: Record<string, string> = {
  'dinas pupr': 'pupr', pupr: 'pupr', dishub: 'dishub', dinsos: 'dinsos', dinkes: 'dinkes', disdik: 'disdik', dlh: 'dlh', distan: 'distan',
  disperindag: 'disperindag', diskominfo: 'diskominfo', bappeda: 'bappeda', bpbd: 'bpbd', dpmptsp: 'dpmptsp', disperkim: 'perkim',
  'satpol pp': 'satpolpp', inspektorat: 'inspektorat', 'bagian pbj': 'ukpbj', 'dinas koperasi & umkm': 'diskopumkm', diskopumkm: 'diskopumkm',
  'paten kecamatan': 'kecamatan', kecamatan: 'kecamatan', bapenda: 'bapenda', disdukcapil: 'disdukcapil',
}
/** "Head of the Public Works office" style title from an OPD id */
function headOf(opdId: string): string | null {
  if (opdId === 'kecamatan') return 'Head of the district office'
  const en = OPD_EN[opdId]
  if (!en) return null
  return `Head of ${en}`
}
/** person in charge (titles only) in the UI language; "Kepala <agency>" reads through the agency's English name
 *  ("Head of Public Works (PUPR)") instead of a half-translated "Head of Dinas PUPR" */
/** spoken short titles in the meeting notes → the formal title the rest of the product uses (one name per PIC) */
const PIC_ID: Record<string, string> = { 'Kadis PUPR': 'Kepala Dinas PUPR', Kadinsos: 'Kepala Dinsos' }
export function picLabel(pic: string, lang: Lang, opdId?: string): string {
  if (lang === 'id') return PIC_ID[pic] ?? pic
  const hit = PIC_EN[pic]
  if (hit) return hit
  const camat = /^Camat (.+)$/.exec(pic)
  if (camat) return `Head of ${camat[1]} District`
  // DIY unit heads keep their local titles in English (Panewu, Mantri Pamong Praja)
  if (/^(Panewu|Mantri Pamong Praja) /.test(pic)) return pic
  const kep = /^Kepala (.+)$/.exec(pic)
  if (kep) {
    const known = OPD_SHORT[(kep[1] ?? '').toLowerCase()]
    const h = (known && headOf(known)) || (opdId && headOf(opdId))
    return h || `Head of ${kep[1]}`
  }
  return pic
}

/** a signer/sender title stored as plain text in the world (either language, or the kit's 'Kepala Daerah') → current language */
const TITLES: readonly (readonly [string, string])[] = [
  ['Kepala Daerah', 'Regional Head'],
  ['Sekda', 'Regional Secretary'],
  ['Bupati', 'Regent'],
  ['Wali Kota', 'Mayor'],
  ['Sekda a.n. Wali Kota', 'Regional Secretary for the Mayor'],
  [id.by.sekretariat, en.by.sekretariat],
  [id.by['kepala-daerah'], en.by['kepala-daerah']],
  [id.by['kepala-opd'], en.by['kepala-opd']],
]
/** letter senders that are titles (company names pass through as written) */
const SENDER_EN: Record<string, string> = {
  'Kepala Pelaksana BPBD': 'Head of the Disaster Agency',
  'Kepala Pelaksana BPBD Provinsi': 'Head of the Provincial Disaster Agency',
}
export function byText(by: string, lang: Lang): string {
  // DIY: the leader's seat is the Sekda (decision #37), never the Governor
  if (PROV && (by === 'Kepala Daerah' || by === 'Regional Head')) return lang === 'id' ? id.by['kepala-daerah'] : en.by['kepala-daerah']
  // the region's current signer titles first (setHeadTitle: a kota's Wali Kota, DIY's Sekda DIY)
  for (const k of Object.keys(id.by) as (keyof typeof id.by)[]) if (by === id.by[k] || by === en.by[k]) return lang === 'id' ? id.by[k] : en.by[k]
  for (const [i, e] of TITLES) if (by === i || by === e) return lang === 'id' ? i : e
  if (lang === 'en') {
    const hit = SENDER_EN[by]
    if (hit) return hit
    const desa = /^Kepala Desa (.+)$/.exec(by)
    if (desa) return `${desa[1]} Village Head`
    if (/^(Kepala|Camat|Kadis|Kadinsos|Kalaksa) /.test(by) || PIC_EN[by]) return picLabel(by, 'en')
  }
  return by
}

/* ------------------------------------------------------------------ Tahap 7: head of a kota */
/** the head-title strings of the dictionaries (a kabupaten's Bupati / Regent, the defaults above) */
const ORIG = {
  id: { role: id.roleNote['kepala-daerah'], by: { ...id.by }, opdWho: id.lOpdWho, addr: id.oAddr, nota: id.lNotaFrom, ld: id.ldLabel, fl: id.fLead },
  en: { role: en.roleNote['kepala-daerah'], by: { ...en.by }, opdWho: en.lOpdWho, addr: en.oAddr, nota: en.lNotaFrom, ld: en.ldLabel, fl: en.fLead },
}
/** Tahap 14: a provinsi pack is running (the kit's literal 'Kepala Daerah' reads as the Sekda, byText) */
let PROV = false
/** a kota is led by a Wali Kota (EN Mayor), a kabupaten by a Bupati (Regent); in DIY (a provinsi pack) approvals go to
 *  the Sekda DIY (`head`, region/gov.ts headTitle; never the Governor, contract §5): swap the head title in the role
 *  note, the signer titles, the OPD hint and the letterhead address (model.setMeetingRegion calls this on a region change) */
export function setHeadTitle(type: string | undefined, head: { id: string; en: string } = { id: 'Bupati', en: 'Regent' }): void {
  const kota = type === 'kota'
  const prov = type === 'provinsi'
  const sw = (v: string) =>
    kota
      ? v.replace(/Bupati/g, 'Wali Kota').replace(/Regent/g, 'Mayor')
      : prov
        ? v
            .replace('Sekda a.n. Bupati', `Asisten Sekda a.n. ${head.id}`)
            .replace('Sekda atau Bupati', head.id)
            .replace(/Bupati/g, head.id)
            .replace('Regional Secretary for the Regent', `Assistant Secretary for the ${head.en}`)
            .replace('the Regional Secretary or the Regent', `the ${head.en}`)
            .replace(/Regent/g, head.en)
            .replace(/Kepala Daerah/g, head.id)
            .replace(/Regional Head/g, head.en)
        : v
  PROV = prov
  for (const [d, o] of [[id, ORIG.id], [en, ORIG.en]] as const) {
    d.roleNote['kepala-daerah'] = sw(o.role)
    for (const k of Object.keys(o.by) as (keyof typeof d.by)[]) d.by[k] = sw(o.by[k])
    d.lOpdWho = sw(o.opdWho)
    d.lNotaFrom = sw(o.nota)
    d.ldLabel = sw(o.ld)
    d.fLead = sw(o.fl)
    /* the letterhead address: a kota's government centre, not a kabupaten's */
    d.oAddr = kota ? o.addr.replace(/Kabupaten/g, 'Kota').replace(/Regency/g, 'City') : prov ? o.addr.replace(/Kabupaten/g, 'Daerah').replace(/Regency/g, 'Regional') : o.addr
  }
}

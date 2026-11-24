/**
 * Hand-written content for the Daerah Istimewa Yogyakarta (provinsi) pack — NOT official data.
 *  - kabupaten: the 5 kabupaten/kota with their Kemendagri codes and local unit names (decision #39): kapanewon (head:
 *    panewu) + kalurahan (lurah) in the 4 kabupaten; kemantren (mantri pamong praja) + kelurahan in Kota Yogyakarta.
 *  - opd: common nomenclature (decision #38): `level: 'provinsi'` = an OPD of Pemda DIY ("BPBD DIY"), `level: 'kabupaten'`
 *    = the matching office of every kabupaten/kota (adminduk and licensing are kab/kota matters). Units only, never a
 *    person; not a copy of any SOTK.
 *  - services: "ringkasan umum" of national requirements (UU 24/2013 Adminduk, PP 5/2021 OSS-RBA, PP 16/2021 PBG …) in
 *    DIY wording (kalurahan, kapanewon/kemantren). A demo must say "ringkasan umum, cek ketentuan resmi".
 *  - languages.samples: CONTOH sentences in Basa Jawa (Mataraman / Yogyakarta style, ngoko and krama) written by the
 *    GAMADA team with ID + EN translations, not reviewed by a native speaker (decision #40). Fictional complaints, real
 *    place names. No earthquake or tsunami content (decision #41).
 *  - hazard notes: the lahar / flood / drought layers are SIMULATED derivations, never an official BPPTKG/BNPB map, and
 *    no figure is attributed to a real agency.
 */
import { SERVICES as NATIONAL } from './bojonegoro.mjs'

const KAP = { kecamatan: 'kapanewon', desa: 'kalurahan' }
/** Kemendagri order; ids are the prefixes of every kapanewon/kemantren id (docs/build/tahap14-contract.md §4) */
export const KABUPATEN = [
  { id: 'kulon-progo', name: 'Kabupaten Kulon Progo', shortName: 'Kulon Progo', kind: 'kabupaten', kemendagri: '34.01', terms: KAP, adm2: 'ID3401' },
  { id: 'bantul', name: 'Kabupaten Bantul', shortName: 'Bantul', kind: 'kabupaten', kemendagri: '34.02', terms: KAP, adm2: 'ID3402' },
  { id: 'gunungkidul', name: 'Kabupaten Gunungkidul', shortName: 'Gunungkidul', kind: 'kabupaten', kemendagri: '34.03', terms: KAP, adm2: 'ID3403' },
  { id: 'sleman', name: 'Kabupaten Sleman', shortName: 'Sleman', kind: 'kabupaten', kemendagri: '34.04', terms: KAP, adm2: 'ID3404' },
  // a kota has only kelurahan, so `desa` is never used there (the contract keeps the default word)
  { id: 'yogyakarta', name: 'Kota Yogyakarta', shortName: 'Yogyakarta', kind: 'kota', kemendagri: '34.71', terms: { kecamatan: 'kemantren', desa: 'desa' }, adm2: 'ID3471' },
]

const P = 'provinsi'
const K = 'kabupaten'
export const OPD = [
  { id: 'bappeda', name: 'Badan Perencanaan Pembangunan Daerah DIY', short: 'Bappeda DIY', level: P },
  { id: 'inspektorat', name: 'Inspektorat Daerah DIY', short: 'Inspektorat DIY', level: P },
  { id: 'pupr', name: 'Dinas Pekerjaan Umum, Perumahan dan Energi Sumber Daya Mineral DIY', short: 'Dinas PUPESDM DIY', level: P },
  { id: 'bpbd', name: 'Badan Penanggulangan Bencana Daerah DIY', short: 'BPBD DIY', level: P },
  { id: 'disdukcapil', name: 'Dinas Kependudukan dan Pencatatan Sipil kabupaten/kota', short: 'Disdukcapil kab/kota', level: K },
  { id: 'dpmptsp', name: 'Dinas Penanaman Modal dan Pelayanan Terpadu Satu Pintu kabupaten/kota', short: 'DPMPTSP kab/kota', level: K },
  { id: 'bapenda', name: 'Badan Keuangan dan Aset Daerah kabupaten/kota', short: 'BKAD kab/kota', level: K },
  { id: 'dinsos', name: 'Dinas Sosial DIY', short: 'Dinsos DIY', level: P },
  { id: 'dinkes', name: 'Dinas Kesehatan DIY', short: 'Dinkes DIY', level: P },
  { id: 'disdik', name: 'Dinas Pendidikan, Pemuda dan Olahraga DIY', short: 'Disdikpora DIY', level: P },
  { id: 'dlh', name: 'Dinas Lingkungan Hidup dan Kehutanan DIY', short: 'DLHK DIY', level: P },
  { id: 'dishub', name: 'Dinas Perhubungan DIY', short: 'Dishub DIY', level: P },
  { id: 'diskominfo', name: 'Dinas Komunikasi dan Informatika DIY', short: 'Diskominfo DIY', level: P },
  { id: 'disperindag', name: 'Dinas Perindustrian dan Perdagangan DIY', short: 'Disperindag DIY', level: P },
  { id: 'diskopumkm', name: 'Dinas Koperasi dan Usaha Kecil Menengah DIY', short: 'Dinas Koperasi dan UKM DIY', level: P },
  { id: 'distan', name: 'Dinas Pertanian dan Ketahanan Pangan DIY', short: 'DPKP DIY', level: P },
  { id: 'satpolpp', name: 'Satuan Polisi Pamong Praja DIY', short: 'Satpol PP DIY', level: P },
  { id: 'ukpbj', name: 'Biro Pengadaan Barang dan Jasa Sekretariat Daerah DIY', short: 'Biro PBJ Setda DIY', level: P },
  { id: 'perumda-am', name: 'Perusahaan Umum Daerah Air Minum kabupaten/kota', short: 'PDAM kab/kota', level: K },
  { id: 'kecamatan', name: 'Kapanewon/Kemantren (layanan administrasi terpadu)', short: 'Kapanewon/Kemantren', level: K },
]

/** national requirement summaries in DIY wording; adminduk + licensing at the kab/kota offices (decision #38).
 *  No Mal Pelayanan Publik is used as a channel (none is mapped in the pack), so 'mpp' → 'dinas'. */
const WORD = [
  [/dari desa \/ rumah sakit/, 'dari kalurahan/kelurahan / rumah sakit'],
  [/rekomendasi desa/, 'rekomendasi kalurahan'],
  [/dari desa \(bila diminta\)/, 'dari kalurahan (bila diminta)'],
  [/Pengantar desa \/ kelurahan/, 'Pengantar kalurahan / kelurahan'],
  [/Pengantar RT\/RW dan desa/, 'Pengantar RT/RW dan kalurahan/kelurahan'],
]
const OPD_FIX = { pbg: 'dpmptsp', 'izin-usaha-mikro': 'dpmptsp' }
const fix = (s) => WORD.reduce((a, [re, to]) => a.replace(re, to), s)
export const SERVICES = NATIONAL.map((s) => ({
  ...s,
  requirements: s.requirements.map((r) => ({ id: fix(r.id), en: r.en })),
  channel: s.channel === 'mpp' ? 'dinas' : s.channel,
  opdId: OPD_FIX[s.id] ?? s.opdId,
}))

/** editorial main sector per kapanewon/kemantren id (simulated summary, not statistics); default 'Pertanian' */
export const MAIN_SECTOR = {
  'kulon-progo-temon': 'Transportasi udara dan pertanian',
  'kulon-progo-wates': 'Perdagangan dan pemerintahan',
  'kulon-progo-kokap': 'Pertanian lahan kering dan wisata waduk',
  'kulon-progo-sentolo': 'Industri dan pertanian',
  'bantul-bantul': 'Perdagangan dan pemerintahan',
  'bantul-kretek': 'Pariwisata pantai dan perikanan',
  'bantul-imogiri': 'Kerajinan dan pertanian',
  'bantul-kasihan': 'Kerajinan dan jasa',
  'bantul-sewon': 'Jasa pendidikan dan perdagangan',
  'bantul-banguntapan': 'Perdagangan dan jasa',
  'gunungkidul-wonosari': 'Perdagangan dan pemerintahan',
  'gunungkidul-tepus': 'Pariwisata pantai dan pertanian lahan kering',
  'gunungkidul-tanjungsari': 'Pariwisata pantai dan pertanian lahan kering',
  'gunungkidul-girisubo': 'Pertanian lahan kering dan perikanan',
  'sleman-depok': 'Jasa pendidikan dan akomodasi',
  'sleman-mlati': 'Jasa kesehatan dan perdagangan',
  'sleman-ngaglik': 'Perdagangan dan jasa',
  'sleman-gamping': 'Perdagangan dan jasa',
  'sleman-kalasan': 'Pariwisata candi dan perdagangan',
  'sleman-prambanan': 'Pariwisata candi dan pertanian',
  'sleman-sleman': 'Perdagangan dan pemerintahan',
  'sleman-pakem': 'Pariwisata lereng Merapi dan pertanian',
  'sleman-turi': 'Pertanian salak dan pariwisata',
  'sleman-cangkringan': 'Pertanian, sapi perah dan wisata lereng Merapi',
}
/** Kota Yogyakarta: every kemantren gets this unless listed above */
export const MAIN_SECTOR_KOTA = 'Perdagangan dan jasa'
Object.assign(MAIN_SECTOR, {
  'yogyakarta-gondomanan': 'Perdagangan pasar dan pariwisata',
  'yogyakarta-danurejan': 'Perdagangan dan pariwisata',
  'yogyakarta-gedongtengen': 'Akomodasi dan perdagangan',
  'yogyakarta-kraton': 'Pariwisata budaya',
  'yogyakarta-gondokusuman': 'Jasa pendidikan dan perdagangan',
})

/** "contoh" greetings (ngoko + krama), labelled in the pack sources */
const g = (text, id, en) => ({ lang: 'jv', text, id, en })
export const GREETINGS = [
  g('Sugeng enjing, Bapak/Ibu. Wonten ingkang saged kula biyantu?', 'Selamat pagi, Bapak/Ibu. Ada yang bisa saya bantu?', 'Good morning. How can I help you?'),
  g('Piye kabare, Lur? Ana sing isa dibantu?', 'Apa kabar, Saudara? Ada yang bisa dibantu?', 'How are you? Is there anything we can help with?'),
  g('Matur nuwun sampun lapor. Laporan panjenengan sampun kula tampi.', 'Terima kasih sudah melapor. Laporan Anda sudah kami terima.', 'Thank you for reporting. We have received your report.'),
  g('Nyuwun pangapunten, wonten foto kaliyan lokasinipun?', 'Mohon maaf, ada foto dan lokasinya?', 'Sorry, do you have a photo and the location?'),
  g('Sugeng rawuh, kula siap mbiyantu panjenengan.', 'Selamat datang, saya siap membantu Anda.', 'Welcome, I am here to help you.'),
]

/** ≥ 12 "contoh" complaint templates, ngoko (n) and krama (k) mixed, ≥ 3 banjir incl. lahar dingin on the Gendol/Boyong */
const t = (id, category, urgency, text, tid, ten) => ({ id, lang: 'jv', category, text, translation: { id: tid, en: ten }, urgency })
export const COMPLAINTS = [
  t('banjir-code-cokrodiningratan', 'banjir', 'tinggi',
    'Kali Code mundhak banter, banyune wis tekan talud ing Cokrodiningratan. Warga bantaran njaluk tulung dibantu ngungsi.',
    'Kali Code naik cepat, airnya sudah sampai talud di Cokrodiningratan. Warga bantaran minta tolong dibantu mengungsi.',
    'The Code river is rising fast and has reached the embankment wall in Cokrodiningratan. Riverbank residents ask for help to evacuate.'),
  t('banjir-code-terban', 'banjir', 'tinggi',
    'Nyuwun pirsa, toya Kali Code sampun mlebet griya ing Terban. Menapa sampun wonten posko?',
    'Mohon info, air Kali Code sudah masuk rumah di Terban. Apakah sudah ada posko?',
    'Please advise: the Code river has entered homes in Terban. Is there a relief post yet?'),
  t('banjir-gendol-glagaharjo', 'banjir', 'tinggi',
    'Kali Gendol banjir lahar, wedhi lan watu kegawa nganti cedhak dalan Glagaharjo. Truk pasir aja liwat dhisik.',
    'Kali Gendol banjir lahar, pasir dan batu terbawa sampai dekat jalan Glagaharjo. Truk pasir jangan lewat dulu.',
    'Lahar flood on the Gendol: sand and rocks have washed down close to the Glagaharjo road. Sand trucks should not pass for now.'),
  t('banjir-boyong-hargobinangun', 'banjir', 'sedang',
    'Toya Kali Boyong buthek saha banter, kreteg alit ing Hargobinangun meh kebanjiran. Nyuwun dipun pantau.',
    'Air Kali Boyong keruh dan deras, jembatan kecil di Hargobinangun hampir terendam. Mohon dipantau.',
    'The Boyong is muddy and fast; the small bridge in Hargobinangun is nearly under water. Please monitor it.'),
  t('air-bersih-semanu', 'air-bersih', 'tinggi',
    'Wis rong minggu sumur asat ing Semanu. Warga butuh kiriman banyu resik, sing paling butuh wong tuwa lan bocah.',
    'Sudah dua minggu sumur kering di Semanu. Warga butuh kiriman air bersih, yang paling butuh lansia dan anak-anak.',
    'Wells in Semanu have been dry for two weeks. Residents need clean-water deliveries, most of all the elderly and children.'),
  t('jalan-rusak-hargowilis', 'jalan-rusak', 'sedang',
    'Dalan munggah menyang Waduk Sermo ing Hargowilis bolong-bolong, mbebayani kanggo motor yen bengi.',
    'Jalan naik ke Waduk Sermo di Hargowilis berlubang-lubang, berbahaya untuk motor kalau malam.',
    'The road up to Sermo Reservoir in Hargowilis is full of potholes and dangerous for motorbikes at night.'),
  t('sampah-ngupasan', 'sampah', 'sedang',
    'Sampah numpuk ing pinggir Pasar Beringharjo wiwit wingi, ambune nganti tekan dalan.',
    'Sampah menumpuk di pinggir Pasar Beringharjo sejak kemarin, baunya sampai ke jalan.',
    'Rubbish has been piling up beside Beringharjo Market since yesterday; the smell reaches the street.'),
  t('pju-ringinharjo', 'pju', 'rendah',
    'Lampu dalan ing Ringinharjo mati telung dina, dalane peteng.',
    'Lampu jalan di Ringinharjo mati tiga hari, jalannya gelap.',
    'Street lights in Ringinharjo have been out for three days; the road is dark.'),
  t('pohon-tumbang-caturtunggal', 'pohon-tumbang', 'tinggi',
    'Wit gedhe ambruk ing Caturtunggal, nutup dalan lan kabel listrik pedhot.',
    'Pohon besar tumbang di Caturtunggal, menutup jalan dan kabel listrik putus.',
    'A big tree has fallen in Caturtunggal, blocking the road and bringing down a power line.'),
  t('adminduk-sumberagung', 'adminduk', 'rendah',
    'Nyuwun pirsa, damel KTP-el enggal punika saged wonten kapanewon menapa kedah dhateng Disdukcapil?',
    'Mohon info, membuat KTP-el baru bisa di kapanewon atau harus ke Disdukcapil?',
    'Could you tell me whether a new e-ID card can be made at the kapanewon office or only at Disdukcapil?'),
  t('kesehatan-tepus', 'kesehatan', 'sedang',
    'Puskesmas ing Tepus kebak, akeh bocah demam. Apa ana dokter tambahan?',
    'Puskesmas di Tepus penuh, banyak anak demam. Apakah ada dokter tambahan?',
    'The health centre in Tepus is full and many children have a fever. Is there an extra doctor?'),
  t('bansos-parangtritis', 'bansos', 'sedang',
    'Simbah kula ing Parangtritis dereng nampi bantuan sembako wulan punika.',
    'Nenek saya di Parangtritis belum menerima bantuan sembako bulan ini.',
    "My grandmother in Parangtritis has not received this month's food aid."),
  t('pungli-kalurahan', 'pungli', 'sedang',
    'Nyuwun sewu, nalika ngurus surat pindah wonten kantor kalurahan, kula dipunsuwuni arta tanpa kuitansi. Menapa pancen wonten biayanipun?',
    'Mohon maaf, waktu mengurus surat pindah di kantor kalurahan, saya dimintai uang tanpa kuitansi. Apakah memang ada biayanya?',
    'Excuse me: when I processed a moving letter at the kalurahan office I was asked for money without a receipt. Is there really a fee?'),
  t('sekolah-atap-dlingo', 'sekolah', 'tinggi',
    'Payon kelas SD ing Dlingo bocor lan kayune wis growong, bocah-bocah wedi yen udan deres.',
    'Atap kelas SD di Dlingo bocor dan kayunya sudah keropos, anak-anak takut kalau hujan deras.',
    'The primary-school classroom roof in Dlingo leaks and the timber is rotten; the children are scared in heavy rain.'),
]

/** labels of the simulated hazard layers (sources notes, feature notes) */
export const HAZARD_NOTE = {
  flood: 'zona risiko turunan (simulasi), bukan peta resmi BNPB',
  lahar: 'koridor lahar dingin turunan (simulasi), bukan peta resmi BPPTKG/BNPB',
  drought: 'zona rawan kekeringan turunan (simulasi), bukan peta resmi BNPB',
}

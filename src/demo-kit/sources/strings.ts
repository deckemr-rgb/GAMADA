/**
 * demo-kit/sources/strings.ts — bilingual strings of the shared source UI (Radar Isu + Pantau Merek). Every visible
 * string exists in Indonesian and English. Lane B owns this file; keys may be added, not renamed (other lanes read them).
 */
import { useI18n } from '../../lib/i18n'
import type { FactVerdict, SourceHealth, EvidenceStepKind, Bi } from '../world/types'

export type Lang = 'id' | 'en'

/** fill {key} placeholders */
export const fillStr = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))

const ID = {
  // badges
  simBadge: 'Data simulasi',
  simWatermark: 'SIMULASI',
  liveBadge: 'Data live · diperbarui {t}',
  simNote: 'Akun, media dan lembaga cek fakta di sini fiktif. Nama platform hanya menunjukkan jenis kanal.',

  // source table ("Siapa yang memberitakan")
  tableTitle: 'Siapa yang memberitakan',
  tableCaption: 'Sumber cerita "{c}", {n} unggahan',
  tableCaptionPlain: '{c}, {n} unggahan',
  colPlatform: 'Platform',
  colPublisher: 'Penerbit atau akun',
  colTitle: 'Judul atau cuplikan',
  colTime: 'Waktu',
  colEngagement: 'Interaksi',
  colReach: 'Jangkauan',
  colAction: 'Sumber',
  openSource: 'Buka sumber',
  openSourceOf: 'Buka sumber dari {p}',
  firstPost: 'Unggahan pertama',
  filterPlatform: 'Filter platform',
  filterAll: 'Semua',
  sortLabel: 'Urutkan',
  sortNewest: 'Terbaru',
  sortBiggest: 'Jangkauan terbesar',
  emptySources: 'Belum ada sumber untuk filter ini.',
  showMore: 'Tampilkan {n} lagi',
  likes: 'suka',
  comments: 'komentar',
  shares: 'bagikan',
  views: 'tayangan',
  likes1: 'suka',
  comments1: 'komentar',
  shares1: 'bagikan',
  views1: 'tayangan',

  // preview card
  previewTitle: 'Pratinjau unggahan',
  duration: 'Durasi {d}',
  videoLabel: 'Video {p}, durasi {d}',
  thumbAlt: 'Ilustrasi unggahan {p} (bukan foto asli)',

  // platform breakdown
  breakdownTitle: 'Rincian per platform',
  breakdownCaption: 'Volume dan sentimen per platform',
  breakdownRow: '{p}: {n} unggahan, {neg} negatif, {neu} netral, {pos} positif',
  sentNeg: 'Negatif',
  sentNeu: 'Netral',
  sentPos: 'Positif',

  // spread timeline
  timelineTitle: 'Linimasa sebaran',
  timelineCaption: 'Unggahan per jam per platform, dari klaim sampai pemulihan sentimen',
  timelineHour: '{h}: {n} unggahan',

  // fact check
  factTitle: 'Cek fakta',
  factNone: 'Belum ada cek fakta yang cocok. Status: perlu verifikasi.',
  factBy: 'oleh {p}',
  factOpen: 'Buka hasil cek fakta',
  reviewPending: 'Perlu verifikasi',
  reviewDone: 'Ditinjau Humas',

  // choropleth
  mapTitle: 'Sebaran wilayah',
  mapCaption: 'Volume isu per kecamatan',
  mapLoading: 'Memuat peta kecamatan…',
  mapEmpty: 'Belum ada unggahan yang menyebut kecamatan.',
  mapRow: 'Kec. {k}: {n} unggahan',

  // source health
  healthTitle: 'Kesehatan sumber',
  healthCaption: 'Status, latensi, jumlah dan pembaruan terakhir tiap sumber',
  colSource: 'Sumber',
  colStatus: 'Status',
  colLatency: 'Latensi',
  colCount: 'Jumlah hari ini',
  colUpdated: 'Diperbarui',
  latencyMs: '{n} md',
  latencyS: '{n} dtk',
  factSource: 'Cek fakta',

  // in-demo preview page
  previewDialog: 'Pratinjau sumber (simulasi)',
  previewLead: 'Halaman ini tiruan di dalam demo. Alamatnya memakai domain fiktif dan tidak membuka situs mana pun.',
  previewAddress: 'Alamat fiktif',
  previewPublished: 'Terbit {t}',
  previewClose: 'Tutup pratinjau',
  copyLink: 'Salin alamat',
  copied: 'Alamat disalin',

  // added (lane B, final panels)
  tableShown: 'Menampilkan {n} dari {m} sumber',
  showLess: 'Tampilkan lebih sedikit',
  engagementAria: '{v} tayangan, {l} suka, {c} komentar, {s} dibagikan',
  firstPostNote: 'Unggahan paling awal yang terlacak',
  maskedNote: 'Akun warga biasa disamarkan; media dan akun resmi ditulis utuh.',
  sentLabel: 'Sentimen',
  textPost: 'Unggahan teks',
  photoPost: 'Unggahan foto',
  articlePost: 'Artikel',
  videoPost: 'Video',
  breakdownTotal: '{n} {posts} dari {p} {platforms}',
  donutTitle: 'Porsi volume per platform',
  donutOther: 'Lainnya',
  breakdownPick: '{row}. Saring tabel sumber ke {p}',
  reachShort: 'jangkauan {n}',
  timelineSteps: 'Tahapan narasi',
  timelineSentiment: 'Garis: indeks sentimen kumulatif (−100…100)',
  timelineSummary: 'Puncak: {n} unggahan pada jam {h}; {s} dari 6 tahap sudah terjadi.',
  timelineEmpty: 'Belum ada sebaran tercatat pada jam dunia ini.',
  stepPending: 'belum terjadi',
  colHour: 'Jam',
  colPosts: 'Unggahan',
  factRule: 'Label “hoaks” hanya dipakai bila cocok dengan cek fakta atau data resmi dan sudah ditinjau Humas. Sebelum itu statusnya “perlu verifikasi”.',
  factNoneTopic: 'Cerita ini tidak memuat klaim yang perlu dicek fakta. Bila muncul klaim baru, hasil cek fakta tampil di sini.',
  factPending: 'Lembaga cek fakta belum menerbitkan hasil. Status: perlu verifikasi.',
  factFictional: 'lembaga fiktif',
  mapLegend: 'Unggahan per kecamatan',
  mapZero: 'Tidak disebut',
  mapFail: 'Peta kecamatan gagal dimuat. Tabel di bawah tetap lengkap.',
  mapSummary: '{n} kecamatan disebut; terbanyak Kec. {k} ({c} unggahan).',
  mapTable: 'Tabel unggahan per kecamatan',
  colKec: 'Kecamatan',
  mapUnplaced: '{n} unggahan tidak menyebut kecamatan dan tidak dipetakan.',
  mapPick: 'Kec. {k}: {n} unggahan',
  healthSummary: '{ok} normal · {slow} lambat · {bad} gangguan',
  healthAgo: '{n} mnt lalu',
  healthJustNow: 'baru saja',
  healthNote: 'Simulasi: angka dihitung dari unggahan di layar, tidak ada pengumpulan data dari internet.',
  previewBack: 'Kembali',
  previewNotReal: 'Bukan situs nyata',
  previewBy: 'oleh {p}',
  previewDomain: 'Domain fiktif (.example)',
  copyFail: 'Salin manual dari kolom alamat',

  // added (final fixes)
  previewPseudo: 'Bagian akun pada alamat ini adalah nama samaran yang dibuat saat data dikumpulkan; akun aslinya tidak disimpan.',
  followUp: 'Pascaklarifikasi',
  followUpNote: 'Unggahan setelah klarifikasi (bantahan atau liputan lanjutan), bukan penyebar klaim',
  mapSummary1: '{n} kecamatan disebut; terbanyak Kec. {k} ({c} unggahan).',
  latencyTypical: 'biasanya ±{n}',
  healthRule: '“Lambat” berarti latensi lebih dari 1,5 kali latensi biasa sumber itu.',
  noClaim: 'Tanpa klaim',
}
export type SourceStrings = typeof ID

const EN: SourceStrings = {
  simBadge: 'Simulated data',
  simWatermark: 'SIMULATION',
  liveBadge: 'Live data · updated {t}',
  simNote: 'Accounts, outlets and fact-check organisations here are fictional. Platform names only show the channel type.',

  tableTitle: 'Who is reporting it',
  tableCaption: 'Sources of the story "{c}", {n} posts',
  tableCaptionPlain: '{c}, {n} posts',
  colPlatform: 'Platform',
  colPublisher: 'Publisher or account',
  colTitle: 'Title or excerpt',
  colTime: 'Time',
  colEngagement: 'Engagement',
  colReach: 'Reach',
  colAction: 'Source',
  openSource: 'Open source',
  openSourceOf: 'Open source from {p}',
  firstPost: 'First post',
  filterPlatform: 'Filter by platform',
  filterAll: 'All',
  sortLabel: 'Sort',
  sortNewest: 'Newest',
  sortBiggest: 'Largest reach',
  emptySources: 'No sources for this filter yet.',
  showMore: 'Show {n} more',
  likes: 'likes',
  comments: 'comments',
  shares: 'shares',
  views: 'views',
  likes1: 'like',
  comments1: 'comment',
  shares1: 'share',
  views1: 'view',

  previewTitle: 'Post preview',
  duration: 'Duration {d}',
  videoLabel: '{p} video, duration {d}',
  thumbAlt: 'Illustration of a {p} post (not the original image)',

  breakdownTitle: 'By platform',
  breakdownCaption: 'Volume and sentiment per platform',
  breakdownRow: '{p}: {n} posts, {neg} negative, {neu} neutral, {pos} positive',
  sentNeg: 'Negative',
  sentNeu: 'Neutral',
  sentPos: 'Positive',

  timelineTitle: 'Spread timeline',
  timelineCaption: 'Posts per hour per platform, from the claim to the sentiment recovery',
  timelineHour: '{h}: {n} posts',

  factTitle: 'Fact check',
  factNone: 'No matching fact check yet. Status: needs verification.',
  factBy: 'by {p}',
  factOpen: 'Open the fact check',
  reviewPending: 'Needs verification',
  reviewDone: 'Reviewed by the Comms Office',

  mapTitle: 'Where it spreads',
  mapCaption: 'Issue volume per district',
  mapLoading: 'Loading the district map…',
  mapEmpty: 'No post names a district yet.',
  mapRow: '{k}: {n} posts',

  healthTitle: 'Source health',
  healthCaption: 'Status, latency, count and last update of each source',
  colSource: 'Source',
  colStatus: 'Status',
  colLatency: 'Latency',
  colCount: 'Today',
  colUpdated: 'Updated',
  latencyMs: '{n} ms',
  latencyS: '{n} s',
  factSource: 'Fact check',

  previewDialog: 'Source preview (simulation)',
  previewLead: 'This page is a mock-up inside the demo. Its address uses a fictional domain and opens no website.',
  previewAddress: 'Fictional address',
  previewPublished: 'Published {t}',
  previewClose: 'Close preview',
  copyLink: 'Copy address',
  copied: 'Address copied',

  tableShown: 'Showing {n} of {m} sources',
  showLess: 'Show fewer',
  engagementAria: '{v} views, {l} likes, {c} comments, {s} shares',
  firstPostNote: 'Earliest post traced',
  maskedNote: 'Ordinary citizens’ handles are masked; outlets and official accounts are shown in full.',
  sentLabel: 'Sentiment',
  textPost: 'Text post',
  photoPost: 'Photo post',
  articlePost: 'Article',
  videoPost: 'Video',
  breakdownTotal: '{n} {posts} from {p} {platforms}',
  donutTitle: 'Share of volume per platform',
  donutOther: 'Other',
  breakdownPick: '{row}. Filter the source table to {p}',
  reachShort: 'reach {n}',
  timelineSteps: 'Narrative steps',
  timelineSentiment: 'Line: cumulative sentiment index (−100…100)',
  timelineSummary: 'Peak: {n} posts in the hour from {h}; {s} of 6 steps have happened.',
  timelineEmpty: 'No spread recorded at this world time yet.',
  stepPending: 'not yet',
  colHour: 'Hour',
  colPosts: 'Posts',
  factRule: 'The label “hoax” is only used once a fact check or official data matches and the Comms Office has reviewed it. Until then the status is “needs verification”.',
  factNoneTopic: 'This story carries no claim that needs a fact check. If a new claim appears, fact checks show up here.',
  factPending: 'No fact-check organisation has published a verdict yet. Status: needs verification.',
  factFictional: 'fictional organisation',
  mapLegend: 'Posts per district',
  mapZero: 'Not named',
  mapFail: 'The district map failed to load. The table below is still complete.',
  mapSummary: '{n} districts named; most in {k} ({c} posts).',
  mapTable: 'Posts per district (table)',
  colKec: 'District',
  mapUnplaced: '{n} posts name no district and are not mapped.',
  mapPick: '{k}: {n} posts',
  healthSummary: '{ok} OK · {slow} slow · {bad} degraded',
  healthAgo: '{n} min ago',
  healthJustNow: 'just now',
  healthNote: 'Simulation: counts come from the posts on screen; nothing is collected from the internet.',
  previewBack: 'Back',
  previewNotReal: 'Not a real website',
  previewBy: 'by {p}',
  previewDomain: 'Fictional domain (.example)',
  copyFail: 'Copy it by hand from the address field',

  previewPseudo: 'The account part of this address is a pseudonym created at collection; the real account is not stored.',
  followUp: 'After clarification',
  followUpNote: 'A post after the clarification (a rebuttal or follow-up coverage), not a spreader of the claim',
  mapSummary1: '{n} district named; most in {k} ({c} posts).',
  latencyTypical: 'usually ≈ {n}',
  healthRule: '“Slow” means a latency above 1.5 times that source’s usual latency.',
  noClaim: 'No claim',
}

export const SOURCE_STR: Record<Lang, SourceStrings> = { id: ID, en: EN }

/** an engagement unit after its number: singular for exactly 1 (English "1 comment"; Indonesian has one form) */
export const metricUnit = (t: SourceStrings, k: 'views' | 'likes' | 'comments' | 'shares', n: number): string => (n === 1 ? t[`${k}1`] : t[k])

export function useSourceStr(): { t: SourceStrings; lang: Lang } {
  const { lang } = useI18n()
  return { t: SOURCE_STR[lang], lang }
}

export const VERDICT_LABEL: Record<FactVerdict, Bi> = {
  salah: { id: 'Salah', en: 'False' },
  menyesatkan: { id: 'Menyesatkan', en: 'Misleading' },
  'sebagian-benar': { id: 'Sebagian benar', en: 'Partly true' },
  benar: { id: 'Benar', en: 'True' },
  'belum-terbukti': { id: 'Belum terbukti', en: 'Unproven' },
}

export const HEALTH_LABEL: Record<SourceHealth, Bi> = {
  ok: { id: 'Normal', en: 'OK' },
  lambat: { id: 'Lambat', en: 'Slow' },
  gangguan: { id: 'Gangguan', en: 'Degraded' },
  mati: { id: 'Mati', en: 'Down' },
  menunggu: { id: 'Menunggu', en: 'Waiting' },
}

export const STEP_LABEL: Record<EvidenceStepKind, Bi> = {
  klaim: { id: 'Klaim', en: 'Claim' },
  sebaran: { id: 'Sebaran', en: 'Spread' },
  bukti: { id: 'Bukti pembanding', en: 'Counter-evidence' },
  'cek-fakta': { id: 'Cek fakta', en: 'Fact check' },
  klarifikasi: { id: 'Klarifikasi', en: 'Clarification' },
  pemulihan: { id: 'Pemulihan sentimen', en: 'Sentiment recovery' },
}

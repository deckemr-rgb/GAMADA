/**
 * demos/radar-isu/sources.ts — the simulated SOURCE layer of Radar Isu (contract docs/build/tahap11-contract.md,
 * owner: lane A). Pure and deterministic: everything is derived from the world seed and the mention id (never from
 * processing order, Math.random or the wall clock), so the same world shows the same links, platforms and numbers on
 * every machine and after every reload, and no field is ever stored in the world (the 17 other demos carry nothing).
 *
 *  - enrichMention / enrichedMentions: Mention → + url (.example), platform, title, thumbnail, lang, engagement,
 *    publishedAt / collectedAt (world TimeMap), origin 'sim', publisherKind, matchedKeyword, storyId, kecamatanId;
 *  - enrichHoax: HoaxAlert → + sourcePosts, factChecks (fictional organisations), evidenceTrail, reviewStatus, storyId;
 *  - sourceStatuses: the source health rows (replaces the made-up "dipindai N unggahan" counter);
 *  - storyIdForFocus: `?focus=` of a story, a hoax alert or a mention → the Story id.
 *
 * Realism model (simulated, documented so nobody mistakes it for measured data):
 *  - platform per post: a weighted pick consistent with the coarse kind (berita → news | web, forum → forum, sosmed →
 *    one of the six social / video platforms), the weights leaning per topic (flood and rumour posts travel more on
 *    video and Facebook groups, prices on Instagram and Facebook, public services on X and Threads);
 *  - engagement: views = reach × a per-platform play factor × a heavy-tailed (log-normal) draw; likes, comments and
 *    shares as per-platform rates of the views / likes; rumour posts are shared and argued about more;
 *  - collection lag: within the poll interval of the source (news ≤ 5 min, social ≤ 15 min, as the live target);
 *  - publisher kind: news / web outlets are media, named community accounts are 'komunitas', every other handle and
 *    every account that spreads a rumour is an ordinary citizen ('warga', masked on screen, spec §7.3); a citizen's
 *    post link carries a seed-salted pseudonym ('@warga-k3f9qa'), never the handle (hashed at collection).
 *
 * Honesty: outlets and accounts come from the world's fictional lists; links use the reserved `.example` TLD and are
 * opened in-demo only; fact-check organisations are SIM_FACT_CHECKERS (fictional, labelled simulasi in the UI); no
 * link ever points at a real outlet, platform account or government domain.
 */
import { isoDay, rows, tableFrom } from '../../demo-kit/world/util'
import { minuteToIso, timeMapOf } from '../../demo-kit/world/timemap'
import type {
  Bi,
  Engagement,
  EvidenceStep,
  FactCheck,
  FactVerdict,
  HoaxAlert,
  HoaxSourcePost,
  Mention,
  Minutes,
  Platform,
  PostLang,
  PublisherKind,
  SourceHealth,
  SourceStatus,
  Table,
  ThumbSpec,
  WorldState,
} from '../../demo-kit/world/types'
import { PLATFORMS, PLATFORM_LABEL, SIM_FACT_CHECKERS, factCheckHost, kindOfPlatform, pseudonymOf, simPostUrl, slugCut } from '../../demo-kit/sources/platforms'
import { RECOVERY_MIN, recoveryOf, signedIdx } from './model'
import { platformOf, publisherKindOf, storyIdOf, unit } from './source-ids'

/** the parts of the world the source layer reads */
export type SourceWorld = Pick<WorldState, 'seed' | 'day' | 'region' | 'mentions' | 'hoaxAlerts' | 'meta'>

/* ------------------------------------------------------------------ deterministic helpers */

// ids, `?focus=` and platform live in the light module (first-load code imports them from there); re-exported here
export { COMMUNITY_ACCOUNTS, isStoryId, platformOf, publisherKindOf, storyIdForFocus, storyIdOf } from './source-ids'

const between = (seed: number, key: string, lo: number, hi: number): number => Math.round(lo + unit(seed, key) * (hi - lo))
const range = (seed: number, key: string, lo: number, hi: number): number => lo + unit(seed, key) * (hi - lo)
/** log-normal factor with median 1 (sigma ≈ 0.45): a few posts do far better than the rest, as on every platform */
function heavyTail(seed: number, key: string): number {
  const u1 = Math.max(1e-6, unit(seed, `${key}|a`))
  const u2 = unit(seed, `${key}|b`)
  const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  return Math.exp(Math.max(-2.5, Math.min(2.5, g)) * 0.45)
}

/* ------------------------------------------------------------------ thumbnail, title, language, keyword */

const MOTIF: Record<string, ThumbSpec['motif']> = {
  banjir: 'banjir',
  'hoaks-bendungan': 'bendungan',
  jalan: 'jalan',
  harga: 'pasar',
  umkm: 'pasar',
  bansos: 'dokumen',
  layanan: 'kerumunan',
  pendidikan: 'kerumunan',
  kesehatan: 'kerumunan',
  sampah: 'peta',
}
/** base hue per motif (the illustration varies ±14° around it, so one topic keeps one look) */
const MOTIF_HUE: Record<ThumbSpec['motif'], number> = { banjir: 205, bendungan: 192, jalan: 28, kerumunan: 162, dokumen: 222, pasar: 38, peta: 118, umum: 258 }

function motifOf(m: Mention): ThumbSpec['motif'] {
  const t = m.text.id.toLowerCase()
  if (m.rumor || /bendung|waduk|pintu air/.test(t)) return 'bendungan'
  if (/banjir|genangan|air (sungai|naik|masuk)/.test(t)) return 'banjir'
  if (/jalan|aspal|lubang|jembatan/.test(t)) return 'jalan'
  if (/antre|antri|loket|warga ramai/.test(t)) return 'kerumunan'
  if (/harga|pasar|beras|cabai|minyak|telur/.test(t)) return 'pasar'
  return MOTIF[m.topic] ?? 'umum'
}

function thumbOf(m: Mention, p: Platform, seed: number): ThumbSpec {
  const motif = motifOf(m)
  const hue = (MOTIF_HUE[motif] + between(seed, `${m.id}|hue`, -14, 14) + 360) % 360
  const s = between(seed, `${m.id}|ts`, 0, 9999)
  // TikTok: mostly 15–45 s clips, a few long ones; YouTube: local-news style clips of 1.5–14 min
  if (p === 'tiktok') return { kind: 'video', motif, hue, seed: s, durationSec: Math.round(Math.min(180, 9 + 28 * heavyTail(seed, `${m.id}|dur`))) }
  if (p === 'youtube') return { kind: 'video', motif, hue, seed: s, durationSec: between(seed, `${m.id}|dur`, 95, 840) }
  if (p === 'instagram') return { kind: 'photo', motif, hue, seed: s }
  if (p === 'news' || p === 'web') return { kind: 'article', motif, hue, seed: s }
  if (p === 'forum') return { kind: 'text', motif, hue, seed: s }
  const photo = p === 'facebook' ? 0.55 : p === 'x' ? 0.35 : 0.3
  return { kind: unit(seed, `${m.id}|ph`) < photo ? 'photo' : 'text', motif, hue, seed: s }
}

/** abbreviations that end in a full stop but never end a sentence ("Kec. Kota", "Jl. Ahmad Yani", "Rp. 5.000") */
const ABBREV = /(?:^|[\s(])(?:kec|kab|kel|ds|jl|jln|no|rp|dr|drs|ir|hj|h|st|prof|bpk|ibu|sdr|kp|rt|rw|tel|tlp|mr|mrs|ms|vs|e\.g|i\.e)\.$/i

/** first sentence of a post; a full stop after a known abbreviation does not end it */
function firstSentence(s: string): string {
  const parts = s.split(/(?<=[.!?])\s/)
  let out = parts[0] ?? s
  for (let i = 1; i < parts.length && ABBREV.test(out); i++) out = `${out} ${parts[i]}`
  return out
}

/** headline of an article / video: the first sentence of the text, at most ~90 characters */
function titleOf(text: Bi): Bi {
  const cut = (s: string) => {
    const first = firstSentence(s)
    return first.length > 90 ? `${first.slice(0, 87).trimEnd()}…` : first
  }
  return { id: cut(text.id), en: cut(text.en) }
}

/** language of the ORIGINAL text (text.id), from a few unmistakable function words; Indonesian otherwise */
function langOf(text: string): PostLang {
  if (/\b(ora|piye|kepiye|uwis|ngene|ngono|mboten|sampun|nggih|dhewe)\b/i.test(text)) return 'jv'
  if (/\b(teu|atuh|euy|naon|kumaha|pisan)\b/i.test(text)) return 'su'
  if (/\b(indak|ambo|bana|baa)\b/i.test(text)) return 'min'
  return 'id'
}

/** monitoring keywords per topic (the query word that matched the post) */
const KEYWORDS: Record<string, readonly string[]> = {
  banjir: ['banjir', 'genangan', 'air sungai', 'tanggul'],
  'hoaks-bendungan': ['jebol', 'bendungan', 'bendung', 'pintu air', 'waduk'],
  jalan: ['jalan rusak', 'jalan', 'aspal', 'jembatan'],
  harga: ['harga beras', 'harga cabai', 'harga', 'pasar'],
  bansos: ['bansos', 'bantuan sosial', 'bantuan'],
  layanan: ['antrean', 'ktp', 'mpp', 'layanan', 'pelayanan'],
  umkm: ['umkm', 'usaha', 'pelaku usaha'],
  pendidikan: ['sekolah', 'ppdb', 'guru', 'pendidikan'],
  kesehatan: ['puskesmas', 'dbd', 'rumah sakit', 'kesehatan'],
  sampah: ['sampah', 'tps', 'kebersihan'],
}
function keywordOf(m: Mention): string {
  const t = m.text.id.toLowerCase()
  const list = KEYWORDS[m.topic]
  if (!list) return m.topic
  return list.find((k) => t.includes(k)) ?? list[0]!
}

/* ------------------------------------------------------------------ engagement */

/** views (plays / estimated readers) per reach unit, by platform: video platforms play more often than they reach */
const VIEW_FACTOR: Record<Platform, number> = { news: 0.6, web: 0.4, youtube: 1.8, tiktok: 2.6, instagram: 1.2, threads: 0.8, x: 1, facebook: 1.1, forum: 0.5 }
/** [lo, hi] of likes / views, comments / likes and shares / likes per platform (typical public-post ranges) */
const RATES: Record<Platform, { like: readonly [number, number]; comment: readonly [number, number]; share: readonly [number, number] }> = {
  news: { like: [0.004, 0.012], comment: [0.15, 0.4], share: [0.2, 0.5] },
  web: { like: [0.003, 0.01], comment: [0.1, 0.3], share: [0.1, 0.3] },
  youtube: { like: [0.025, 0.05], comment: [0.04, 0.1], share: [0.03, 0.08] },
  tiktok: { like: [0.05, 0.11], comment: [0.01, 0.04], share: [0.06, 0.15] },
  instagram: { like: [0.03, 0.07], comment: [0.02, 0.05], share: [0.02, 0.06] },
  threads: { like: [0.02, 0.05], comment: [0.1, 0.25], share: [0.05, 0.12] },
  x: { like: [0.01, 0.03], comment: [0.08, 0.2], share: [0.15, 0.4] },
  facebook: { like: [0.02, 0.05], comment: [0.1, 0.3], share: [0.2, 0.6] },
  forum: { like: [0.005, 0.02], comment: [0.6, 1.5], share: [0.02, 0.06] },
}

function engagementOf(m: Mention, p: Platform, seed: number): Engagement {
  const r = RATES[p]
  const views = Math.max(1, Math.round(m.reach * VIEW_FACTOR[p] * heavyTail(seed, `${m.id}|v`)))
  const likes = Math.round(views * range(seed, `${m.id}|l`, r.like[0], r.like[1]))
  // a rumour is argued about and forwarded more than an ordinary post
  const heat = m.rumor ? 1 : 0
  const comments = Math.round(likes * range(seed, `${m.id}|c`, r.comment[0], r.comment[1]) * (1 + 0.4 * heat))
  const shares = Math.round(likes * range(seed, `${m.id}|s`, r.share[0], r.share[1]) * (1 + 0.8 * heat))
  return { views, likes, comments, shares }
}

/* ------------------------------------------------------------------ publisher, kecamatan, collection lag */

// publisher kind: publisherKindOf (publisher.ts), the same rule the Stream uses

/**
 * The account segment of a post link. A citizen's handle is pseudonymised AT COLLECTION (spec §7.3: "di-hash sejak
 * dikumpulkan"): the link carries a stable, seed-salted token ('warga-k3f9qa'), never the handle, so neither the
 * address shown in the preview, the AI context nor an export can reveal what the publisher column masks. The same
 * account keeps the same token, so posts of one account still group. Media, official, verified and community
 * accounts keep their own name.
 */
function accountOf(outlet: string, kind: PublisherKind, seed: number): string {
  return kind === 'warga' ? pseudonymOf(outlet, seed) : outlet
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** names of water works and rivers ("Bendung Batang Kuranji", "Kali Ngujo") are not kecamatan mentions */
const WATERWORKS = /\b(?:Bendungan|Bendung|Waduk|Pintu air|Sungai|Kali|Batang)(?:\s+[A-Z][\w-]*)+/g
const kecRe = new WeakMap<object, { id: string; re: RegExp }[]>()
function kecPatterns(region: WorldState['region']): { id: string; re: RegExp }[] {
  const hit = kecRe.get(region)
  if (hit) return hit
  const out = [...region.kecamatan]
    .sort((a, b) => b.name.length - a.name.length)
    .map((k) => ({
      id: k.id,
      // a kecamatan named like the region itself ("Bojonegoro") only counts with an explicit "Kec." / "Kecamatan"
      re: k.name === region.shortName || region.name.includes(k.name) ? new RegExp(`\\b(?:Kec\\.|Kecamatan)\\s+${escapeRe(k.name)}\\b`) : new RegExp(`\\b${escapeRe(k.name)}\\b`),
    }))
  kecRe.set(region, out)
  return out
}

/** kecamatan named in the text (longest name first), the flood kecamatan for the rumour, else none (no invented place) */
function kecamatanOf(m: Mention, s: Pick<WorldState, 'region'>): string | undefined {
  if (m.kecamatanId) return m.kecamatanId
  const text = m.text.id.replace(WATERWORKS, ' ')
  const hit = kecPatterns(s.region).find((k) => k.re.test(text))
  if (hit) return hit.id
  return m.rumor || m.hoaxId ? s.region.floodKecamatanIds[0] : undefined
}

/** poll interval (world minutes) and typical latency (ms) per source, simulated (live targets: news ≤ 5, social ≤ 15) */
const POLL: Record<Platform | 'cek-fakta', { every: number; latency: number }> = {
  news: { every: 5, latency: 900 },
  web: { every: 10, latency: 1400 },
  youtube: { every: 15, latency: 2200 },
  tiktok: { every: 15, latency: 3800 },
  instagram: { every: 15, latency: 3100 },
  threads: { every: 15, latency: 2600 },
  x: { every: 15, latency: 1900 },
  facebook: { every: 15, latency: 3400 },
  forum: { every: 10, latency: 1200 },
  'cek-fakta': { every: 30, latency: 1600 },
}

/* ------------------------------------------------------------------ mentions */

const mentionCache = new WeakMap<Mention, Mention>()

/**
 * The enriched copy of one mention (memoised per Mention object; the stored world is never changed). A mention that
 * already carries `origin: 'live'` is returned as is. Never changes id, at, text, sentiment, score, topic, reach,
 * rumor or hoaxId; `kind` is re-derived from the platform (it agrees with the stored kind by construction).
 */
export function enrichMention(m: Mention, s: Pick<WorldState, 'seed' | 'day' | 'region' | 'hoaxAlerts'>): Mention {
  if (m.origin === 'live') return m
  const storyId = storyIdOf(m, s.hoaxAlerts)
  const hit = mentionCache.get(m)
  if (hit && hit.storyId === storyId) return hit
  const seed = s.seed
  const platform = platformOf(m, seed)
  const map = timeMapOf(s)
  const day = isoDay(s.day, Math.floor(m.at / 1440))
  const title = platform === 'news' || platform === 'web' || platform === 'youtube' ? titleOf(m.text) : undefined
  const every = POLL[platform].every
  const lagMin = between(seed, `${m.id}|lag`, 1, every)
  const publisherKind = publisherKindOf(m)
  const out: Mention = {
    ...m,
    kind: kindOfPlatform(platform),
    platform,
    // a short slug (≤ 40 characters, word boundary) keeps links readable in the table and the AI context small
    url: simPostUrl({ platform, publisher: accountOf(m.outlet, publisherKind, seed), id: m.id, day, slug: title ? slugCut(title.id, 40) : undefined }),
    title,
    thumbnail: thumbOf(m, platform, seed),
    lang: langOf(m.text.id),
    engagement: engagementOf(m, platform, seed),
    publishedAt: minuteToIso(m.at, map),
    collectedAt: minuteToIso(m.at + lagMin, map),
    origin: 'sim',
    publisherKind,
    matchedKeyword: keywordOf(m),
    storyId,
    kecamatanId: kecamatanOf(m, s),
  }
  mentionCache.set(m, out)
  return out
}

const tableCache = new WeakMap<Table<Mention>, { hoax: Table<HoaxAlert>; out: Table<Mention> }>()

/** every mention, enriched, as a table in the same order (memoised per mentions + hoaxAlerts table) */
export function enrichedMentions(s: Pick<WorldState, 'seed' | 'day' | 'region' | 'mentions' | 'hoaxAlerts'>): Table<Mention> {
  const hit = tableCache.get(s.mentions)
  if (hit && hit.hoax === s.hoaxAlerts) return hit.out
  const out = tableFrom(rows(s.mentions).map((m) => enrichMention(m, s)))
  tableCache.set(s.mentions, { hoax: s.hoaxAlerts, out })
  return out
}

/* ------------------------------------------------------------------ hoax alerts */

/** world minutes after detection at which the (fictional) fact checks are published */
export const FACT_CHECK_DELAY_MIN = [18, 41] as const

const VERDICT_TAG: Record<FactVerdict, Bi> = {
  salah: { id: 'SALAH', en: 'FALSE' },
  menyesatkan: { id: 'MENYESATKAN', en: 'MISLEADING' },
  'sebagian-benar': { id: 'SEBAGIAN BENAR', en: 'PARTLY TRUE' },
  benar: { id: 'BENAR', en: 'TRUE' },
  'belum-terbukti': { id: 'BELUM TERBUKTI', en: 'UNPROVEN' },
}

/** comma list in one language: "a, b dan c" / "a, b and c" */
function listOf(items: readonly string[], lang: 'id' | 'en'): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} ${lang === 'id' ? 'dan' : 'and'} ${items[items.length - 1]}`
}

const hoaxCache = new WeakMap<HoaxAlert, { mentions: Table<Mention>; out: HoaxAlert }>()

/**
 * The enriched copy of a hoax alert: its source posts (first post flagged), fact checks of fictional organisations,
 * the evidence trail and the review state. Items may lie in the future: the UI shows only `at ≤ now`. Memoised per
 * alert object + mentions table.
 */
export function enrichHoax(h: HoaxAlert, s: SourceWorld): HoaxAlert {
  const cached = hoaxCache.get(h)
  if (cached && cached.mentions === s.mentions) return cached.out
  const seed = s.seed
  const all = rows(enrichedMentions(s))
  // the narrative's posts: every post of the rumour (or, for an alert without a rumour key, its negative posts)
  const ms = all.filter((m) => (h.rumor ? m.rumor === h.rumor : m.hoaxId === h.id && m.sentiment === 'negatif')).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  const sourcePosts: HoaxSourcePost[] = ms.map((m, i) => ({
    mentionId: m.id,
    url: m.url ?? '',
    platform: m.platform ?? 'x',
    at: m.at,
    publishedAt: m.publishedAt,
    reach: m.reach,
    publisher: m.outlet,
    publisherKind: m.publisherKind,
    firstPost: i === 0,
  }))

  /* fact checks: two fictional organisations, the official comparison data (gauge) makes the dam claim false; the
     second desk calls the recycled flood video in the burst misleading on some seeds */
  const day = isoDay(s.day, Math.floor(h.at / 1440)).split('-')
  const slug = slugCut(h.claim.id, 50)
  const first = Math.floor(unit(seed, `${h.id}|fc`) * SIM_FACT_CHECKERS.length)
  const factChecks: FactCheck[] = FACT_CHECK_DELAY_MIN.map((d, i) => {
    const publisher = SIM_FACT_CHECKERS[(first + i) % SIM_FACT_CHECKERS.length]!
    const verdict: FactVerdict = i === 0 || !h.evidence ? (h.evidence ? 'salah' : 'belum-terbukti') : unit(seed, `${h.id}|v2`) < 0.35 ? 'menyesatkan' : 'salah'
    const tag = VERDICT_TAG[verdict]
    return {
      id: `${h.id}-FC${i + 1}`,
      publisher,
      url: `https://${factCheckHost(publisher)}/cek/${day[0]}/${day[1]}/${day[2]}/${verdict}-${slug}`,
      verdict,
      at: h.at + d,
      title: { id: `[${tag.id}] Klaim “${h.claim.id}”`, en: `[${tag.en}] The claim “${h.claim.en}”` },
      origin: 'sim',
    }
  })

  /* evidence trail: claim → spread → comparison data → fact checks → clarification → recovery */
  const firstPost = ms[0]
  const atDetect = ms.filter((m) => m.at <= h.at)
  const spreadPlatforms = [...new Set(atDetect.map((m) => m.platform ?? 'x'))]
  const minutes = atDetect.length ? Math.max(1, h.at - atDetect[0]!.at) : 0
  const names = (lang: 'id' | 'en') => listOf(spreadPlatforms.map((p) => PLATFORM_LABEL[p][lang]), lang)
  const trail: EvidenceStep[] = [
    { kind: 'klaim', at: firstPost?.at ?? h.at, label: h.claim, ref: firstPost ? `mentions:${firstPost.id}` : undefined, url: firstPost?.url },
    {
      kind: 'sebaran',
      at: h.at,
      label: {
        id: `${atDetect.length} unggahan di ${spreadPlatforms.length} platform (${names('id')}) dalam ${minutes} menit, ±${h.spreadPerHour.toLocaleString('id-ID')} jangkauan per jam`,
        en: `${atDetect.length} posts on ${spreadPlatforms.length} platforms (${names('en')}) in ${minutes} minutes, ±${h.spreadPerHour.toLocaleString('en-GB')} reach per hour`,
      },
      ref: `hoaxAlerts:${h.id}`,
    },
  ]
  if (h.evidence) trail.push({ kind: 'bukti', at: h.at, label: h.evidence, ref: s.meta.facts?.hoax.gaugeId ? `gauges:${s.meta.facts.hoax.gaugeId}` : undefined })
  for (const fc of factChecks) trail.push({ kind: 'cek-fakta', at: fc.at, label: { id: `${fc.publisher}: ${fc.title?.id ?? ''}`, en: `${fc.publisher}: ${fc.title?.en ?? ''}` }, url: fc.url })
  if (h.clarification) {
    const c = h.clarification
    const tone: Record<string, Bi> = { tegas: { id: 'tegas', en: 'firm' }, menenangkan: { id: 'menenangkan', en: 'reassuring' }, informatif: { id: 'informatif', en: 'informative' } }
    const t = tone[c.tone] ?? { id: c.tone, en: c.tone }
    trail.push({
      kind: 'klarifikasi',
      at: c.at,
      label: {
        id: `Klarifikasi resmi terbit (nada ${t.id}) lewat ${listOf(c.channels, 'id')}`,
        en: `Official clarification published (${t.en} tone) via ${listOf(c.channels, 'en')}`,
      },
      ref: `hoaxAlerts:${h.id}`,
    })
    // the same before → after pair the hoax card, the report and the AI quote (model.recoveryOf, one figure everywhere)
    const r = recoveryOf(s.mentions, c.at + RECOVERY_MIN, c.at)
    trail.push({
      kind: 'pemulihan',
      at: c.at + RECOVERY_MIN,
      label: {
        id: `Indeks sentimen ${signedIdx(r.before)} → ${signedIdx(r.after)} dalam ${RECOVERY_MIN} menit setelah klarifikasi`,
        en: `Sentiment index ${signedIdx(r.before)} → ${signedIdx(r.after)} within ${RECOVERY_MIN} minutes of the clarification`,
      },
    })
  }
  const order: Record<EvidenceStep['kind'], number> = { klaim: 0, sebaran: 1, bukti: 2, 'cek-fakta': 3, klarifikasi: 4, pemulihan: 5 }
  const out: HoaxAlert = {
    ...h,
    sourcePosts,
    factChecks,
    evidenceTrail: trail.sort((a, b) => a.at - b.at || order[a.kind] - order[b.kind]),
    // a human published the clarification (Humas drafted, a head approved): only then may the UI say "hoaks"
    reviewStatus: h.status === 'diklarifikasi' ? 'ditinjau-humas' : 'perlu-verifikasi',
    storyId: `ST-${h.rumor ?? h.topic}`,
  }
  hoaxCache.set(h, { mentions: s.mentions, out })
  return out
}

/* ------------------------------------------------------------------ source health */

/** sources that run on a daily API quota in the live set-up (simulated units left) */
const QUOTA: Partial<Record<Platform, number>> = { youtube: 10000, x: 1500 }
/** sources that may show a simulated outage (never in the 09–12 scenario window, so the demo story stays clean) */
const FLAKY: ReadonlySet<Platform | 'cek-fakta'> = new Set(['threads', 'facebook'])

/**
 * The source health rows at world minute `now` (simulated, origin 'sim'): one per platform plus the fact-check
 * source. Counts are the enriched mentions of today up to now (the fact-check row counts published checks); latency
 * varies per hour, "lambat" when it is over 1.5× the typical value, and a rare hour shows an outage ("gangguan") with
 * the last good poll as `lastUpdated`. Deterministic per seed + hour.
 */
export function sourceStatuses(s: SourceWorld, now: Minutes): SourceStatus[] {
  const seed = s.seed
  const map = timeMapOf(s)
  const d0 = Math.floor(now / 1440) * 1440
  const counts = new Map<Platform, number>()
  for (const m of rows(enrichedMentions(s))) if (m.at >= d0 && m.at <= now && m.platform) counts.set(m.platform, (counts.get(m.platform) ?? 0) + 1)
  let checks = 0
  for (const h of rows(s.hoaxAlerts)) for (const fc of enrichHoax(h, s).factChecks ?? []) if (fc.at >= d0 && fc.at <= now) checks++
  const hour = Math.floor(now / 60)
  const hourOfDay = ((hour % 24) + 24) % 24
  const srcs: (Platform | 'cek-fakta')[] = [...PLATFORMS, 'cek-fakta']
  return srcs.map((p) => {
    const cfg = POLL[p]
    // 0.7–1.6 × the typical latency: "lambat" (> 1.5×) in roughly one poll hour of ten, as a healthy collector shows
    const latencyMs = Math.round(cfg.latency * (0.7 + unit(seed, `${p}|${hour}|lat`) * 0.9))
    const lastPoll = now - ((((now + between(seed, `${p}|off`, 0, cfg.every)) % cfg.every) + cfg.every) % cfg.every)
    const down = FLAKY.has(p) && (hourOfDay < 9 || hourOfDay >= 12) && unit(seed, `${p}|${hour}|down`) < 0.06
    const status: SourceHealth = down ? 'gangguan' : latencyMs > cfg.latency * 1.5 ? 'lambat' : 'ok'
    const last = down ? Math.min(lastPoll, hour * 60 - between(seed, `${p}|${hour}|gap`, 1, cfg.every)) : lastPoll
    const quota = p === 'cek-fakta' ? undefined : QUOTA[p]
    const polls = Math.max(0, Math.floor((now - d0) / cfg.every))
    const row: SourceStatus = {
      id: `src-${p}`,
      platform: p,
      label: p === 'cek-fakta' ? { id: 'Cek fakta', en: 'Fact check' } : PLATFORM_LABEL[p],
      status,
      latencyMs: down ? 0 : latencyMs,
      typicalMs: cfg.latency,
      count: p === 'cek-fakta' ? checks : (counts.get(p) ?? 0),
      lastUpdated: minuteToIso(last, map),
      lastUpdatedMin: last,
      origin: 'sim',
      // YouTube: 100 units per search call; X: one read per poll (simulated daily caps)
      quotaLeft: quota ? Math.max(0, quota - polls * (p === 'youtube' ? 100 : 1)) : null,
    }
    if (down) row.error = { id: 'Sumber tidak menjawab; dicoba lagi pada jadwal berikutnya', en: 'The source did not answer; retrying at the next poll' }
    return row
  })
}

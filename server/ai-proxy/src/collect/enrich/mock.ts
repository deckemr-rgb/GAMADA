/**
 * enrich/mock.ts — deterministic enrichment heuristics (lane C, Tahap 12; contract §4.7 "mock path").
 *
 * Used in mock mode, without ANTHROPIC_API_KEY, when the enrichment token cap is reached, and when a model answer
 * fails validation. Same input → same output (no clock, no randomness). Cue words follow the Radar Isu scenario
 * (src/demos/radar-isu/scenario.ts and deep-model.ts), so live and simulated posts are read the same way.
 *
 * The hoax likelihood is a WEIGHING of signals with reasons, never a verdict (spec §7.3): it stays ≤ 0.95, and its
 * reasons describe evidence ("memakai kata kabar burung", "cocok dengan cek fakta …"), never "ini hoaks".
 */
import type { Bi, FactCheckMatch, PublisherKind, Sentiment, Stance } from '../types.js'
import type { TopicKey } from './schema.js'
import { clamp01, round2 } from './text.js'
import { debunks } from './factmatch.js'

/* ------------------------------------------------------------------ topic */

const TOPIC_WORDS: [TopicKey, RegExp][] = [
  ['hoaks-bendungan', /(bendungan|waduk|bendung)\b.*\b(jebol|retak|runtuh|bocor)|(jebol|retak|runtuh)\b.*\b(bendungan|waduk|bendung)\b|\bdam\b.*\b(burst|collapse)/i],
  ['banjir', /banjir|flood|genang|luapan|meluap|tanggul|bengawan|sungai|river|longsor|pengungsi/i],
  ['jalan', /jalan|road|aspal|lubang|pothole|jembatan/i],
  ['harga', /harga|price|cabai|cabe|chil+i|beras|rice|bawang|sembako|inflasi|minyak goreng/i],
  ['layanan', /layanan|pelayanan|service|ktp|antre|antri|queue|mpp|adminduk|disdukcapil|perizinan/i],
  ['sampah', /sampah|waste|rubbish|trash|tpa\b|tps\b/i],
  ['umkm', /umkm|usaha kecil|sme\b|pameran|pelaku usaha/i],
  ['bansos', /bansos|bantuan sosial|social aid|subsidi|blt\b|pkh\b/i],
  ['kesehatan', /kesehatan|sehat|health|puskesmas|rumah sakit|rsud|hospital|dbd|demam berdarah/i],
  ['pendidikan', /sekolah|school|pendidikan|education|guru|siswa|ppdb/i],
]

export function topicOf(text: string): TopicKey {
  for (const [t, re] of TOPIC_WORDS) if (re.test(text)) return t
  return 'umum'
}

/* ------------------------------------------------------------------ sentiment */

const NEG =
  /(?<![\p{L}])(rusak|keluh|keluhan|mengeluh|dikeluhkan|macet|banjir|mahal|lambat|antre|antrean|mengular|parah|bahaya|jebol|panik|mengungsi|bau|hilang|bocor|tersumbat|meluber|habis|lubang|tumpukan|terendam|korban|tewas|meninggal|kecewa|protes|demo|langka|naik|lonjakan|gagal|terlambat|kritik|complain|broken|flood|slow|queue|expensive|danger|burst|evacuate|smell|leaks|blocked|potholes|died|protest|shortage)(?![\p{L}])/giu
const POS =
  /(?<![\p{L}])(aman|cepat|bagus|terima kasih|juara|berhasil|laris|lancar|tertib|antusias|lega|disambut|tenang|surut|selesai|diperbaiki|turun|membaik|apresiasi|meresmikan|diresmikan|safe|fast|great|thanks|wins|calm|smoothly|orderly|relieved|repaired|improved|opened)(?![\p{L}])/giu

export function sentimentOf(text: string): { sentiment: Sentiment; score: number; neg: number; pos: number } {
  const neg = text.match(NEG)?.length ?? 0
  const pos = text.match(POS)?.length ?? 0
  const score = round2(Math.max(-1, Math.min(1, (pos - neg) / (pos + neg + 1))))
  const sentiment: Sentiment = score <= -0.2 ? 'negatif' : score >= 0.2 ? 'positif' : 'netral'
  return { sentiment, score, neg, pos }
}

/* ------------------------------------------------------------------ stance and rumour signals */

/** hearsay / rumour framing */
const HEDGE = /(?<![\p{L}])(katanya|kabarnya|konon|beredar|viral|isu|desas-desus|kabar burung|dengar-dengar|they say|rumou?r|unconfirmed|reportedly|jarene|cenah|kecek e)(?![\p{L}])/giu
/** alarm / call to spread */
const ALARM = /(?<![\p{L}])(sebarkan|teruskan|bagikan|segera mengungsi|evakuasi sekarang|darurat|awas|breaking|jebol|air bah|share|pass it on|urgent)(?![\p{L}])|!!+/giu
/** denial / clarification / fact-check framing */
const DENIAL =
  /(?<![\p{L}])(hoaks|hoax|tidak benar|bantah|membantah|dibantah|klarifikasi|meluruskan|keliru|disinformasi|cek fakta|faktanya|(dipastikan|masih|dalam kondisi|kondisi)\s+aman|(tidak|bukan|belum)\s+(jebol|retak|runtuh|bocor|benar)|not true|debunk\w*|denied|clarif\w*|did not burst|is safe)(?![\p{L}])/giu
const QUESTION = /\?|(?<![\p{L}])(apakah|benarkah|betulkah|apa benar|is it true|really)(?![\p{L}])/iu

export interface Signals {
  hedge: number
  alarm: number
  denial: number
  question: boolean
}
export function signalsOf(text: string): Signals {
  return {
    hedge: text.match(HEDGE)?.length ?? 0,
    alarm: text.match(ALARM)?.length ?? 0,
    denial: text.match(DENIAL)?.length ?? 0,
    question: QUESTION.test(text),
  }
}

export function stanceOf(s: Signals): Stance {
  if (s.denial > 0) return 'membantah'
  if (s.question) return 'bertanya'
  if (s.hedge + s.alarm >= 1) return 'mendukung'
  return 'netral'
}

/* ------------------------------------------------------------------ hoax likelihood (weighing, not a verdict) */

export const LIKELIHOOD_CAP = 0.95

const R = {
  hedge: { id: 'Memakai bahasa kabar burung ("katanya", "beredar", "viral") tanpa sumber resmi.', en: 'Uses hearsay wording ("they say", "circulating", "viral") without an official source.' },
  alarm: { id: 'Bernada mendesak atau mengajak menyebarkan, ciri umum pesan berantai.', en: 'Urgent tone or a call to share, typical of chain messages.' },
  denial: { id: 'Unggahan ini membantah atau meluruskan kabar, bukan menyebarkannya.', en: 'The post denies or corrects a rumour rather than spreading it.' },
  media: { id: 'Diterbitkan media atau akun resmi yang bisa dimintai konfirmasi.', en: 'Published by a media outlet or official account that can be asked to confirm.' },
  none: { id: 'Tidak ada tanda kuat kabar keliru; tetap pantau perkembangannya.', en: 'No strong sign of a false claim; keep monitoring.' },
} satisfies Record<string, Bi>

const factReason = (m: FactCheckMatch): Bi => ({
  id: `Mirip klaim yang sudah diperiksa ${m.publisher} (vonis lembaga: ${m.verdict}, kemiripan ${Math.round(m.similarity * 100)}%); perlu verifikasi manusia.`,
  en: `Resembles a claim already checked by ${m.publisher} (the organisation's verdict: ${m.verdict}, similarity ${Math.round(m.similarity * 100)}%); needs human verification.`,
})

export function hoaxLikelihoodOf(
  s: Signals,
  publisherKind: PublisherKind,
  matches: readonly FactCheckMatch[],
): { hoaxLikelihood: number; reasons: Bi[] } {
  let p = 0.1
  const reasons: Bi[] = []
  if (s.denial > 0) {
    // the post denies or corrects the rumour: its own claim is the correction, so rumour signals do not count
    reasons.push(R.denial)
    if (publisherKind === 'media' || publisherKind === 'resmi') reasons.push(R.media)
    return { hoaxLikelihood: 0.05, reasons }
  }
  const deb = matches.filter(debunks)
  if (deb[0]) {
    p = Math.max(p, 0.5 + 0.4 * deb[0].similarity)
    reasons.push(factReason(deb[0]))
  }
  if (s.hedge > 0) {
    p += Math.min(0.3, 0.12 * s.hedge)
    reasons.push(R.hedge)
  }
  if (s.alarm > 0) {
    p += Math.min(0.3, 0.1 * s.alarm)
    reasons.push(R.alarm)
  }
  if (publisherKind === 'media' || publisherKind === 'resmi') {
    p *= 0.6
    if (reasons.length < 3) reasons.push(R.media)
  }
  if (reasons.length === 0) reasons.push(R.none)
  return { hoaxLikelihood: round2(Math.min(LIKELIHOOD_CAP, clamp01(p))), reasons: reasons.slice(0, 3) }
}

/** the mock claim: the title, else the snippet's first sentence (≤ 200 chars); original language in both fields */
export function mockClaim(title: string | null, snippet: string): Bi | null {
  const t = (title ?? '').trim() || (snippet.split(/(?<=[.!?])\s/)[0] ?? '').trim()
  if (!t) return null
  const c = t.length > 200 ? `${t.slice(0, 199)}…` : t
  return { id: c, en: c }
}

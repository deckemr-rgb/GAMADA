/**
 * enrich/schema.ts — zod schemas of the Radar Isu enrichment (lane C, Tahap 12; contract §4.7).
 *
 * Two schemas:
 * - ModelBatchSchema: what the model must send through the `record_enrichment` tool (one item per post);
 * - EnrichmentResultSchema: the final EnrichmentResult the collector stores (collect/types.ts).
 *
 * Both are STRICT objects: a key the schema does not list (`label`, `verdict`, `isHoax`, `hoax`, …) fails validation,
 * so the AI can never hand the collector a hoax verdict (spec §7.3). The reasons are also refused when they state a
 * verdict ("ini hoaks", "this is a hoax"): the AI gives a likelihood and the evidence; the label "hoaks" exists only on
 * a Story after a fact-check match AND a human review (enrich/story.ts).
 * A failed model output falls back to the deterministic mock for that batch (enrich/index.ts).
 */
import { z } from 'zod'
import type { EnrichmentResult, FactCheckMatch, PostLang, Sentiment, Stance, FactVerdict } from '../types.js'

export const STANCES = ['mendukung', 'membantah', 'netral', 'bertanya'] as const satisfies readonly Stance[]
export const SENTIMENTS = ['negatif', 'netral', 'positif'] as const satisfies readonly Sentiment[]
export const POST_LANGS = ['id', 'jv', 'su', 'min', 'en'] as const satisfies readonly PostLang[]
export const FACT_VERDICTS = ['salah', 'menyesatkan', 'sebagian-benar', 'benar', 'belum-terbukti'] as const satisfies readonly FactVerdict[]
/** topic keys of the Radar Isu scenario (src/demos/radar-isu/strings.ts TOPIC) plus 'umum' */
export const TOPIC_KEYS = ['layanan', 'jalan', 'banjir', 'harga', 'umkm', 'sampah', 'kesehatan', 'pendidikan', 'bansos', 'hoaks-bendungan', 'umum'] as const
export type TopicKey = (typeof TOPIC_KEYS)[number]

/** keys that would carry a verdict; listed so the selftest can prove each one is refused */
export const FORBIDDEN_KEYS = ['label', 'verdict', 'isHoax', 'hoax', 'hoaxLabel', 'is_hoax', 'ruling'] as const

/** a sentence that rules the claim a hoax instead of weighing it ("ini hoaks", "adalah berita bohong", "this is fake") */
export const VERDICT_PHRASE =
  /(?<![\p{L}])(ini|itu|adalah|merupakan|termasuk|dipastikan|terbukti|jelas|pasti)\s+(sebuah\s+)?(hoaks|hoax|berita\s+bohong|kabar\s+bohong|fitnah)(?![\p{L}])|(?<![\p{L}])(this|it)\s+(is|was)\s+(a\s+)?(hoax|fake(\s+news)?|false)(?![\p{L}])/iu

const Text = (max: number) => z.string().trim().min(1).max(max)
export const BiSchema = z.strictObject({ id: Text(300), en: Text(300) })
const Reason = z
  .strictObject({ id: Text(200), en: Text(200) })
  .refine((r) => !VERDICT_PHRASE.test(r.id) && !VERDICT_PHRASE.test(r.en), { message: 'a reason must weigh evidence, not rule a hoax' })

export const FactCheckMatchSchema = z.strictObject({
  factCheckId: z.string().regex(/^FC-[0-9a-z]+$/),
  url: z.string().url(),
  publisher: Text(120),
  verdict: z.enum(FACT_VERDICTS),
  similarity: z.number().min(0).max(1),
})

export const EnrichmentResultSchema = z.strictObject({
  postId: z.string().min(1).max(64),
  claim: BiSchema.nullable(),
  stance: z.enum(STANCES),
  sentiment: z.enum(SENTIMENTS),
  score: z.number().min(-1).max(1),
  topic: z.enum(TOPIC_KEYS),
  hoaxLikelihood: z.number().min(0).max(1),
  reasons: z.array(Reason).min(1).max(3),
  factCheckMatches: z.array(FactCheckMatchSchema).max(5),
  lang: z.enum(POST_LANGS),
  langConfidence: z.number().min(0).max(1),
  kecamatanId: z.string().regex(/^[a-z0-9-]+$/).nullable(),
  storyKey: z.string().regex(/^[a-z0-9-]{1,80}$/),
  model: Text(80),
  tokens: z.number().int().min(0),
})

/** one item of the model's answer; kecamatan, story key and matches are decided by code, never by the model */
export const ModelItemSchema = z.strictObject({
  postId: z.string().min(1).max(64),
  /** the checkable claim in Indonesian and English; null when the post makes no checkable claim */
  claim: BiSchema.nullable(),
  stance: z.enum(STANCES),
  sentiment: z.enum(SENTIMENTS),
  score: z.number().min(-1).max(1),
  topic: z.enum(TOPIC_KEYS),
  hoaxLikelihood: z.number().min(0).max(1),
  reasons: z.array(Reason).min(1).max(3),
  lang: z.enum(POST_LANGS),
  /** ids of the offered fact checks that check THIS claim (a subset of the candidates in the prompt) */
  confirmedFactChecks: z.array(z.string().regex(/^FC-[0-9a-z]+$/)).max(5),
})
export const ModelBatchSchema = z.strictObject({ items: z.array(ModelItemSchema).min(1).max(20) })
export type ModelItem = z.infer<typeof ModelItemSchema>

/* ------------------------------------------------------------------ type parity with collect/types.ts (compile time) */

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Assert<T extends true> = T
type Parsed = z.infer<typeof EnrichmentResultSchema>
// the schema's output and the contract's EnrichmentResult are the same shape (topic narrowed to the scenario keys)
export type _EnrichmentFitsContract = Assert<Same<Omit<Parsed, 'topic'>, Omit<EnrichmentResult, 'topic'>>>
export type _TopicIsString = Assert<Parsed['topic'] extends EnrichmentResult['topic'] ? true : false>
export type _MatchFitsContract = Assert<Same<z.infer<typeof FactCheckMatchSchema>, FactCheckMatch>>
export type _StanceUnion = Assert<Same<(typeof STANCES)[number], Stance>>
export type _SentimentUnion = Assert<Same<(typeof SENTIMENTS)[number], Sentiment>>
export type _LangUnion = Assert<Same<(typeof POST_LANGS)[number], PostLang>>
export type _VerdictUnion = Assert<Same<(typeof FACT_VERDICTS)[number], FactVerdict>>

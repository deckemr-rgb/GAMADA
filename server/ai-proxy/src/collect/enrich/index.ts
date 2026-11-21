/**
 * collect/enrich — AI enrichment of collected posts (lane C, Tahap 12; contract §4.7).
 *
 *   const enricher = createEnricher(cfg, ledger)
 *   const results = await enricher.enrich(unenrichedPosts, { factChecks })   // EnrichmentResult[] in input order
 *
 * Posts are processed oldest first in batches of ≤ BATCH_SIZE, one batch at a time (a queue: concurrent calls wait
 * for the previous batch). Per post:
 *   - code, always: language (lang.ts), kecamatan (query/kecamatanOf, never guessed), fact-check candidates
 *     (factmatch.ts), story assignment (cluster.ts);
 *   - the model (real path) or the deterministic heuristics (mock.ts): claim, stance, sentiment, topic, hoax
 *     likelihood with reasons.
 * Real path: `createClient(cfg)` from src/claude.ts, AI_MODEL_FAST, prompt prompts/radar-enrich.ts, answer through the
 * `record_enrichment` tool validated by enrich/schema.ts. aiOptOut posts (publishers whose robots.txt refuses AI
 * agents) send ONLY the title. Tokens go to the collector's ledger key 'enrich' (cap RADAR_ENRICH_DAILY_TOKENS,
 * 500k/day, separate from AI_DAILY_TOKEN_BUDGET) and never to budget.ts.
 * Mock path: no ANTHROPIC_API_KEY, AI_MOCK / RADAR_MOCK, the token cap reached, or an API error / invalid answer for
 * that batch; `model: 'mock'`. The result never carries a hoax verdict (schema.ts); the label lives in story.ts.
 */
import type Anthropic from '@anthropic-ai/sdk'
import type { Config } from '../../config.js'
import { createClient } from '../../claude.js'
import { billableTokens } from '../../budget.js'
import { toInputSchema } from '../../schemas.js'
import type { CostState, EnrichmentResult, FactCheckMatch, NormalizedFactCheck, NormalizedPost, PostLang, StoryWire } from '../types.js'
import { RADAR_ENRICH_SYSTEM, ENRICH_TOOL_NAME, ENRICH_TOOL_DESCRIPTION, buildEnrichUserMessage } from '../../../prompts/radar-enrich.js'
import type { EnrichPromptFactCheck } from '../../../prompts/radar-enrich.js'
import { REGIONS, kecamatanOf } from '../query/index.js'
import { EnrichmentResultSchema, ModelBatchSchema } from './schema.js'
import type { ModelItem } from './schema.js'
import { detectLang } from './lang.js'
import { debunks, matchFactChecks } from './factmatch.js'
import { assignStory, createClusterIndex, pruneIndex, seedFromStories } from './cluster.js'
import type { ClusterIndex } from './cluster.js'
import { LIKELIHOOD_CAP, hoaxLikelihoodOf, mockClaim, sentimentOf, signalsOf, stanceOf, topicOf } from './mock.js'
import { clamp01, round2 } from './text.js'

export { MIN_STORY_POSTS, MIN_STORY_PUBLISHERS, buildStory, hoaxLabelOf, isPublishable, reviewStory, toFactCheckWire, toPostWire, isoWib } from './story.js'
export type { StoryReview, ReviewCheck } from './story.js'
export { EnrichmentResultSchema, ModelBatchSchema, FORBIDDEN_KEYS, TOPIC_KEYS } from './schema.js'
export { detectLang } from './lang.js'
export { matchFactChecks, MATCH_THRESHOLD } from './factmatch.js'
export { assignStory, createClusterIndex, storyIdOf, storyKeyOf } from './cluster.js'

export const BATCH_SIZE = 20
/** rough tokens of one batch before the call (system prompt + per post), used for the cap check */
const EST_BASE_TOKENS = 1500
const EST_TOKENS_PER_POST = 350
const MAX_CANDIDATES_IN_PROMPT = 20

/**
 * The cost ledger as the enricher needs it (lane A's collect/cost.ts implements it; sync or async). `state()` gives
 * today's enrichment tokens and the cap; `addEnrichTokens` books the billable tokens of one model call under 'enrich'.
 */
export interface EnrichLedger {
  state(): CostState | Promise<CostState>
  addEnrichTokens(tokens: number): void | Promise<void>
}

/** the proxy Config fields the enricher reads, plus the radar mock flag (RADAR_MOCK / --mock) */
export type EnrichConfig = Pick<Config, 'apiKey' | 'baseUrl' | 'modelFast' | 'effortFast' | 'mock'> & { radarMock?: boolean }

/** the slice of the Anthropic client the enricher calls (tests inject a spy) */
export interface EnrichClient {
  messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming, options?: { signal?: AbortSignal }): PromiseLike<Anthropic.Message>
  }
}

export interface EnrichContext {
  /** fact checks known to the collector (the 30-day window is applied here) */
  factChecks: readonly NormalizedFactCheck[]
  /** epoch ms (tests freeze it); default Date.now() */
  now?: number
  signal?: AbortSignal
}

export type MockReason = 'no-key' | 'mock-mode' | 'token-cap' | 'api-error' | 'invalid-output'

export interface EnricherStats {
  modelBatches: number
  mockBatches: number
  tokens: number
  lastMockReason: MockReason | null
}

export interface Enricher {
  /** the story clusters seen so far (seeded from the store at boot) */
  readonly index: ClusterIndex
  readonly stats: EnricherStats
  enrich(posts: readonly NormalizedPost[], ctx: EnrichContext): Promise<EnrichmentResult[]>
  /** seed the cluster index from stored stories (boot) */
  seed(stories: readonly Pick<StoryWire, 'id' | 'region' | 'claim' | 'firstSeenAt' | 'lastSeenAt'>[]): void
  /** drop clusters whose newest post is older than `before` (retention) */
  prune(before: number): void
}

export interface EnricherOptions {
  /** inject a client (tests); default createClient(cfg) when a key is set */
  client?: EnrichClient
  log?: (msg: string, extra?: Record<string, unknown>) => void
}

/* ------------------------------------------------------------------ per-post local reading */

interface Local {
  post: NormalizedPost
  /** what the model and the heuristics may read: the title only for aiOptOut posts */
  text: string
  lang: { lang: PostLang; confidence: number }
  kecamatanId: string | null
  candidates: FactCheckMatch[]
}

function readLocal(p: NormalizedPost, factChecks: readonly NormalizedFactCheck[], now: number): Local {
  const title = p.title ?? ''
  const text = p.aiOptOut ? title : [title, p.snippet].filter(Boolean).join('. ')
  const lang = detectLang(text, p.lang)
  const claimText = mockClaim(p.title, p.aiOptOut ? '' : p.snippet)?.id ?? ''
  return {
    post: p,
    text,
    lang: { lang: lang.lang, confidence: lang.confidence },
    kecamatanId: kecamatanOf(p.region, text),
    candidates: matchFactChecks(claimText, factChecks, now),
  }
}

type Core = Pick<EnrichmentResult, 'claim' | 'stance' | 'sentiment' | 'score' | 'topic' | 'hoaxLikelihood' | 'reasons' | 'factCheckMatches' | 'lang' | 'langConfidence'>

function mockCore(l: Local): Core {
  const s = signalsOf(l.text)
  const sent = sentimentOf(l.text)
  const h = hoaxLikelihoodOf(s, l.post.publisherKind, l.candidates)
  return {
    claim: mockClaim(l.post.title, l.post.aiOptOut ? '' : l.post.snippet),
    stance: stanceOf(s),
    sentiment: sent.sentiment,
    score: sent.score,
    topic: topicOf(l.text),
    hoaxLikelihood: h.hoaxLikelihood,
    reasons: h.reasons,
    factCheckMatches: l.candidates,
    lang: l.lang.lang,
    langConfidence: l.lang.confidence,
  }
}

function modelCore(l: Local, it: ModelItem): Core {
  const confirmed = new Set(it.confirmedFactChecks)
  const matches = l.candidates.filter((m) => confirmed.has(m.factCheckId))
  let p = clamp01(it.hoaxLikelihood)
  const reasons = [...it.reasons]
  const deb = matches.find(debunks)
  if (deb && it.stance !== 'membantah') {
    // a fact-check organisation already rated this claim false: the likelihood never stays below that evidence
    p = Math.max(p, 0.5 + 0.4 * deb.similarity)
    if (reasons.length < 3) {
      reasons.push({
        id: `Mirip klaim yang sudah diperiksa ${deb.publisher} (vonis lembaga: ${deb.verdict}); perlu verifikasi manusia.`,
        en: `Resembles a claim already checked by ${deb.publisher} (the organisation's verdict: ${deb.verdict}); needs human verification.`,
      })
    }
  }
  return {
    claim: it.claim,
    stance: it.stance,
    sentiment: it.sentiment,
    score: round2(it.score),
    topic: it.topic,
    hoaxLikelihood: round2(Math.min(LIKELIHOOD_CAP, p)),
    reasons,
    factCheckMatches: matches,
    lang: it.lang,
    langConfidence: it.lang === l.lang.lang ? Math.max(0.8, l.lang.confidence) : 0.7,
  }
}

/* ------------------------------------------------------------------ factory */

export function createEnricher(cfg: EnrichConfig, ledger: EnrichLedger, opts: EnricherOptions = {}): Enricher {
  const log = opts.log ?? (() => {})
  const index = createClusterIndex()
  const stats: EnricherStats = { modelBatches: 0, mockBatches: 0, tokens: 0, lastMockReason: null }
  let client: EnrichClient | null = opts.client ?? null
  let queue: Promise<unknown> = Promise.resolve()

  const mockReasonFixed = (): MockReason | null => {
    if (cfg.mock || cfg.radarMock) return 'mock-mode'
    if (!cfg.apiKey && !opts.client) return 'no-key'
    return null
  }

  async function callModel(batch: Local[], signal?: AbortSignal): Promise<{ items: Map<string, ModelItem> | null; tokens: number; fail?: MockReason }> {
    if (!client) client = createClient(cfg as Config)
    const cands = new Map<string, EnrichPromptFactCheck>()
    for (const l of batch) {
      for (const m of l.candidates) {
        if (cands.size >= MAX_CANDIDATES_IN_PROMPT) break
        const f = factById.get(m.factCheckId)
        if (f && !cands.has(f.id)) cands.set(f.id, { id: f.id, publisher: f.publisher, title: f.title, ratingText: f.ratingText })
      }
    }
    const region = REGIONS[batch[0]!.post.region]?.name ?? batch[0]!.post.region
    const user = buildEnrichUserMessage(
      region,
      batch.map((l) => ({
        postId: l.post.id,
        publisher: l.post.publisher,
        publisherKind: l.post.publisherKind,
        platform: l.post.platform,
        title: l.post.title,
        snippet: l.post.aiOptOut ? '' : l.post.snippet,
        titleOnly: l.post.aiOptOut,
        langHint: l.lang.lang,
      })),
      [...cands.values()],
    )
    let msg: Anthropic.Message
    try {
      msg = await client.messages.create(
        {
          model: cfg.modelFast,
          max_tokens: Math.min(8000, 1200 + 350 * batch.length),
          system: [{ type: 'text', text: RADAR_ENRICH_SYSTEM, cache_control: { type: 'ephemeral' } }],
          tools: [{ name: ENRICH_TOOL_NAME, description: ENRICH_TOOL_DESCRIPTION, input_schema: toInputSchema(ModelBatchSchema) }],
          tool_choice: { type: 'auto' },
          messages: [{ role: 'user', content: user }],
          output_config: { effort: cfg.effortFast },
        },
        signal ? { signal } : undefined,
      )
    } catch (err) {
      log('radar enrich: model call failed, mock fallback', { error: err instanceof Error ? err.name : 'unknown' })
      return { items: null, tokens: 0, fail: 'api-error' }
    }
    const tokens = billableTokens(msg.usage)
    if (msg.stop_reason === 'refusal') return { items: null, tokens, fail: 'invalid-output' }
    const tu = msg.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === ENRICH_TOOL_NAME)
    const parsed = tu ? ModelBatchSchema.safeParse(tu.input) : null
    if (!parsed || !parsed.success) {
      log('radar enrich: invalid model output, mock fallback', { issues: parsed && !parsed.success ? parsed.error.issues.length : 0 })
      return { items: null, tokens, fail: 'invalid-output' }
    }
    const ids = new Set(batch.map((l) => l.post.id))
    const items = new Map<string, ModelItem>()
    for (const it of parsed.data.items) if (ids.has(it.postId) && !items.has(it.postId)) items.set(it.postId, it)
    return { items, tokens }
  }

  // fact checks of the current enrich call, for the prompt's candidate list
  const factById = new Map<string, NormalizedFactCheck>()

  async function runBatch(batch: Local[], ctx: EnrichContext): Promise<EnrichmentResult[]> {
    let items: Map<string, ModelItem> | null = null
    let tokens = 0
    let reason = mockReasonFixed()
    if (!reason) {
      const st = await ledger.state()
      if (st.enrichTokensToday + EST_BASE_TOKENS + EST_TOKENS_PER_POST * batch.length > st.enrichTokenCap) reason = 'token-cap'
    }
    if (!reason) {
      const r = await callModel(batch, ctx.signal)
      tokens = r.tokens
      if (tokens > 0) {
        await ledger.addEnrichTokens(tokens)
        stats.tokens += tokens
      }
      if (r.items) items = r.items
      else reason = r.fail ?? 'invalid-output'
    }
    if (items) stats.modelBatches++
    else {
      stats.mockBatches++
      stats.lastMockReason = reason
    }
    const usedModel = items ? batch.filter((l) => items!.has(l.post.id)).length : 0
    const per = usedModel ? Math.floor(tokens / usedModel) : 0
    let rest = usedModel ? tokens - per * usedModel : 0

    const out: EnrichmentResult[] = []
    for (const l of batch) {
      const it = items?.get(l.post.id)
      let core = it ? modelCore(l, it) : mockCore(l)
      let model = it ? cfg.modelFast || 'model' : 'mock'
      let t = 0
      if (it) {
        t = per + rest
        rest = 0
      }
      // a model item that breaks the schema (e.g. a verdict phrase slipped into a reason) falls back to the mock
      if (it && !EnrichmentResultSchema.safeParse({ postId: l.post.id, ...core, kecamatanId: l.kecamatanId, storyKey: 'pending', model, tokens: t }).success) {
        core = mockCore(l)
        model = 'mock'
        t = 0
      }
      const story = assignStory(index, {
        region: l.post.region,
        claim: core.claim?.id ?? l.post.title ?? l.post.snippet,
        text: l.text,
        at: Date.parse(l.post.publishedAt),
      })
      out.push(EnrichmentResultSchema.parse({ postId: l.post.id, ...core, kecamatanId: l.kecamatanId, storyKey: story.storyKey, model, tokens: t }))
    }
    return out
  }

  async function enrich(posts: readonly NormalizedPost[], ctx: EnrichContext): Promise<EnrichmentResult[]> {
    const run = async () => {
      const now = ctx.now ?? Date.now()
      factById.clear()
      for (const f of ctx.factChecks) factById.set(f.id, f)
      const order = posts
        .map((p, i) => ({ p, i }))
        .sort((a, b) => Date.parse(a.p.publishedAt) - Date.parse(b.p.publishedAt) || a.i - b.i)
      const byIndex = new Array<EnrichmentResult>(posts.length)
      for (let s = 0; s < order.length; s += BATCH_SIZE) {
        const chunk = order.slice(s, s + BATCH_SIZE)
        const res = await runBatch(
          chunk.map((c) => readLocal(c.p, ctx.factChecks, now)),
          ctx,
        )
        chunk.forEach((c, k) => (byIndex[c.i] = res[k]!))
      }
      return byIndex
    }
    const next = queue.then(run, run)
    queue = next.catch(() => {})
    return next
  }

  return {
    index,
    stats,
    enrich,
    seed: (stories) => seedFromStories(index, stories),
    prune: (before) => pruneIndex(index, before),
  }
}

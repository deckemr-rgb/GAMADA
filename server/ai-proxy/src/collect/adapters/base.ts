/**
 * collect/adapters/base.ts — what every adapter shares: availability from env (never guessed), the live status
 * tracker behind `status()`, and the HTTP door (timeouts, abort, honest error mapping). Contract §4.1.
 */
import type {
  AdapterContext,
  AdapterId,
  AdapterRequirement,
  AdapterStatus,
  Bi,
  SourceAvailability,
  SourceHealth,
  SourcePlatform,
} from '../types.js'
import { AdapterError, errorText, isAdapterError } from './errors.js'
import type { FeedCatalog } from './feeds.js'
import { dayWib, isoWib } from './util.js'

/** options of createAdapters (tests freeze the clock, skip the GDELT spacing sleep and shorten timeouts) */
export interface AdapterOptions {
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  /** overrides every adapter's request timeout (tests) */
  timeoutMs?: number
  /** outlets of the news adapters (default LIVE_CATALOG; mock mode and the tests pass MOCK_CATALOG) */
  catalog?: FeedCatalog
}
export type Env = Readonly<Record<string, string | undefined>>

/** the static description of one adapter (AdapterBase minus status, plus the texts of its table row) */
export interface AdapterSpec {
  id: AdapterId
  platform: SourcePlatform
  label: Bi
  requires: AdapterRequirement
  availabilityWhenReady: SourceAvailability
  /** availability while a requirement is missing: 'belum-live' (waiting for key / review) or 'mati' (off by decision) */
  notReady: 'belum-live' | 'mati'
  pollEveryMs: number
  minIntervalMs: number
  typicalMs: number
  costUsd: number
  costUnit: 'call' | 'item'
  storage: 'persist' | 'transient'
  /** request timeout per call */
  timeoutMs: number
  /** reason shown for the fixed states (mati / tidak-tersedia) */
  fixedReason?: Bi
  alternative?: Bi
}

const MIN = 60_000
export const POLL = { rss: 5 * MIN, gdelt: 15 * MIN, factcheck: 30 * MIN, youtube: 30 * MIN, brave: 60 * MIN, social: 15 * MIN } as const
export const TYPICAL = { rss: 600, gdelt: 15_000, factcheckRss: 1500, factcheckGoogle: 800, youtube: 700, brave: 900, social: 1200 } as const

const filled = (env: Env, k: string) => (env[k] ?? '').trim() !== ''

/** env names a spec needs that are empty */
export const missingEnv = (spec: AdapterSpec, env: Env): string[] => spec.requires.env.filter((k) => !filled(env, k))
const approved = (spec: AdapterSpec, env: Env) => !spec.requires.approvalEnv || (env[spec.requires.approvalEnv] ?? '').trim() === '1'

export function availabilityOf(spec: AdapterSpec, env: Env): SourceAvailability {
  if (spec.availabilityWhenReady === 'mati' || spec.availabilityWhenReady === 'tidak-tersedia' || spec.availabilityWhenReady === 'belum-live') return spec.availabilityWhenReady
  if (!approved(spec, env)) return spec.notReady
  if (missingEnv(spec, env).length) return 'belum-live'
  return spec.availabilityWhenReady
}

/** why the adapter is not live (ID / EN); undefined when it is live */
export function reasonOf(spec: AdapterSpec, env: Env): Bi | undefined {
  const a = availabilityOf(spec, env)
  if (a === 'live-tanpa-key' || a === 'live-dengan-key') return undefined
  if (spec.fixedReason && (spec.availabilityWhenReady === 'mati' || spec.availabilityWhenReady === 'tidak-tersedia')) return spec.fixedReason
  const miss = missingEnv(spec, env)
  const parts: Bi[] = []
  if (!approved(spec, env) && spec.requires.approval) parts.push(spec.requires.approval)
  if (miss.length) parts.push({ id: `${miss.join(', ')} belum diisi di server`, en: `${miss.join(', ')} not set on the server` })
  if (!parts.length) return spec.fixedReason
  return { id: `${parts.map((p) => p.id).join('; ')}.`, en: `${parts.map((p) => p.en).join('; ')}.` }
}

/** live state of one adapter: availability, last call, today's count (00:00 WIB), last error */
export class Tracker {
  readonly spec: AdapterSpec
  private readonly env: Env
  private readonly clock: () => number
  private latencyMs: number | null = null
  private lastOkAt: number | null = null
  private lastAttemptAt: number | null = null
  private lastError: { code: AdapterError['code']; message: Bi } | undefined
  private countDay = ''
  private count = 0
  private slow = false
  quotaLeft: number | null | undefined = undefined

  constructor(spec: AdapterSpec, env: Env, clock: () => number) {
    this.spec = spec
    this.env = env
    this.clock = clock
  }

  availability(): SourceAvailability {
    return availabilityOf(this.spec, this.env)
  }
  ready(): boolean {
    const a = this.availability()
    return a === 'live-tanpa-key' || a === 'live-dengan-key'
  }
  /** throws not-approved / not-configured without touching the network (contract §4.1) */
  assertReady(): void {
    if (this.ready()) return
    const reason = reasonOf(this.spec, this.env)?.en ?? 'not available'
    const fixed = this.spec.availabilityWhenReady !== 'live-tanpa-key' && this.spec.availabilityWhenReady !== 'live-dengan-key'
    const code = !fixed && !approved(this.spec, this.env) ? 'not-approved' : 'not-configured'
    throw new AdapterError(code, `${this.spec.id}: ${reason}`)
  }

  /** run one adapter call: readiness check, latency, today's count, honest error state */
  async run<T>(ctx: AdapterContext, fn: () => Promise<T[]>): Promise<T[]> {
    this.assertReady()
    const startedAt = ctx.now()
    this.lastAttemptAt = startedAt
    const t0 = performance.now()
    try {
      const out = await fn()
      this.latencyMs = Math.round(performance.now() - t0)
      this.slow = this.latencyMs > 1.5 * this.spec.typicalMs
      this.lastOkAt = ctx.now()
      this.lastError = undefined
      this.bump(ctx.now(), out.length)
      return out
    } catch (e) {
      this.latencyMs = Math.round(performance.now() - t0)
      const err = isAdapterError(e) ? e : toAdapterError(e)
      this.lastError = {
        code: err.code,
        message: { id: errorText(err, this.spec.label.id, ctx.now()).id, en: errorText(err, this.spec.label.en, ctx.now()).en },
      }
      ctx.log(`radar adapter ${this.spec.id} failed`, { code: err.code, status: err.status, retryAfterMs: err.retryAfterMs })
      throw err
    }
  }

  private bump(now: number, n: number): void {
    const d = dayWib(now)
    if (d !== this.countDay) {
      this.countDay = d
      this.count = 0
    }
    this.count += n
  }

  status(): AdapterStatus {
    const availability = this.availability()
    const live = availability === 'live-tanpa-key' || availability === 'live-dengan-key'
    let health: SourceHealth = 'ok'
    if (!live) health = 'mati'
    else if (this.lastError) health = 'gangguan'
    else if (this.slow) health = 'lambat'
    const today = dayWib(this.clock())
    const st: AdapterStatus = {
      id: this.spec.id,
      platform: this.spec.platform,
      label: this.spec.label,
      availability,
      health,
      latencyMs: this.latencyMs,
      typicalMs: this.spec.typicalMs,
      count: this.countDay === today ? this.count : 0,
      lastOkAt: this.lastOkAt === null ? null : isoWib(this.lastOkAt),
      lastAttemptAt: this.lastAttemptAt === null ? null : isoWib(this.lastAttemptAt),
    }
    if (live && this.lastError) st.lastError = this.lastError
    if (this.quotaLeft !== undefined) st.quotaLeft = this.quotaLeft
    const reason = reasonOf(this.spec, this.env)
    if (reason) st.reason = reason
    if (this.spec.alternative) st.alternative = this.spec.alternative
    return st
  }
}

/** the AdapterBase fields of a spec (spread into each adapter object) */
export function baseFields(spec: AdapterSpec) {
  return {
    id: spec.id,
    platform: spec.platform,
    label: spec.label,
    requires: spec.requires,
    availabilityWhenReady: spec.availabilityWhenReady,
    pollEveryMs: spec.pollEveryMs,
    minIntervalMs: spec.minIntervalMs,
    typicalMs: spec.typicalMs,
    costUsd: spec.costUsd,
    costUnit: spec.costUnit,
    storage: spec.storage,
  }
}

/* ------------------------------------------------------------------ HTTP */

function toAdapterError(e: unknown): AdapterError {
  if (isAdapterError(e)) return e
  const name = (e as { name?: string } | null)?.name
  if (name === 'TimeoutError') return new AdapterError('timeout', 'request timed out')
  if (name === 'AbortError') return new AdapterError('timeout', 'request aborted')
  return new AdapterError('network', 'network error')
}

/** Retry-After header (seconds or HTTP date) → ms */
export function retryAfterMs(res: Response, now: number): number | undefined {
  const v = res.headers.get('retry-after')
  if (!v) return undefined
  const s = Number(v)
  if (Number.isFinite(s)) return Math.max(0, s * 1000)
  const d = Date.parse(v)
  return Number.isFinite(d) ? Math.max(0, d - now) : undefined
}

export interface RequestOpts {
  timeoutMs: number
  method?: string
  headers?: Record<string, string>
  body?: string
  /**
   * map a non-2xx answer to an error before the default mapping (YouTube 403 quotaExceeded → 'quota').
   * Receives the body text; return undefined to fall through.
   */
  classify?: (res: Response, body: string) => AdapterError | undefined
}

/**
 * One request through ctx.fetch (the only network door; it sets the User-Agent). Default mapping:
 * 429 → rate-limited (+ Retry-After), 401 / 403 → blocked (never retried with tricks), other non-2xx → http,
 * timeout / abort → timeout, anything else → network. Messages never carry the URL (keys may sit in it).
 */
export async function request(ctx: AdapterContext, url: string, o: RequestOpts): Promise<Response> {
  // A ref'd timer instead of AbortSignal.timeout(): Node unrefs the latter, so a hanging call in a
  // short-lived process (selftest, netcheck) could exit before the timeout fired. Once the headers
  // arrive the timer is unref'd: it still bounds the body read but no longer holds the process open.
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(new DOMException('The operation timed out.', 'TimeoutError')), o.timeoutMs)
  const signal = AbortSignal.any([ctx.signal, timeout.signal])
  let res: Response
  try {
    const init: Parameters<AdapterContext['fetch']>[1] = { method: o.method ?? 'GET', signal }
    if (o.headers) init.headers = o.headers
    if (o.body !== undefined) init.body = o.body
    res = await ctx.fetch(url, init)
    timer.unref?.()
  } catch (e) {
    clearTimeout(timer)
    throw toAdapterError(e)
  }
  if (res.ok) return res
  let body = ''
  try {
    body = await res.text()
  } catch {
    /* body unreadable: the status is enough */
  }
  const special = o.classify?.(res, body)
  if (special) throw special
  if (res.status === 429) {
    const ra = retryAfterMs(res, ctx.now())
    throw new AdapterError('rate-limited', 'rate limited (HTTP 429)', ra === undefined ? { status: 429 } : { status: 429, retryAfterMs: ra })
  }
  if (res.status === 401 || res.status === 403) throw new AdapterError('blocked', `access refused (HTTP ${res.status})`, { status: res.status })
  throw new AdapterError('http', `HTTP ${res.status}`, { status: res.status })
}

/** body text decoded with the charset of the content-type or the XML prolog (Tempo serves ISO-8859-15) */
export async function readText(res: Response): Promise<string> {
  let buf: ArrayBuffer
  try {
    buf = await res.arrayBuffer()
  } catch (e) {
    throw toAdapterError(e)
  }
  const bytes = new Uint8Array(buf)
  let charset = /charset=([^;\s]+)/i.exec(res.headers.get('content-type') ?? '')?.[1]?.replace(/["']/g, '')
  if (!charset) {
    const head = new TextDecoder('latin1').decode(bytes.slice(0, 200))
    charset = /encoding=["']([^"']+)["']/i.exec(head)?.[1]
  }
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

export async function readJson<T>(res: Response): Promise<T> {
  const text = await readText(res)
  try {
    return JSON.parse(text) as T
  } catch {
    throw new AdapterError('parse', `not JSON: ${text.slice(0, 80).replace(/\s+/g, ' ')}`)
  }
}

/** reserve a paid call / items BEFORE making it (contract §4.1); throws 'budget' at the cap */
export function reserveOrThrow(ctx: AdapterContext, spec: AdapterSpec, usd: number, units?: number): void {
  if (!ctx.reserve(usd, units)) throw new AdapterError('budget', `${spec.id}: cost cap reached`)
}

/** the timeout to use for a spec under the options */
export const timeoutFor = (spec: AdapterSpec, opts: AdapterOptions): number => opts.timeoutMs ?? spec.timeoutMs

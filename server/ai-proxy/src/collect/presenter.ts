/**
 * collect/presenter.ts — presenter access (contract §4.5) and the small in-memory limiters of /api/radar/*.
 *
 * RADAR_PRESENTER_TOKEN (≥ 24 chars) unlocks live search, review and erasure. The comparison hashes both sides with
 * SHA-256 and compares with timingSafeEqual (constant time, equal lengths). Wrong tokens: 5 per 10 min per client
 * IP hash, then 429 before any comparison. Tokens are never logged or stored.
 */
import { createHash, timingSafeEqual } from 'node:crypto'

/** fixed-window counter per key (in memory; one Node process owns the collector) */
export class WindowLimiter {
  private hits = new Map<string, { win: number; n: number }>()
  constructor(
    readonly limit: number,
    readonly windowMs: number,
    private now: () => number,
  ) {}
  private slot(key: string) {
    const win = Math.floor(this.now() / this.windowMs)
    let h = this.hits.get(key)
    if (!h || h.win !== win) {
      h = { win, n: 0 }
      this.hits.set(key, h)
      if (this.hits.size > 5000) this.sweep(win)
    }
    return h
  }
  /** count one hit; ok=false once the limit is passed */
  hit(key: string): { ok: boolean; retryAfterSec: number } {
    const h = this.slot(key)
    h.n++
    return { ok: h.n <= this.limit, retryAfterSec: this.retryAfter() }
  }
  /** limit reached already (without counting) */
  blocked(key: string): boolean {
    return this.slot(key).n >= this.limit
  }
  retryAfter(): number {
    const t = this.now()
    return Math.max(1, Math.ceil(((Math.floor(t / this.windowMs) + 1) * this.windowMs - t) / 1000))
  }
  private sweep(win: number) {
    for (const [k, v] of this.hits) if (v.win !== win) this.hits.delete(k)
  }
}

export type PresenterCheck =
  /** no Authorization header */
  | 'none'
  | 'ok'
  /** a token was sent but it is wrong (or presenter mode is off) */
  | 'bad'
  /** too many wrong tokens from this client */
  | 'limited'

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest()

export function createPresenter(token: string | undefined, now: () => number) {
  const expected = token ? sha(token) : null
  const failures = new WindowLimiter(5, 10 * 60_000, now)
  return {
    enabled: expected !== null,
    /** check an Authorization header ('Bearer <token>') for the client `ipHash` */
    check(authorization: string | undefined, ipHash: string): PresenterCheck {
      const m = authorization?.match(/^Bearer\s+(\S{1,512})\s*$/i)
      if (!authorization) return 'none'
      if (failures.blocked(ipHash)) return 'limited'
      const given = sha(m?.[1] ?? '')
      const ok = expected !== null && m !== null && m !== undefined && timingSafeEqual(given, expected)
      if (ok) return 'ok'
      failures.hit(ipHash)
      return 'bad'
    },
    retryAfterSec: () => failures.retryAfter(),
  }
}
export type Presenter = ReturnType<typeof createPresenter>

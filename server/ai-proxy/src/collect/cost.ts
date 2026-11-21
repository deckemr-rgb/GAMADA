/**
 * collect/cost.ts — the cost ledger and its hard caps (plan decision #25, contract §4.6):
 *
 * - paid sources together ≤ RADAR_DAILY_USD_CAP per WIB day (default $2)
 * - Brave additionally ≤ RADAR_BRAVE_MONTHLY_USD_CAP per calendar month (default $10)
 * - enrichment ≤ RADAR_ENRICH_DAILY_TOKENS per WIB day (default 500 000), separate from AI_DAILY_TOKEN_BUDGET
 *
 * Adapters call `ctx.reserve(usd)` BEFORE a paid call; a false answer means the cap would be crossed and the call
 * must not happen. Free calls are recorded too (calls / units per source, e.g. YouTube search quota).
 */
import type { AdapterId, CostState, LedgerKey } from './types.js'
import { dayWib } from './canon.js'
import type { RadarStore } from './store.js'

const EPS = 1e-9

export interface CostCaps {
  dailyUsdCap: number
  braveMonthlyUsdCap: number
  enrichDailyTokens: number
}

/** what lane C's enricher receives (`createEnricher(cfg, ledger)`) */
export interface EnrichLedger {
  /** true when `tokens` more enrichment tokens fit in today's cap */
  enrichAllowed: (tokens?: number) => boolean
  addEnrichTokens: (tokens: number) => void
  enrichTokensLeft: () => number
  state: () => CostState
}

export function createCost(store: RadarStore, caps: CostCaps, now: () => number) {
  const today = () => dayWib(now())
  const paidToday = (day: string): number =>
    store.ledgerDay(day).reduce((s, r) => (r.key === 'enrich' ? s : s + r.usd), 0)
  const braveMonth = (day: string): number => store.ledgerSum(day.slice(0, 7), 'brave')?.usd ?? 0
  const tokensToday = (day: string): number => store.ledgerSum(day, 'enrich')?.tokens ?? 0

  /** remaining paid budget for an adapter today (Brave also bounded by its month) */
  const usdLeft = (key: AdapterId): number => {
    const day = today()
    let left = caps.dailyUsdCap - paidToday(day)
    if (key === 'brave') left = Math.min(left, caps.braveMonthlyUsdCap - braveMonth(day))
    return Math.max(0, left)
  }

  const ledger = {
    /** reserve a call's cost; false = it would cross a cap (nothing is recorded then) */
    reserve(key: AdapterId, usd: number, units = 1): boolean {
      const day = today()
      const cost = Number.isFinite(usd) && usd > 0 ? usd : 0
      if (cost > 0 && cost > usdLeft(key) + EPS) return false
      store.ledgerAdd(day, key, { calls: 1, units: Math.max(0, Math.round(units)), usd: cost })
      return true
    },
    /** whether one more call of this adapter fits (used for the 429 budget_exhausted decision) */
    canAfford(key: AdapterId, usdPerCall: number): boolean {
      return usdPerCall <= 0 || usdPerCall <= usdLeft(key) + EPS
    },
    usdLeft,
    callsToday(key: LedgerKey): number {
      return store.ledgerSum(today(), key)?.calls ?? 0
    },
    enrichAllowed(tokens = 0): boolean {
      return tokensToday(today()) + Math.max(0, tokens) <= caps.enrichDailyTokens
    },
    addEnrichTokens(tokens: number): void {
      if (tokens > 0) store.ledgerAdd(today(), 'enrich', { calls: 1, tokens: Math.round(tokens) })
    },
    enrichTokensLeft(): number {
      return Math.max(0, caps.enrichDailyTokens - tokensToday(today()))
    },
    state(): CostState {
      const day = today()
      return {
        day,
        usdToday: round(paidToday(day)),
        usdCap: caps.dailyUsdCap,
        braveMonthUsd: round(braveMonth(day)),
        braveMonthCap: caps.braveMonthlyUsdCap,
        enrichTokensToday: tokensToday(day),
        enrichTokenCap: caps.enrichDailyTokens,
      }
    },
  }
  return ledger
}
export type CostLedger = ReturnType<typeof createCost>

/** the slice of the ledger lane C's enricher sees */
export const enrichLedgerOf = (c: CostLedger): EnrichLedger => ({
  enrichAllowed: (t) => c.enrichAllowed(t),
  addEnrichTokens: (t) => c.addEnrichTokens(t),
  enrichTokensLeft: () => c.enrichTokensLeft(),
  state: () => c.state(),
})

const round = (n: number) => Math.round(n * 1e6) / 1e6

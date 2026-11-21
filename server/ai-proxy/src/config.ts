/**
 * config.ts — every environment variable the proxy reads, parsed once per app instance.
 * Runtimes hand env over differently (process.env, Workers bindings), so the app factory takes a
 * plain string map and never touches `process` itself.
 */

export type ProxyEnv = Record<string, string | undefined>
export type Effort = 'low' | 'medium' | 'high'

export interface Config {
  apiKey: string | undefined
  /** optional gateway / test server; SDK default when unset */
  baseUrl: string | undefined
  modelFast: string
  modelSmart: string
  modelExtract: string
  effortFast: Effort
  effortSmart: Effort
  maxOutputTokens: number
  maxToolRounds: number
  /** 0 = unlimited */
  dailyTokenBudget: number
  rateLimitPerIp: number
  rateLimitWindowSec: number
  /** exact origins; ['*'] allows any origin (not recommended in production) */
  allowedOrigins: string[]
  redisUrl: string | undefined
  redisToken: string | undefined
  mock: boolean
  mockDelayMs: number
  /** read the client IP from X-Forwarded-For / CF-Connecting-IP / X-Real-IP */
  trustProxy: boolean
  logLevel: 'info' | 'silent'
}

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

const int = (v: string | undefined, d: number, min = 0, max = Number.MAX_SAFE_INTEGER): number => {
  if (v === undefined || v.trim() === '') return d
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
}
const bool = (v: string | undefined, d: boolean): boolean =>
  v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())
const effort = (v: string | undefined, d: Effort): Effort =>
  v === 'low' || v === 'medium' || v === 'high' ? v : d
const str = (v: string | undefined): string | undefined => (v && v.trim() ? v.trim() : undefined)

export function readConfig(env: ProxyEnv): Config {
  const mock = bool(env.AI_MOCK, false)
  const modelSmart = str(env.AI_MODEL_SMART) ?? 'claude-sonnet-5-5'
  return {
    apiKey: str(env.ANTHROPIC_API_KEY),
    baseUrl: str(env.ANTHROPIC_BASE_URL),
    modelFast: str(env.AI_MODEL_FAST) ?? 'claude-haiku-5-5',
    modelSmart,
    // owner decision: extraction reads documents with the SMART model unless overridden
    modelExtract: str(env.AI_MODEL_EXTRACT) ?? modelSmart,
    effortFast: effort(env.AI_EFFORT_FAST, 'low'),
    effortSmart: effort(env.AI_EFFORT_SMART, 'low'),
    maxOutputTokens: int(env.AI_MAX_OUTPUT_TOKENS, 2048, 256, 16000),
    maxToolRounds: int(env.AI_MAX_TOOL_ROUNDS, 3, 1, 6),
    dailyTokenBudget: int(env.AI_DAILY_TOKEN_BUDGET, 2_000_000, 0),
    // the site's Playwright suite hammers the mock; keep the real default only for real traffic
    rateLimitPerIp: int(env.RATE_LIMIT_PER_IP, mock ? 1000 : 20, 1),
    rateLimitWindowSec: int(env.RATE_LIMIT_WINDOW_SEC, 600, 10, 86_400),
    allowedOrigins: (str(env.ALLOWED_ORIGINS)?.split(',') ?? DEFAULT_ORIGINS)
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    redisUrl: str(env.REDIS_URL),
    redisToken: str(env.REDIS_TOKEN) ?? str(env.UPSTASH_REDIS_REST_TOKEN),
    mock,
    mockDelayMs: int(env.AI_MOCK_DELAY_MS, 15, 0, 2000),
    trustProxy: bool(env.TRUST_PROXY, true),
    logLevel: env.LOG_LEVEL === 'silent' ? 'silent' : 'info',
  }
}

/* ------------------------------------------------------------------ Radar Isu Live collector (Tahap 12) */

export type RadarRegion = 'bojonegoro' | 'bandung' | 'padang'
export const RADAR_REGION_IDS: readonly RadarRegion[] = ['bojonegoro', 'bandung', 'padang']
export const DEFAULT_RADAR_UA = 'GAMADA-RadarIsu/0.1 (demo)'

export interface RadarConfig {
  /** 'live' = real adapters (Node/Docker only), 'mock' = synthetic fixtures, 'off' = no collector */
  mode: 'live' | 'mock' | 'off'
  /** why the mode is 'off' */
  reason?: 'disabled' | 'no-salt'
  /** RADAR_MOCK_FAIL: adapter ids that fail in mock mode; 'all' = every adapter */
  mockFail: ReadonlySet<string> | 'all'
  dbPath: string
  poll: boolean
  /** RADAR_POLL_PAID: background polling also calls paid sources (default off: their caps stay for presenter searches) */
  pollPaid: boolean
  regions: RadarRegion[]
  /** undefined when unset or shorter than 24 chars (presenter off) */
  presenterToken: string | undefined
  /** a token was set but rejected for being shorter than 24 chars (logged at boot, never the token) */
  presenterTokenTooShort: boolean
  publicCache: boolean
  salt: string
  userAgent: string
  /** RADAR_USER_AGENT was set but rejected (looked like it carried personal data) */
  userAgentRejected: boolean
  dailyUsdCap: number
  braveMonthlyUsdCap: number
  enrichDailyTokens: number
  retentionDays: number
}

const num = (v: string | undefined, d: number, min: number, max: number): number => {
  if (v === undefined || v.trim() === '') return d
  const n = Number.parseFloat(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
}

/**
 * The outbound User-Agent must be generic: no e-mail, no URL with a person's page, no '@'. Anything outside a small
 * product-token alphabet falls back to the default (spec §7.3: no personal data in outbound requests).
 */
export function safeUserAgent(v: string | undefined): { ua: string; rejected: boolean } {
  const s = str(v)
  if (!s) return { ua: DEFAULT_RADAR_UA, rejected: false }
  const ok = s.length <= 100 && /^[A-Za-z0-9 ._/();:+-]+$/.test(s) && !/mailto|https?:/i.test(s)
  return ok ? { ua: s, rejected: false } : { ua: DEFAULT_RADAR_UA, rejected: true }
}

/** Fixed salt of mock mode (fixtures only; live mode requires RADAR_PSEUDONYM_SALT). */
export const MOCK_PSEUDONYM_SALT = 'gamada-radar-mock-salt-0001'

export function readRadarConfig(env: ProxyEnv): RadarConfig {
  const mock = bool(env.RADAR_MOCK, false)
  const enabled = bool(env.RADAR_ENABLED, false)
  const salt = str(env.RADAR_PSEUDONYM_SALT)
  const saltOk = salt !== undefined && salt.length >= 16
  const mode: RadarConfig['mode'] = mock ? 'mock' : enabled && saltOk ? 'live' : 'off'
  const reason: RadarConfig['reason'] = mode !== 'off' ? undefined : enabled ? 'no-salt' : 'disabled'
  const failRaw = (str(env.RADAR_MOCK_FAIL) ?? '').toLowerCase()
  const mockFail: RadarConfig['mockFail'] =
    failRaw === 'all' ? 'all' : new Set(failRaw.split(',').map((s) => s.trim()).filter(Boolean))
  const regions = (str(env.RADAR_REGIONS)?.split(',') ?? [...RADAR_REGION_IDS])
    .map((r) => r.trim().toLowerCase())
    .filter((r): r is RadarRegion => (RADAR_REGION_IDS as readonly string[]).includes(r))
  const token = str(env.RADAR_PRESENTER_TOKEN)
  const ua = safeUserAgent(env.RADAR_USER_AGENT)
  return {
    mode,
    ...(reason ? { reason } : {}),
    mockFail,
    dbPath: str(env.RADAR_DB_PATH) ?? (mock ? ':memory:' : './data/radar.sqlite'),
    poll: bool(env.RADAR_POLL, true),
    pollPaid: bool(env.RADAR_POLL_PAID, false),
    regions: regions.length ? [...new Set(regions)] : [...RADAR_REGION_IDS],
    presenterToken: token && token.length >= 24 ? token : undefined,
    presenterTokenTooShort: token !== undefined && token.length < 24,
    publicCache: bool(env.RADAR_PUBLIC_CACHE, false),
    salt: mock ? (saltOk ? (salt as string) : MOCK_PSEUDONYM_SALT) : (salt ?? ''),
    userAgent: ua.ua,
    userAgentRejected: ua.rejected,
    dailyUsdCap: num(env.RADAR_DAILY_USD_CAP, 2, 0, 1000),
    braveMonthlyUsdCap: num(env.RADAR_BRAVE_MONTHLY_USD_CAP, 10, 0, 10_000),
    enrichDailyTokens: int(env.RADAR_ENRICH_DAILY_TOKENS, 500_000, 0),
    retentionDays: int(env.RADAR_RETENTION_DAYS, 30, 1, 30),
  }
}

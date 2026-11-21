/**
 * collect/health.ts — honest source states (contract §5 invariant 9) and the /api/radar/health answer.
 *
 * An adapter's own `status()` says what it CAN do (availability from env, reason, alternative, quota); the collector
 * core's runtime record says what it DID (latency, last ok, last error, count today). Mapping:
 * - availability not live-*            → status 'mati' + reason
 * - live, last call failed             → 'gangguan' + error
 * - live, never called yet             → 'menunggu' + note (not a disruption: nothing has failed)
 * - live, latency > 1.5 × typical      → 'lambat'
 * - otherwise                          → 'ok'
 */
import type {
  AdapterErrorCode,
  AdapterId,
  AdapterStatus,
  Bi,
  RadarHealth,
  RadarMode,
  RegionId,
  SourceAdapter,
  SourceHealth,
  SourceStatusWire,
} from './types.js'
import { isoWib } from './canon.js'

export const ALL_ADAPTER_IDS: readonly AdapterId[] = [
  'gdelt', 'rss', 'factcheck-rss', 'factcheck-google', 'youtube', 'brave', 'reddit',
  'threads', 'instagram', 'facebook', 'x', 'tiktok', 'apify', 'google-news',
]

export const isLiveAvailability = (a: AdapterStatus['availability']): boolean => a === 'live-tanpa-key' || a === 'live-dengan-key'

/** what the core remembers about one adapter's calls */
export interface RuntimeState {
  latencyMs: number | null
  lastOkAt: number | null
  lastAttemptAt: number | null
  lastError: { code: AdapterErrorCode; message: string } | null
  /** consecutive failures (backoff) */
  failures: number
  /** no scheduled call before this epoch ms */
  backoffUntil: number
}
export const emptyRuntime = (): RuntimeState => ({ latencyMs: null, lastOkAt: null, lastAttemptAt: null, lastError: null, failures: 0, backoffUntil: 0 })

export const ERROR_TEXT: Record<AdapterErrorCode, Bi> = {
  'not-configured': { id: 'Key atau token belum diisi di server.', en: 'The key or token is not set on the server.' },
  'not-approved': { id: 'Menunggu izin atau app review platform.', en: 'Waiting for the platform approval or app review.' },
  'rate-limited': { id: 'Dibatasi sumber (terlalu banyak permintaan); dicoba lagi nanti.', en: 'Rate limited by the source; retrying later.' },
  quota: { id: 'Kuota harian sumber habis.', en: 'The source’s daily quota is used up.' },
  budget: { id: 'Batas biaya harian tercapai.', en: 'The daily cost cap is reached.' },
  http: { id: 'Sumber menjawab dengan galat.', en: 'The source answered with an error.' },
  timeout: { id: 'Sumber tidak menjawab tepat waktu.', en: 'The source did not answer in time.' },
  parse: { id: 'Jawaban sumber tidak bisa dibaca.', en: 'The source’s answer could not be read.' },
  blocked: { id: 'Akses ditolak sumber (tidak ditembus).', en: 'Access refused by the source (not bypassed).' },
  network: { id: 'Sumber tidak bisa dihubungi.', en: 'The source could not be reached.' },
}
const NO_CALL_YET: Bi = { id: 'Menunggu panggilan pertama ke sumber.', en: 'Waiting for the first call to the source.' }

export function toSourceStatusWire(
  adapter: SourceAdapter,
  rt: RuntimeState,
  o: { startedAt: number; countToday: number },
): SourceStatusWire {
  let st: AdapterStatus
  try {
    st = adapter.status()
  } catch {
    st = { id: adapter.id, platform: adapter.platform, label: adapter.label, availability: 'belum-live', health: 'mati', latencyMs: null, typicalMs: adapter.typicalMs, count: 0, lastOkAt: null, lastAttemptAt: null, reason: { id: 'Status adapter tidak terbaca.', en: 'The adapter status could not be read.' } }
  }
  const live = isLiveAvailability(st.availability)
  const typicalMs = adapter.typicalMs || st.typicalMs
  let status: SourceHealth
  let error: Bi | undefined
  let note: Bi | undefined
  if (!live) status = 'mati'
  else if (rt.lastError && (rt.lastOkAt === null || (rt.lastAttemptAt ?? 0) > rt.lastOkAt)) {
    status = 'gangguan'
    error = ERROR_TEXT[rt.lastError.code] ?? ERROR_TEXT.http
  } else if (rt.lastAttemptAt === null) {
    status = 'menunggu'
    note = NO_CALL_YET
  } else status = rt.latencyMs !== null && rt.latencyMs > 1.5 * typicalMs ? 'lambat' : 'ok'

  const wire: SourceStatusWire = {
    id: `src-${adapter.id}`,
    adapterId: adapter.id,
    platform: st.platform ?? adapter.platform,
    label: st.label ?? adapter.label,
    status,
    latencyMs: live ? rt.latencyMs ?? 0 : 0,
    typicalMs,
    count: o.countToday,
    lastUpdated: isoWib(rt.lastOkAt ?? o.startedAt),
    origin: 'live',
    availability: st.availability,
  }
  if (error) wire.error = error
  if (st.quotaLeft !== undefined) wire.quotaLeft = st.quotaLeft
  if (!live) wire.reason = st.reason ?? { id: 'Sumber tidak aktif di server ini.', en: 'This source is not active on this server.' }
  else if (note) wire.reason = note
  else if (st.reason) wire.reason = st.reason
  if (st.alternative) wire.alternative = st.alternative
  return wire
}

/** the answer of /api/radar/health when no collector runs */
export function healthOff(reason: string, now: number): RadarHealth {
  return {
    radar: false,
    mode: 'off',
    version: 1,
    presenter: false,
    publicCache: false,
    regions: [],
    sources: { total: 0, live: 0 },
    lastCollectedAt: null,
    retentionDays: 30,
    serverTime: isoWib(now),
    reason,
  }
}

export function healthOn(o: {
  mode: Exclude<RadarMode, 'off'>
  presenter: boolean
  publicCache: boolean
  regions: RegionId[]
  sources: SourceStatusWire[]
  lastCollectedAt: number | null
  retentionDays: number
  now: number
}): RadarHealth {
  return {
    radar: true,
    mode: o.mode,
    version: 1,
    presenter: o.presenter,
    publicCache: o.publicCache,
    regions: o.regions,
    sources: { total: o.sources.length, live: o.sources.filter((s) => isLiveAvailability(s.availability)).length },
    lastCollectedAt: o.lastCollectedAt === null ? null : isoWib(o.lastCollectedAt),
    retentionDays: o.retentionDays,
    serverTime: isoWib(o.now),
  }
}

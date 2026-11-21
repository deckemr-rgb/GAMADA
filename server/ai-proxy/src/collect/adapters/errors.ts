/**
 * collect/adapters/errors.ts — the one error type adapters throw (contract §4.1 "fail honestly").
 * Messages never contain a key, a token or a full request URL with query parameters.
 */
import type { AdapterErrorCode, AdapterErrorInfo, Bi } from '../types.js'

export class AdapterError extends Error implements AdapterErrorInfo {
  readonly code: AdapterErrorCode
  readonly status?: number
  readonly retryAfterMs?: number
  constructor(code: AdapterErrorCode, message: string, extra: { status?: number; retryAfterMs?: number } = {}) {
    super(message)
    this.name = 'AdapterError'
    this.code = code
    if (extra.status !== undefined) this.status = extra.status
    if (extra.retryAfterMs !== undefined) this.retryAfterMs = extra.retryAfterMs
  }
}

export const isAdapterError = (e: unknown): e is AdapterError => e instanceof AdapterError

/** HH:MM WIB of an epoch ms (for "dicoba lagi pukul …") */
function hhmmWib(ms: number): string {
  const d = new Date(ms + 7 * 3600_000)
  return `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`
}

/** the honest health-panel text of an error (ID / EN); `label` is the source name */
export function errorText(e: AdapterErrorInfo, label: string, now: number): Bi {
  const at = e.retryAfterMs ? hhmmWib(now + e.retryAfterMs) : null
  switch (e.code) {
    case 'rate-limited':
      return {
        id: `${label} membatasi permintaan${at ? `; dicoba lagi pukul ${at} WIB` : ''}.`,
        en: `${label} is rate limiting requests${at ? `; retrying at ${at} WIB` : ''}.`,
      }
    case 'quota':
      return { id: `Kuota harian ${label} habis; pulih besok.`, en: `${label} daily quota is used up; it resets tomorrow.` }
    case 'budget':
      return { id: `Batas biaya ${label} tercapai; tidak ada panggilan sampai batas pulih.`, en: `The ${label} cost cap is reached; no calls until it resets.` }
    case 'blocked':
      return { id: `${label} menolak akses (${e.status ?? 'tanpa kode'}); tidak dicoba dengan cara lain.`, en: `${label} refused access (${e.status ?? 'no code'}); not retried any other way.` }
    case 'timeout':
      return { id: `${label} tidak menjawab dalam batas waktu.`, en: `${label} did not answer in time.` }
    case 'parse':
      return { id: `Jawaban ${label} tidak bisa dibaca.`, en: `The ${label} answer could not be read.` }
    case 'http':
      return { id: `${label} menjawab dengan galat HTTP ${e.status ?? ''}.`.replace(' .', '.'), en: `${label} answered with HTTP error ${e.status ?? ''}.`.replace(' .', '.') }
    case 'network':
      return { id: `Tidak bisa tersambung ke ${label}.`, en: `Could not connect to ${label}.` }
    case 'not-configured':
      return { id: `${label} belum dikonfigurasi.`, en: `${label} is not configured.` }
    case 'not-approved':
      return { id: `${label} belum disetujui.`, en: `${label} is not approved yet.` }
  }
}

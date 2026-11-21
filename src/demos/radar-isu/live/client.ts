/**
 * radar-isu/live/client.ts — HTTP + SSE reader of the Radar Isu collector (contract docs/build/tahap12-contract.md
 * §4.4). Lazy. The stream is read with fetch + ReadableStream (not EventSource), so the presenter token rides in an
 * Authorization header and never appears in a URL. The token is never logged; errors carry only the error code.
 */
import type { RadarErrorBody, RadarErrorCode, RadarEventMap, RadarEventName } from './types'

export interface ClientCfg {
  /** collector base URL ('' = same origin) */
  base: string
  /** presenter token (Bearer), when the presenter signed in */
  token?: string | null
}

export class RadarHttpError extends Error {
  readonly status: number
  readonly code: RadarErrorCode | 'http' | 'network' | 'format'
  readonly retryable: boolean
  constructor(status: number, code: RadarHttpError['code'], retryable = false) {
    super(`radar ${code} (${status})`)
    this.status = status
    this.code = code
    this.retryable = retryable
  }
}

const headers = (cfg: ClientCfg, accept: string, json = false): Record<string, string> => ({
  Accept: accept,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
  ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
})

async function fail(r: Response): Promise<never> {
  let code: RadarHttpError['code'] = 'http'
  let retryable = r.status >= 500
  try {
    const b = (await r.json()) as RadarErrorBody
    if (b && b.error && typeof b.error.code === 'string') {
      code = b.error.code
      retryable = !!b.error.retryable
    }
  } catch {
    /* not the error envelope (e.g. an HTML page): keep 'http' */
  }
  throw new RadarHttpError(r.status, code, retryable)
}

async function json<T>(r: Response): Promise<T> {
  if (!r.ok) return fail(r)
  if (!/application\/json/i.test(r.headers.get('content-type') ?? '')) throw new RadarHttpError(r.status, 'format')
  return (await r.json()) as T
}

async function send(input: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(input, { ...init, cache: 'no-store', credentials: 'omit' })
  } catch (e) {
    if ((e as { name?: string }).name === 'AbortError') throw e
    throw new RadarHttpError(0, 'network', true)
  }
}

export async function getJson<T>(cfg: ClientCfg, path: string, signal?: AbortSignal): Promise<T> {
  return json<T>(await send(`${cfg.base}${path}`, { headers: headers(cfg, 'application/json'), signal }))
}

export async function postJson<T>(cfg: ClientCfg, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return json<T>(await send(`${cfg.base}${path}`, { method: 'POST', headers: headers(cfg, 'application/json', true), body: JSON.stringify(body), signal }))
}

export type StreamHandler = <K extends RadarEventName>(name: K, data: RadarEventMap[K]) => void

const EVENTS: ReadonlySet<string> = new Set<RadarEventName>(['hello', 'post', 'story', 'factcheck', 'source_status', 'done', 'error'])

/** one SSE frame ("event: x\ndata: {…}") → [name, payload], or null for a comment / ping / unknown / broken frame */
export function parseFrame(frame: string): [RadarEventName, unknown] | null {
  let name = 'message'
  const data: string[] = []
  for (const line of frame.split(/\r?\n/)) {
    if (!line || line.startsWith(':')) continue
    const i = line.indexOf(':')
    const field = i < 0 ? line : line.slice(0, i)
    const value = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '')
    if (field === 'event') name = value
    else if (field === 'data') data.push(value)
  }
  if (!EVENTS.has(name) || !data.length) return null
  try {
    return [name as RadarEventName, JSON.parse(data.join('\n'))]
  } catch {
    return null
  }
}

/**
 * Read an SSE stream until it ends or `signal` aborts. Resolves when the server closes the stream; rejects with a
 * RadarHttpError when the request fails or the answer is not an event stream.
 */
export async function readStream(cfg: ClientCfg, path: string, onEvent: StreamHandler, signal: AbortSignal): Promise<void> {
  const r = await send(`${cfg.base}${path}`, { headers: headers(cfg, 'text/event-stream'), signal })
  if (!r.ok) return fail(r)
  if (!/text\/event-stream/i.test(r.headers.get('content-type') ?? '') || !r.body) throw new RadarHttpError(r.status, 'format')
  const reader = r.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      let cut = buf.search(/\r?\n\r?\n/)
      while (cut >= 0) {
        const frame = buf.slice(0, cut)
        buf = buf.slice(cut).replace(/^\r?\n\r?\n/, '')
        const ev = parseFrame(frame)
        if (ev) onEvent(ev[0], ev[1] as never)
        cut = buf.search(/\r?\n\r?\n/)
      }
    }
    const tail = parseFrame(buf)
    if (tail) onEvent(tail[0], tail[1] as never)
  } finally {
    reader.releaseLock()
  }
}

/**
 * collect/sse.ts — Server-Sent Events of GET /api/radar/stream (contract §4.4).
 *
 * Frame: `event: <name>\ndata: <json>\nid: <n>\n\n`; a `: ping` comment every 15 s keeps proxies from closing the
 * connection. Every channel (public region cache, presenter region, one per search job) keeps a ring buffer, so a
 * client that reconnects with `Last-Event-ID` gets what it missed, and a job stream opened after POST /search
 * replays the job from its start.
 */
import type { RadarEventMap, RadarEventName } from './types.js'

export const PING_MS = 15_000
export const PING_FRAME = ': ping\n\n'

export function frame<N extends RadarEventName>(name: N, payload: RadarEventMap[N], id?: number): string {
  // JSON.stringify never emits a raw newline, so one data line is always enough
  return `event: ${name}\ndata: ${JSON.stringify(payload)}\n${id === undefined ? '' : `id: ${id}\n`}\n`
}

export interface BufferedEvent {
  id: number
  name: RadarEventName
  payload: unknown
  /** publish time (ms), for the buffer's maximum age */
  at: number
}
type Listener = (e: BufferedEvent) => void

class Channel {
  seq = 0
  buffer: BufferedEvent[] = []
  listeners = new Set<Listener>()
  closed = false
  constructor(readonly cap: number) {}
}

/** buffered events never outlive the snapshot window (24 h, well under the 30-day retention) */
export const BUFFER_MAX_AGE_MS = 24 * 3600_000

export function createHub(defaultCap = 300, o: { now?: () => number; maxAgeMs?: number } = {}) {
  const channels = new Map<string, Channel>()
  const now = o.now ?? Date.now
  const maxAgeMs = o.maxAgeMs ?? BUFFER_MAX_AGE_MS
  const channel = (key: string, cap = defaultCap): Channel => {
    let ch = channels.get(key)
    if (!ch) {
      ch = new Channel(cap)
      channels.set(key, ch)
    }
    return ch
  }
  return {
    open: (key: string, cap?: number) => void channel(key, cap),
    has: (key: string) => channels.has(key),
    publish<N extends RadarEventName>(key: string, name: N, payload: RadarEventMap[N]): void {
      const ch = channel(key)
      if (ch.closed) return
      const e: BufferedEvent = { id: ++ch.seq, name, payload, at: now() }
      ch.buffer.push(e)
      if (ch.buffer.length > ch.cap) ch.buffer.splice(0, ch.buffer.length - ch.cap)
      for (const l of ch.listeners) l(e)
    },
    /** events after `afterId` (all when 0), never older than the maximum age */
    replay: (key: string, afterId: number): BufferedEvent[] => {
      const ch = channel(key)
      const cutoff = now() - maxAgeMs
      if (ch.buffer.length && ch.buffer[0]!.at < cutoff) ch.buffer = ch.buffer.filter((e) => e.at >= cutoff)
      return ch.buffer.filter((e) => e.id > afterId)
    },
    /**
     * drop buffered events from every channel (erasure, retention): `remove` returns true for an event that must
     * never be replayed again; returns how many were dropped
     */
    forget(remove: (e: BufferedEvent) => boolean): number {
      let n = 0
      for (const ch of channels.values()) {
        const keep = ch.buffer.filter((e) => !remove(e))
        n += ch.buffer.length - keep.length
        ch.buffer = keep
      }
      return n
    },
    subscribe(key: string, fn: Listener): () => void {
      const ch = channel(key)
      ch.listeners.add(fn)
      return () => ch.listeners.delete(fn)
    },
    /** no more events on this channel (a finished job) */
    close: (key: string) => {
      const ch = channels.get(key)
      if (ch) ch.closed = true
    },
    isClosed: (key: string) => channels.get(key)?.closed ?? false,
    drop: (key: string) => void channels.delete(key),
    listeners: (key: string) => channels.get(key)?.listeners.size ?? 0,
  }
}
export type Hub = ReturnType<typeof createHub>

export interface StreamOptions {
  hub: Hub
  key: string
  /** frame written first (no id, so it does not move Last-Event-ID) */
  hello: string
  /** replay buffered events with an id above this (Last-Event-ID) */
  afterId: number
  /** end the response after an event with this name (a job's `done`) */
  endOn?: RadarEventName
  signal?: AbortSignal
  pingMs?: number
  /** end the response after this long (the client reopens it); bounds idle public connections */
  maxLifetimeMs?: number
  onClose?: () => void
}

/** a client that left this many frames unread is dropped instead of being buffered without limit */
export const MAX_UNREAD_FRAMES = 64

/** a text/event-stream Response fed from a hub channel */
export function sseResponse(o: StreamOptions): Response {
  const encoder = new TextEncoder()
  let cleanup = () => {}
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true
      let unsubscribe = () => {}
      let ping: ReturnType<typeof setInterval> | undefined
      let life: ReturnType<typeof setTimeout> | undefined
      const write = (s: string) => {
        if (!open) return
        try {
          controller.enqueue(encoder.encode(s))
        } catch {
          finish()
        }
      }
      const finish = () => {
        if (!open) return
        open = false
        unsubscribe()
        if (ping) clearInterval(ping)
        if (life) clearTimeout(life)
        o.signal?.removeEventListener('abort', finish)
        o.onClose?.()
        try {
          controller.close()
        } catch {
          /* already closed */
        }
      }
      cleanup = finish
      const send = (e: BufferedEvent) => {
        write(frame(e.name, e.payload as never, e.id))
        if (o.endOn && e.name === o.endOn) finish()
      }
      write(o.hello)
      for (const e of o.hub.replay(o.key, o.afterId)) {
        send(e)
        if (!open) return
      }
      const off = o.hub.subscribe(o.key, send)
      unsubscribe = () => void off()
      ping = setInterval(() => {
        // a reader that left MAX_UNREAD_FRAMES frames unread for a whole ping period stopped reading: close it
        // instead of queueing every event and ping for ever (the replay burst has long been drained by then)
        if ((controller.desiredSize ?? 1) <= 0) finish()
        else write(PING_FRAME)
      }, o.pingMs ?? PING_MS)
      ping.unref?.()
      if (o.maxLifetimeMs) {
        life = setTimeout(finish, o.maxLifetimeMs)
        life.unref?.()
      }
      if (o.signal?.aborted) finish()
      else o.signal?.addEventListener('abort', finish, { once: true })
      // a closed channel with nothing left to say (job finished before the client connected and done was replayed)
      if (o.endOn && o.hub.isClosed(o.key) && open) finish()
    },
    cancel() {
      cleanup()
    },
  }, new CountQueuingStrategy({ highWaterMark: MAX_UNREAD_FRAMES }))
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    },
  })
}

/** parse a Last-Event-ID header (non-numeric → 0) */
export const lastEventId = (h: string | undefined): number => {
  const n = Number.parseInt(h ?? '', 10)
  return Number.isFinite(n) && n > 0 ? n : 0
}

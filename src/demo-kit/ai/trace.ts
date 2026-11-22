/**
 * ai/trace.ts — the agent traces GAMADA Inti "Agen" shows: `useAiChat` appends one row per finished answer (any
 * product) to a ring of the last 10 (module store + sessionStorage, so an answer given in Sapa Warga is there after
 * navigating to Inti). No seeded / fake traces: an empty ring is an honest empty state.
 */
import { useSyncExternalStore } from 'react'
import type { ProductSlug, RoleId } from '../../content/products'
import type { ToolCall } from './types'
import { clock } from '../world/clock'
import { getSession } from '../world/session'

export interface AiTrace {
  id: string
  product: ProductSlug
  role: RoleId
  /** wall-clock ms (Date.now): the id and the order */
  at: number
  /** the world clock (minutes) when the answer finished: what the UI shows (absent in traces saved before Tahap 5) */
  worldAt?: number
  /** the visitor's question, ≤ 120 chars */
  prompt: string
  intentId: string | null
  confidence: number | null
  mode: 'sim' | 'live'
  fellBack: boolean
  steps: ToolCall[]
  timing: { firstTokenMs: number; streamMs: number; tokens: number } | null
  /** kinds of the structured parts of the answer */
  structuredKinds: string[]
  /** answered inside Mode Cerita (the story's world): memory only, visible only while a story plays */
  story?: boolean
}

const KEY = 'gamada:ai-traces'
const RING = 10
let ring: AiTrace[] | null = null
const subs = new Set<() => void>()
const EMPTY: AiTrace[] = []

function load(): AiTrace[] {
  if (ring) return ring
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(KEY) : null
    ring = raw ? (JSON.parse(raw) as AiTrace[]).slice(0, RING) : []
  } catch {
    ring = []
  }
  return ring
}

/** append a trace (newest first, ring of 10; useAiChat calls it after every finished answer) */
export function pushTrace(t: Omit<AiTrace, 'id'>, persist = true): void {
  const list = load()
  const row: AiTrace = { ...t, prompt: t.prompt.slice(0, 120), id: `tr-${t.at.toString(36)}` }
  ring = [row, ...list.filter((x) => x.id !== row.id)].slice(0, RING)
  if (persist) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(ring.filter((x) => !x.story)))
    } catch {
      /* private mode: memory only */
    }
  }
  for (const fn of [...subs]) fn()
}

/** @internal useAiChat: a finished answer → one trace */
export function traceOf(product: ProductSlug, role: RoleId, prompt: string, m: { intentId?: string; confidence?: number; mode?: 'sim' | 'live'; fellBack?: boolean; toolCalls?: ToolCall[]; timing?: AiTrace['timing'] | undefined; structured?: unknown[] }): void {
  // an answer played by Mode Cerita belongs to the story's world: kept in memory for the story, never persisted, and
  // not shown in the visitor's own session afterwards (Inti "Agen berjalan (sesi ini)" counts the visitor's only)
  const story = getSession().scope === 'story'
  pushTrace({
    product, role, at: Date.now(), worldAt: clock.get().minutes, prompt, intentId: m.intentId ?? null, confidence: m.confidence ?? null, mode: m.mode ?? 'sim', fellBack: !!m.fellBack, steps: m.toolCalls ?? [], timing: m.timing ?? null,
    structuredKinds: (m.structured ?? []).map((v) => String((v as { kind?: unknown }).kind ?? 'structured')),
    ...(story ? { story: true } : {}),
  }, !story)
}

/** the traces of the current world scope (the story's while a story plays, else the visitor's); stable per ring + scope */
let seen: { ring: AiTrace[]; story: boolean; out: AiTrace[] } | null = null
function visible(): AiTrace[] {
  const all = load()
  const story = getSession().scope === 'story'
  if (seen && seen.ring === all && seen.story === story) return seen.out
  const out = all.some((x) => !!x.story !== story) ? all.filter((x) => !!x.story === story) : all
  seen = { ring: all, story, out }
  return out
}

/** the newest trace of any product (null when none this session) */
export const lastTrace = (): AiTrace | null => visible()[0] ?? null
export const allTraces = (): AiTrace[] => visible()

/** the ring (newest first) as React state */
export function useAiTraces(): AiTrace[] {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn)
      return () => subs.delete(fn)
    },
    visible,
    () => EMPTY,
  )
}

/** @internal tests: clear the ring */
export function _clearTraces(): void {
  ring = []
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  for (const fn of [...subs]) fn()
}

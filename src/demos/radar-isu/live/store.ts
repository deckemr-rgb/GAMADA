/**
 * radar-isu/live/store.ts — the Live store (lazy). It holds the collector's wire records for ONE region, apart from
 * the world store: live records never enter the world tables, IndexedDB or the tour (contract §4.2). The screens map
 * them to Tahap 11 shapes with map.ts. Immutable snapshots, so React reads it with useSyncExternalStore.
 */
import type { DoneEvent, FactCheckWire, PostWire, RadarMode, RegionId, SourceStatusWire, StoryWire } from './types'
import { newestCollected, wibDay } from './map'

export type LiveStatus = 'connecting' | 'live' | 'needs-token' | 'stopped'

export interface JobState {
  id: string
  keywords: string[]
  status: 'running' | 'done' | 'failed'
  posts: number
  reason?: DoneEvent['reason']
  /** error code of a failed search (no message text from the server is shown raw) */
  error?: string
}

export interface LiveState {
  status: LiveStatus
  mode: RadarMode
  region: RegionId
  /** collector day (WIB) of the TimeMap */
  day: string
  posts: Readonly<Record<string, PostWire>>
  stories: Readonly<Record<string, StoryWire>>
  factChecks: Readonly<Record<string, FactCheckWire>>
  sources: Readonly<Record<string, SourceStatusWire>>
  /** newest collectedAt of the posts (ISO) */
  updatedAt: string | null
  job: JobState | null
  /** presenter sign-in: a token in this session, and the last refusal */
  presenter: { signedIn: boolean; error: 'rejected' | 'rate' | null }
}

const empty = (region: RegionId, signedIn: boolean): LiveState => ({
  status: 'connecting',
  mode: 'live',
  region,
  day: wibDay(new Date().toISOString()),
  posts: {},
  stories: {},
  factChecks: {},
  sources: {},
  updatedAt: null,
  job: null,
  presenter: { signedIn, error: null },
})

let state: LiveState = empty('bojonegoro', false)
const subs = new Set<() => void>()
const emit = () => {
  for (const f of subs) f()
}

export const liveStore = {
  get: (): LiveState => state,
  subscribe(f: () => void): () => void {
    subs.add(f)
    return () => void subs.delete(f)
  },
  reset(region: RegionId, signedIn: boolean): void {
    state = empty(region, signedIn)
    emit()
  },
  patch(p: Partial<LiveState>): void {
    state = { ...state, ...p }
    emit()
  },
  addPosts(list: readonly PostWire[]): void {
    const mine = list.filter((p) => p.region === state.region)
    if (!mine.length) return
    const posts = { ...state.posts }
    for (const p of mine) posts[p.id] = p
    state = { ...state, posts, updatedAt: newestCollected(Object.values(posts)) }
    emit()
  },
  addStories(list: readonly StoryWire[]): void {
    const mine = list.filter((s) => s.region === state.region)
    if (!mine.length) return
    const stories = { ...state.stories }
    for (const s of mine) stories[s.id] = s
    state = { ...state, stories }
    emit()
  },
  addFactChecks(list: readonly FactCheckWire[]): void {
    if (!list.length) return
    const factChecks = { ...state.factChecks }
    for (const f of list) factChecks[f.id] = f
    state = { ...state, factChecks }
    emit()
  },
  setSources(list: readonly SourceStatusWire[]): void {
    if (!list.length) return
    const sources = { ...state.sources }
    for (const s of list) sources[s.adapterId] = s
    state = { ...state, sources }
    emit()
  },
  /** an erased post (UU PDP request) leaves the screen at once, its stories lose it too */
  removeUrl(url: string): void {
    const posts: Record<string, PostWire> = {}
    const gone = new Set<string>()
    for (const p of Object.values(state.posts)) (p.url === url ? gone.add(p.id) : (posts[p.id] = p))
    if (!gone.size) return
    const stories: Record<string, StoryWire> = {}
    for (const s of Object.values(state.stories)) stories[s.id] = s.sources.some((id) => gone.has(id)) ? { ...s, sources: s.sources.filter((id) => !gone.has(id)) } : s
    state = { ...state, posts, stories, updatedAt: newestCollected(Object.values(posts)) }
    emit()
  },
}

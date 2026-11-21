/**
 * collect/retention.ts — minimal storage (spec §7.3, contract §4.3):
 * - posts (and their joins) older than RADAR_RETENTION_DAYS (default and maximum 30) are deleted
 * - transient posts (Brave) are deleted 1 h after collection
 * - stories without posts, fact checks, source runs and jobs past the retention go too; the cost ledger keeps 90 days
 * - erasure (UU PDP request): a post's canonical url is deleted and recorded so it is never collected again
 * Runs at boot and hourly.
 */
import { canonicalUrl, urlHashOf } from './canon.js'
import type { RadarStore } from './store.js'
import type { Hub } from './sse.js'

export const RETENTION_EVERY_MS = 3600 * 1000

export function runRetention(store: RadarStore, now: number, retentionDays: number) {
  return store.purge(now, Math.min(30, Math.max(1, retentionDays)))
}

/** delete a post by url (any variant of it) and remember the canonical url; null when the url is not http(s) */
export function erase(store: RadarStore, url: string, now: number): { erased: number; storyIds: string[] } | null {
  const canonical = canonicalUrl(url)
  if (!canonical) return null
  return store.erase(canonical, urlHashOf(canonical), now)
}

/**
 * after an erasure or a purge: drop every buffered SSE event whose post or story is gone from the store, and every
 * story event that still lists a deleted post (that version may quote its headline; erase and retention publish a
 * rebuilt story without it), so a new stream (public, presenter or job) never replays deleted data
 */
export function forgetDeleted(hub: Hub, store: RadarStore): number {
  const gone = new Map<string, boolean>()
  const postGone = (id: string) => {
    let g = gone.get(id)
    if (g === undefined) gone.set(id, (g = !store.getPost(id)))
    return g
  }
  return hub.forget((e) => {
    if (e.name === 'post') return postGone((e.payload as { post: { id: string } }).post.id)
    if (e.name === 'story') {
      const s = (e.payload as { story: { id: string; sources: string[] } }).story
      if (!store.getStory(s.id)) return true
      return s.sources.some(postGone)
    }
    return false
  })
}

export function startRetention(
  store: RadarStore,
  o: { now: () => number; retentionDays: number; onPurged?: (r: ReturnType<typeof runRetention>) => void; log: (msg: string, extra?: Record<string, unknown>) => void },
): { stop: () => void } {
  const tick = () => {
    try {
      const r = runRetention(store, o.now(), o.retentionDays)
      if (r.posts || r.stories || r.factchecks) o.log('retention', { posts: r.posts, stories: r.stories, factchecks: r.factchecks })
      o.onPurged?.(r)
    } catch (e) {
      o.log('retention_failed', { error: (e as Error).name })
    }
  }
  tick()
  const t = setInterval(tick, RETENTION_EVERY_MS)
  t.unref?.()
  return { stop: () => clearInterval(t) }
}

/**
 * radar-isu/live/index.ts — the Live controller (lazy; loaded when the visitor opens the live data). Contract
 * docs/build/tahap12-contract.md §4.4, §4.5 and §7:
 *  1. GET /api/radar/snapshot?region= (the presenter token as Bearer, when signed in; else the public cache);
 *  2. GET /api/radar/stream?region= (SSE): hello within 10 s, then post / story / factcheck / source_status;
 *  3. presenter only: POST /api/radar/search → stream?jobId=, POST /review (the only path to the label "hoaks"),
 *     POST /erase (UU PDP erasure request).
 * Fallbacks: one source failing shows in the health panel and nothing else changes; no hello in 10 s, a failed
 * request or stream, or every live source 'gangguan' / 'mati' → back to Simulasi with a visible notice.
 * Public visitors never start a search: search() refuses without a presenter token.
 */
import { PRESENTER_KEY, RADAR_BASE, getRadarUi, presenterToken, setRadarUi, type RadarNotice } from './probe'
import { RadarHttpError, getJson, postJson, readStream, type ClientCfg, type StreamHandler } from './client'
import { allSourcesDown, wibDay } from './map'
import { liveStore } from './store'
import type { RadarSnapshot, RegionId, ReviewRequest, SearchAccepted, SearchRequest, StoryDetail, StoryWire } from './types'

export { liveStore } from './store'
export type { LiveState, JobState, LiveStatus } from './store'

/** no `hello` within this time → Simulasi */
export const HELLO_TIMEOUT_MS = 10_000
/** a stream the server closed normally is reopened after this pause */
export const RECONNECT_MS = 20_000

const REGIONS: readonly RegionId[] = ['bojonegoro', 'bandung', 'padang']
export const isRegionId = (v: string): v is RegionId => (REGIONS as readonly string[]).includes(v)

let run: { ctl: AbortController; job: AbortController | null; timer: number } | null = null

const cfg = (withToken = true): ClientCfg => ({ base: RADAR_BASE ?? '', token: withToken ? presenterToken() : null })

function clearToken(): void {
  try {
    window.sessionStorage.removeItem(PRESENTER_KEY)
  } catch {
    /* storage blocked: nothing stored either */
  }
}

/** stop everything and go back to Simulasi (with a notice, unless the visitor chose it) */
export function stopLive(notice: RadarNotice | null = null): void {
  if (run) {
    run.ctl.abort()
    run.job?.abort()
    window.clearTimeout(run.timer)
    run = null
  }
  liveStore.patch({ status: 'stopped' })
  setRadarUi({ active: false, updatedAt: null, notice })
}

const aborted = (e: unknown) => (e as { name?: string })?.name === 'AbortError'

/** the event handler shared by the public stream and a presenter job */
function handler(onHello: () => void, job: boolean): StreamHandler {
  return (name, data) => {
    const d = data as never
    switch (name) {
      case 'hello': {
        const h = d as { timeMap?: { day?: string }; mode?: 'live' | 'mock' | 'off' }
        liveStore.patch({ status: 'live', ...(h.timeMap?.day ? { day: h.timeMap.day } : {}), ...(h.mode && h.mode !== 'off' ? { mode: h.mode } : {}) })
        onHello()
        break
      }
      case 'post': {
        const p = (d as { post: Parameters<typeof liveStore.addPosts>[0][number] }).post
        liveStore.addPosts([p])
        const j = liveStore.get().job
        if (job && j && j.status === 'running') liveStore.patch({ job: { ...j, posts: j.posts + 1 } })
        setRadarUi({ updatedAt: liveStore.get().updatedAt })
        break
      }
      case 'story':
        liveStore.addStories([(d as { story: StoryWire }).story])
        break
      case 'factcheck':
        liveStore.addFactChecks([(d as { factCheck: Parameters<typeof liveStore.addFactChecks>[0][number] }).factCheck])
        break
      case 'source_status': {
        liveStore.setSources([(d as { status: Parameters<typeof liveStore.setSources>[0][number] }).status])
        if (!job && allSourcesDown(Object.values(liveStore.get().sources))) stopLive('sources')
        break
      }
      case 'done': {
        const j = liveStore.get().job
        const reason = (d as { reason: NonNullable<typeof j>['reason'] }).reason
        if (job && j) liveStore.patch({ job: { ...j, status: reason === 'all-failed' ? 'failed' : 'done', reason } })
        break
      }
      case 'error':
        if (job) {
          const j = liveStore.get().job
          if (j) liveStore.patch({ job: { ...j, status: 'failed', error: (d as { code: string }).code } })
        } else stopLive('down')
        break
    }
  }
}

/** open (or reopen) the public stream of the region */
function openStream(region: RegionId, ctl: AbortController): void {
  let hello = false
  const helloTimer = window.setTimeout(() => {
    if (!hello && run?.ctl === ctl) stopLive('down')
  }, HELLO_TIMEOUT_MS)
  readStream(
    cfg(),
    `/api/radar/stream?region=${encodeURIComponent(region)}`,
    handler(() => {
      hello = true
      window.clearTimeout(helloTimer)
    }, false),
    ctl.signal,
  ).then(
    () => {
      window.clearTimeout(helloTimer)
      if (run?.ctl !== ctl) return
      if (!hello) return stopLive('down')
      // the server closed a healthy stream (restart, proxy timeout): reopen after a pause, keep what is on screen
      run.timer = window.setTimeout(() => run?.ctl === ctl && openStream(region, ctl), RECONNECT_MS)
    },
    (e: unknown) => {
      window.clearTimeout(helloTimer)
      if (aborted(e) || run?.ctl !== ctl) return
      stopLive(e instanceof RadarHttpError && (e.status === 401 || e.status === 403) ? 'denied' : 'down')
    },
  )
}

/**
 * Start the live data for a region (idempotent per region). `wantPresenter`: the visitor came with ?presenter=1, so a
 * missing token shows the sign-in instead of falling back.
 */
export async function startLive(region: RegionId, wantPresenter: boolean): Promise<void> {
  if (run) {
    if (liveStore.get().region === region && liveStore.get().status !== 'stopped') return
    run.ctl.abort()
    run.job?.abort()
    window.clearTimeout(run.timer)
  }
  const ctl = new AbortController()
  run = { ctl, job: null, timer: 0 }
  liveStore.reset(region, presenterToken() !== null)
  setRadarUi({ active: true, notice: null, updatedAt: null })
  // the presenter without a token and no public cache: the snapshot would only answer 403, so ask for the token first
  if (wantPresenter && !presenterToken() && getRadarUi().health?.publicCache !== true) return liveStore.patch({ status: 'needs-token' })
  let snap: RadarSnapshot
  try {
    snap = await getJson<RadarSnapshot>(cfg(), `/api/radar/snapshot?region=${encodeURIComponent(region)}`, ctl.signal)
  } catch (e) {
    if (aborted(e) || run?.ctl !== ctl) return
    if (e instanceof RadarHttpError && e.status === 401 && presenterToken()) {
      // a stale or wrong token: forget it, say so, and show the sign-in again
      clearToken()
      liveStore.patch({ status: 'needs-token', presenter: { signedIn: false, error: 'rejected' } })
      return
    }
    if (e instanceof RadarHttpError && (e.status === 401 || e.status === 403)) {
      if (wantPresenter) return liveStore.patch({ status: 'needs-token' })
      return stopLive('denied')
    }
    return stopLive('down')
  }
  if (run?.ctl !== ctl) return
  liveStore.patch({ mode: snap.mode === 'off' ? 'live' : snap.mode, day: wibDay(snap.serverTime) })
  liveStore.setSources(snap.sources)
  liveStore.addPosts(snap.posts)
  liveStore.addStories(snap.stories)
  liveStore.addFactChecks(snap.stories.flatMap((s) => s.factChecks))
  setRadarUi({ updatedAt: liveStore.get().updatedAt })
  if (allSourcesDown(snap.sources)) return stopLive('sources')
  openStream(region, ctl)
}

/** a story's own posts (GET /api/radar/stories/:id): the stream may not have delivered all of them */
export async function loadStory(id: string): Promise<boolean> {
  try {
    const d = await getJson<StoryDetail>(cfg(), `/api/radar/stories/${encodeURIComponent(id)}`)
    liveStore.addPosts(d.posts)
    liveStore.addStories([d.story])
    liveStore.addFactChecks(d.story.factChecks)
    return true
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------ presenter */

/** sign in: keep the token for this browser session only, then reload the live data with it */
export async function signIn(token: string, region: RegionId): Promise<void> {
  try {
    window.sessionStorage.setItem(PRESENTER_KEY, token.trim())
  } catch {
    /* storage blocked: the token cannot be kept, so presenter mode cannot work in this browser */
    liveStore.patch({ presenter: { signedIn: false, error: 'rejected' } })
    return
  }
  if (run) {
    run.ctl.abort()
    run.job?.abort()
    run = null
  }
  await startLive(region, true)
}

/** "Keluar presenter": forget the token; the public view (or Simulasi) remains */
export function signOut(region: RegionId, publicCache: boolean): void {
  clearToken()
  if (!publicCache) return stopLive(null)
  if (run) {
    run.ctl.abort()
    run.job?.abort()
    run = null
  }
  void startLive(region, false)
}

function onPresenterError(e: unknown): string {
  if (e instanceof RadarHttpError) {
    if (e.status === 401) {
      clearToken()
      liveStore.patch({ presenter: { signedIn: false, error: 'rejected' }, status: 'needs-token' })
    } else if (e.status === 429 && e.code !== 'budget_exhausted') liveStore.patch({ presenter: { ...liveStore.get().presenter, error: 'rate' } })
    return e.code
  }
  return 'network'
}

/** presenter search: POST /search, then read the job's stream into the store */
export async function search(keywords: string[], region: RegionId): Promise<void> {
  if (!presenterToken() || !run || !keywords.length) return
  run.job?.abort()
  const job = new AbortController()
  run.job = job
  const body: SearchRequest = { keywords, region }
  liveStore.patch({ job: { id: '', keywords, status: 'running', posts: 0 } })
  let acc: SearchAccepted
  try {
    acc = await postJson<SearchAccepted>(cfg(), '/api/radar/search', body, job.signal)
  } catch (e) {
    if (aborted(e)) return
    const j = liveStore.get().job
    liveStore.patch({ job: j ? { ...j, status: 'failed', error: onPresenterError(e) } : null })
    return
  }
  liveStore.patch({ job: { id: acc.jobId, keywords, status: 'running', posts: 0 } })
  try {
    await readStream(cfg(), `/api/radar/stream?jobId=${encodeURIComponent(acc.jobId)}`, handler(() => undefined, true), job.signal)
    const j = liveStore.get().job
    if (j?.status === 'running') liveStore.patch({ job: { ...j, status: 'done', reason: j.reason ?? 'complete' } })
  } catch (e) {
    if (aborted(e)) return
    const j = liveStore.get().job
    liveStore.patch({ job: j ? { ...j, status: 'failed', error: onPresenterError(e) } : null })
  }
}

/** human review (presenter): the only way a story gets the label "hoaks" */
export async function review(req: ReviewRequest): Promise<string | null> {
  try {
    const r = await postJson<{ story: StoryWire }>(cfg(), '/api/radar/review', req)
    liveStore.addStories([r.story])
    return null
  } catch (e) {
    return onPresenterError(e)
  }
}

/** UU PDP erasure request (presenter): the post leaves the store and is never collected again */
export async function erase(url: string): Promise<string | null> {
  try {
    await postJson<{ erased: number }>(cfg(), '/api/radar/erase', { url })
    liveStore.removeUrl(url)
    setRadarUi({ updatedAt: liveStore.get().updatedAt })
    return null
  } catch (e) {
    return onPresenterError(e)
  }
}

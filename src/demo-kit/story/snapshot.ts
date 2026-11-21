/**
 * story/snapshot.ts (lazy, with the runner) — the snapshot / restore contract of Mode Cerita (contract §1.4).
 *
 * Enter: save the visitor's URL, session (role, scope, AI mode), clock and world (exportWorld); then switch the
 * session to the world scope 'story' (generated fresh, never persisted). The shell reloads the world for that scope
 * and remounts the canvas, so the story starts on a clean world AND a clean UI.
 * Restore: put the URL back, switch the scope back (the shell reloads the visitor's saved world and remounts the
 * canvas), and when that world is not the saved one (no IndexedDB: private window) import the in-memory copy.
 *
 * UI storage (the script's `storageKeys` + the kit's own keys below) is guarded instead of copied back: while a story
 * plays, reads and writes of those keys go to an in-memory shadow (empty at start = clean UI), so the story canvas
 * never sees or overwrites what the visitor saved. During the restore (and a short grace after it, longer than any
 * demo's save debounce) reads come from the real storage again while writes are still dropped: the story canvas
 * flushing its state on unmount, or a late debounced save, cannot land on the visitor's keys. A key ending in `*` is a
 * prefix (`gamada:sw-convs:*`); `local:` = localStorage, otherwise sessionStorage.
 */
import { STORY } from '../../lib/motion'
import { clock, exportWorld, getSession, importWorld, setSession, world, type ClockState, type DemoSession } from '../world'
import { replaceQuery } from '../shell/url'
import { realDelay } from '../tour/exec'
import type { StoryScript } from './types'

export interface StorySnapshot {
  /** pathname + search + hash without ?cerita */
  href: string
  session: Pick<DemoSession, 'role' | 'scope' | 'aiMode' | 'from' | 'regionId' | 'seed'>
  clock: ClockState
  /** exportWorld() of the visitor's world (null when none was ready) */
  world: string | null
  /** meta.seq of that world: equal after the reload ⇒ no import needed */
  sig: string | null
  /** .dk-shell-canvas scrollTop */
  scroll: number
}

/* ------------------------------------------------------------------ storage guard */

/**
 * Kit keys a story would otherwise write for the visitor: mission ticks (localStorage), hotspot dismissals and the AI
 * trace ring (sessionStorage). Products add their own through `storageKeys`.
 */
export const KIT_STORAGE_KEYS = ['local:gamada:demo:missions:*', 'gamada:demo:hotspot:*', 'gamada:ai-traces'] as const

type GuardMode = 'off' | 'story' | 'restore'
interface Pattern {
  local: boolean
  key: string
  prefix: boolean
}
let mode: GuardMode = 'off'
let patterns: Pattern[] = []
const shadow = new Map<string, string>()
let orig: { get: Storage['getItem']; set: Storage['setItem']; remove: Storage['removeItem'] } | null = null

const parse = (k: string): Pattern => {
  const local = k.startsWith('local:')
  const key = local ? k.slice(6) : k
  return key.endsWith('*') ? { local, key: key.slice(0, -1), prefix: true } : { local, key, prefix: false }
}
function isLocal(st: Storage): boolean {
  try {
    return st === window.localStorage
  } catch {
    return false
  }
}
function guarded(st: Storage, key: string): string | null {
  if (mode === 'off') return null
  const local = isLocal(st)
  for (const p of patterns) if (p.local === local && (p.prefix ? key.startsWith(p.key) : key === p.key)) return `${local ? 'l' : 's'}|${key}`
  return null
}

function install(): void {
  if (orig || typeof Storage === 'undefined') return
  const P = Storage.prototype
  const o = { get: P.getItem, set: P.setItem, remove: P.removeItem }
  orig = o
  P.getItem = function (this: Storage, key: string) {
    const g = guarded(this, String(key))
    if (g && mode === 'story') return shadow.get(g) ?? null
    return o.get.call(this, key)
  }
  P.setItem = function (this: Storage, key: string, value: string) {
    const g = guarded(this, String(key))
    if (g) {
      if (mode === 'story') shadow.set(g, String(value))
      return
    }
    o.set.call(this, key, value)
  }
  P.removeItem = function (this: Storage, key: string) {
    const g = guarded(this, String(key))
    if (g) {
      if (mode === 'story') shadow.delete(g)
      return
    }
    o.remove.call(this, key)
  }
}
function uninstall(): void {
  if (!orig) return
  const P = Storage.prototype
  P.getItem = orig.get
  P.setItem = orig.set
  P.removeItem = orig.remove
  orig = null
}

let graceToken = 0
/** start guarding the script's keys (shadow starts empty: the story's UI starts clean) */
export function guardStorage(script: StoryScript): void {
  graceToken++
  patterns = [...KIT_STORAGE_KEYS, ...(script.storageKeys ?? [])].map(parse)
  shadow.clear()
  mode = 'story'
  install()
}
/** restoring: reads are the visitor's again, writes are still dropped */
function guardRestoring(): void {
  if (mode !== 'off') mode = 'restore'
}
/** the grace after a restore, then the real storage again */
async function releaseStorage(): Promise<void> {
  const my = ++graceToken
  await realDelay(STORY.storageGraceMs)
  if (my !== graceToken || mode !== 'restore') return
  mode = 'off'
  shadow.clear()
  uninstall()
}
/** e2e / debugging: which mode the guard is in */
export const storageGuardMode = (): GuardMode => mode

/* ------------------------------------------------------------------ snapshot */

const sigOf = (): string | null => (world.status() === 'ready' ? JSON.stringify(world.get().meta.seq) : null)

function cleanHref(): string {
  const u = new URL(window.location.href)
  u.searchParams.delete('cerita')
  return u.pathname + u.search + u.hash
}

export function takeSnapshot(_script: StoryScript, root: HTMLElement | null): StorySnapshot {
  const s = getSession()
  return {
    href: cleanHref(),
    session: { role: s.role, scope: s.scope, aiMode: s.aiMode, from: s.from, regionId: s.regionId, seed: s.seed },
    clock: { ...clock.get() },
    world: world.status() === 'ready' ? exportWorld() : null,
    sig: sigOf(),
    scroll: root?.querySelector<HTMLElement>('.dk-shell-canvas')?.scrollTop ?? 0,
  }
}

/** resolves once the installed world is ready for `scope` (≤ timeout ms); false on timeout */
export function worldReady(scope: DemoSession['scope'], timeout = 15000): Promise<boolean> {
  const done = () => world.status() === 'ready' && world.scope() === scope
  if (done()) return Promise.resolve(true)
  return new Promise((res) => {
    const off = world.subscribe(() => {
      if (!done()) return
      off()
      clearTimeout(t)
      res(true)
    })
    const t = setTimeout(() => {
      off()
      res(done())
    }, timeout)
  })
}

/** switch to the clean story world (scope 'story') with the script's role and start params */
export async function enterStoryWorld(script: StoryScript): Promise<boolean> {
  guardStorage(script)
  // the start params first: the remounted canvas reads them (?tab, ?focus …); the story never carries a ?focus
  replaceQuery({ focus: null, ...(script.q ?? {}) })
  setSession({ scope: 'story', aiMode: 'sim', from: null, ...(script.role ? { role: script.role } : {}) })
  const ok = await worldReady('story')
  clock.pause()
  return ok
}

/**
 * Back to the visitor. `keepRegion`: the visitor switched the region during the story, so their choice stays and
 * the shell loads that region's own world (the saved copy of the old region is not imported).
 */
export async function restoreSnapshot(snap: StorySnapshot, opts: { keepRegion?: boolean } = {}): Promise<void> {
  guardRestoring()
  try {
    const cur = getSession()
    const sameRegion = !opts.keepRegion && cur.regionId === snap.session.regionId && cur.seed === snap.session.seed
    // the visitor may have left the demo (player unmounted by a route change): never rewrite another page's URL
    const samePage = new URL(snap.href, window.location.origin).pathname === window.location.pathname
    if (samePage && sameRegion) window.history.replaceState(window.history.state, '', snap.href)
    else if (samePage) replaceQuery({ cerita: null })
    setSession({ scope: snap.session.scope, aiMode: snap.session.aiMode, from: snap.session.from, role: snap.session.role })
    await worldReady(snap.session.scope)
    if (sameRegion && snap.world && sigOf() !== snap.sig) importWorld(snap.world)
    if (sameRegion) {
      if (clock.get().minutes !== snap.clock.minutes) clock.setTime(snap.clock.minutes)
      clock.setSpeed(snap.clock.speed)
      if (snap.clock.running) clock.play()
      else clock.pause()
    }
    if (samePage) {
      // the visitor's scroll position, once the canvas is back
      const canvas = document.querySelector<HTMLElement>('.dk-shell .dk-shell-canvas')
      if (canvas && snap.scroll) canvas.scrollTop = snap.scroll
    }
  } finally {
    void releaseStorage()
  }
}

/**
 * story/runner.ts (lazy) — the Mode Cerita runner (contract §1.3). Its OWN engine: it shares only the DOM step
 * executors of tour/exec.ts (findHook / reveal / clickHook / setFieldValue) and the lazy world-steps table, never the
 * tour engine or store (that one is a singleton bound to /tur).
 *
 * One loop: a gsap.ticker listener attached only while playing advances a virtual clock scaled by `rate`; every
 * wait, reading hold and typing speed runs on it, so pause freezes the story exactly. Lifecycle:
 *   start(script, root) → snapshot → clean 'story' world → steps → done → restore → idle
 *   pause / resume · interrupt (visitor touched the demo: pause + chip) · takeOver (stop + restore) · stop (same)
 */
import { gsap } from 'gsap'
import { STORY } from '../../lib/motion'
import { clock, ensureEcosystem, getSession, naturalBacklog, onEvent, parseTime, setSession, settled, subscribeSession, world, type WorldEco } from '../world'
import { clickHook, findHook, isDisabled, realDelay, reveal, setFieldValue, setStageRoot, stageIsPhone } from '../tour/exec'
import type { AwaitKey } from '../tour/types'
import { storyStore } from './state'
import { enterStoryWorld, restoreSnapshot, takeSnapshot, type StorySnapshot } from './snapshot'
import { speakLine, stopVoice, syncVoice, voicePref } from './voice'
import { dubFor, storyDubKey } from '../media/dub'
import { prefetchMedia } from '../media/SimPhoto'
import type { Lang, StoryCtx, StoryScript, StoryStep } from './types'

class Cancelled extends Error {}

/* ------------------------------------------------------------------ virtual clock (gsap.ticker, attached while playing) */

let vt = 0
let waiters: { at: number; res: () => void }[] = []
let attached = false
function tick(_t: number, dt: number) {
  const st = storyStore.get()
  if (st.phase !== 'playing') return
  vt += Math.min(dt, 250) * st.rate
  if (!waiters.length) return
  const due = waiters.filter((w) => w.at <= vt)
  if (!due.length) return
  waiters = waiters.filter((w) => w.at > vt)
  for (const w of due) w.res()
}
function sync() {
  const want = storyStore.get().phase === 'playing' && (typeof document === 'undefined' || document.visibilityState !== 'hidden')
  syncVoice(want, storyStore.get().rate)
  if (want && !attached) {
    gsap.ticker.add(tick)
    attached = true
  } else if (!want && attached) {
    gsap.ticker.remove(tick)
    attached = false
  }
}
const delay = (ms: number): Promise<void> => new Promise((res) => waiters.push({ at: vt + ms, res }))
/** story ticker listeners (0 while idle / paused) */
export const storyTickerListeners = (): number => (attached ? 1 : 0)

/* ------------------------------------------------------------------ run */

let token = 0
let snap: StorySnapshot | null = null
let rootEl: HTMLElement | null = null
let script: StoryScript | null = null
let regionMoved = false
const log: string[] = []
let lang: Lang = 'id'
export const setStoryLang = (l: Lang): void => {
  lang = l
}

type WS = typeof import('../tour/world-steps')
let wsP: Promise<WS> | null = null
const worldSteps = (): Promise<WS> => (wsP ??= import('../tour/world-steps'))

function ctxFor(my: number): StoryCtx {
  const alive = () => my === token
  const fallback = (what: string) => {
    // a run that was taken over / stopped: its pending find() resolves empty, which is not a missing hook
    if (!alive()) return
    log.push(`fallback:${what}`)
    storyStore.set((s) => ({ fallbacks: s.fallbacks + 1 }))
  }
  const ctx: StoryCtx = {
    slug: script!.product,
    lang: () => lang,
    alive,
    delay,
    root: () => rootEl,
    find: (sel, timeout = 3000) => findHook(sel, timeout, alive),
    fallback,
    phone: () => stageIsPhone(),
    world: { get: () => world.get(), settled },
    async focus(sel, ms = STORY.focusMs, timeout = 3000) {
      const el = await findHook(sel, timeout, alive)
      if (!alive()) throw new Cancelled()
      if (!el) {
        fallback(sel)
        return false
      }
      reveal(el)
      spot(el, sel)
      await delay(ms)
      if (!alive()) throw new Cancelled()
      return true
    },
    async click(sel, timeout = 3000) {
      const el = await findHook(sel, timeout, alive)
      if (!alive()) throw new Cancelled()
      if (!el) {
        fallback(sel)
        return false
      }
      reveal(el)
      spot(el, sel)
      await delay(STORY.clickLeadMs)
      if (!alive()) throw new Cancelled()
      const t0 = performance.now()
      while (isDisabled(el) && performance.now() - t0 < 4000 && alive()) await realDelay(120)
      if (!clickHook(el)) {
        fallback(`${sel} (disabled)`)
        return false
      }
      await delay(300)
      if (!alive()) throw new Cancelled()
      return true
    },
  }
  return ctx
}

/** forward-only clock jump, then wait until the natural replay settled (same rule as the tour's caughtUp, without
 *  loading world-steps: that table pulls all three ecosystems and is only needed by 'world' / 'await until' steps) */
async function jumpTo(t: string): Promise<void> {
  const m = parseTime(t)
  if (clock.get().minutes < m) clock.setTime(m)
  for (let i = 0; i < 400; i++) {
    await settled()
    if (naturalBacklog() === 0) return
    await realDelay(8)
  }
}

/*
 * World events seen while a story plays, so `await {event}` also catches an event its trigger step already caused
 * (a click that emits synchronously, before the await step starts listening). Each await consumes one event.
 */
let evN = 0
const evSeen: { type: string; n: number }[] = []
const evUsed = new Map<string, number>()
const stepStartN: number[] = []
let offEvents: (() => void) | null = null
function watchEvents(): void {
  offEvents?.()
  evN = 0
  evSeen.length = 0
  evUsed.clear()
  stepStartN.length = 0
  offEvents = onEvent('*', (e) => {
    evSeen.push({ type: e.type, n: ++evN })
    if (evSeen.length > 200) evSeen.splice(0, evSeen.length - 200)
  })
}
/** an unconsumed event of `type` since the trigger step (the step before `i`) began */
function takeEvent(type: string, i: number): boolean {
  const since = Math.max(evUsed.get(type) ?? 0, stepStartN[Math.max(0, i - 1)] ?? 0)
  const hit = evSeen.find((x) => x.type === type && x.n > since)
  if (!hit) return false
  evUsed.set(type, hit.n)
  return true
}

const readMs = (text: string): number => Math.max(STORY.minHoldMs, text.length * STORY.msPerChar)

/** 'sw-genangan-{region}' → 'sw-genangan-bojonegoro' (the session's region) */
const assetOf = (id: string): string => id.split('{region}').join(getSession().regionId)

/* the spotlight: a class on the hook the story points at (outline in story.css, no layout change) */
const SPOT = 'dk-story-spot'
let spotEl: HTMLElement | null = null
function spot(el: HTMLElement | null, sel: string | null): void {
  if (spotEl && spotEl !== el) spotEl.classList.remove(SPOT)
  spotEl = el
  el?.classList.add(SPOT)
  storyStore.set({ spot: sel })
}

async function awaitWorld(key: AwaitKey, ctx: StoryCtx, timeout: number): Promise<boolean> {
  const ws = await worldSteps()
  const t0 = performance.now()
  while (ctx.alive() && !ws.awaitOf(key)) {
    if (performance.now() - t0 > timeout) return false
    await realDelay(150)
  }
  return true
}

async function runStep(step: StoryStep, i: number, ctx: StoryCtx): Promise<void> {
  const check = () => {
    if (!ctx.alive()) throw new Cancelled()
  }
  switch (step.k) {
    case 'wait':
      await delay(step.ms)
      break
    case 'beat':
      storyStore.set({ beat: step.title })
      break
    case 'role':
      setSession({ role: step.role })
      await realDelay(300)
      break
    case 'setClock':
      await jumpTo(step.t)
      break
    case 'world':
      await (await worldSteps()).runKey(step.key)
      break
    case 'say': {
      // a non-blocking line lets the steps after it run, never the next line: that one waits until the previous
      // line was read (or spoken) to its end, so a line is never replaced or cut off mid-sentence
      if (pendingSay) await pendingSay
      pendingSay = null
      check()
      const id = String(i)
      storyStore.set((s) => ({ lines: [...s.lines, { id, speaker: step.speaker, text: step.text, ...(step.audio ? { audio: step.audio } : {}) }], current: id }))
      const hold = step.hold ?? readMs(step.text[lang])
      const session = getSession()
      const key = step.audio ? storyDubKey(ctx.slug, session.regionId, step.audio) : ''
      const track = lang === 'id' && session.seed === 2026 && storyStore.get().voice ? dubFor(key) : undefined
      const voiced = track
        ? speakLine(key, storyStore.get().rate, delay(track.durationMs + 1800))
        : Promise.resolve('error' as const)
      const done = voiced.then((r) => (r === 'end' ? undefined : delay(hold)))
      if (step.block !== false) await done
      else pendingSay = done
      break
    }
    case 'photo':
      storyStore.set({ photo: { asset: assetOf(step.asset), ...(step.fallback ? { fallback: step.fallback } : {}), ...(step.caption ? { caption: step.caption } : {}) } })
      await delay(step.hold ?? STORY.minHoldMs)
      break
    case 'await': {
      const timeout = step.timeout ?? STORY.awaitTimeoutMs
      let ok = true
      if ('until' in step) ok = await awaitWorld(step.until, ctx, timeout)
      else if ('sel' in step) {
        if (step.gone) {
          const t0 = performance.now()
          while (ctx.alive() && (await findHook(step.sel, 0, ctx.alive))) {
            if (performance.now() - t0 > timeout) {
              ok = false
              break
            }
            await realDelay(150)
          }
        } else ok = !!(await ctx.find(step.sel, timeout))
      } else {
        const type = step.event
        ok = takeEvent(type, i) || await new Promise<boolean>((res) => {
          const off = onEvent(type, () => {
            off()
            clearTimeout(t)
            res(true)
          })
          const t = setTimeout(() => {
            off()
            res(false)
          }, timeout)
        })
      }
      if ('event' in step && ok) {
        // consume the event that resolved this wait (both listeners ran before this continuation)
        for (let j = evSeen.length - 1; j >= 0; j--)
          if (evSeen[j]!.type === step.event) {
            evUsed.set(step.event, Math.max(evUsed.get(step.event) ?? 0, evSeen[j]!.n))
            break
          }
      }
      if (!ok) ctx.fallback(`await ${JSON.stringify(step)}`)
      break
    }
    case 'run':
      log.push(`run:${step.label}`)
      await step.fn(ctx)
      break
    case 'focus':
    case 'click': {
      const el = await ctx.find(step.sel)
      check()
      if (!el) {
        ctx.fallback(step.sel)
        if (step.k === 'click' && step.fb) await (await worldSteps()).runKey(step.fb)
        break
      }
      reveal(el)
      spot(el, step.sel)
      await delay(step.k === 'focus' ? STORY.focusMs : STORY.clickLeadMs)
      check()
      if (step.k === 'click') {
        const t0 = performance.now()
        while (isDisabled(el) && performance.now() - t0 < 4000 && ctx.alive()) await realDelay(120)
        if (!clickHook(el)) {
          ctx.fallback(`${step.sel} (disabled)`)
          if (step.fb) await (await worldSteps()).runKey(step.fb)
        }
        await delay(300)
      }
      break
    }
    case 'type':
    case 'ai': {
      const el = await ctx.find(step.sel)
      check()
      if (!el) {
        ctx.fallback(step.sel)
        break
      }
      reveal(el)
      spot(el, step.sel)
      const text = step.text[lang]
      const cps = step.k === 'type' ? (step.cps ?? STORY.typeCps) : STORY.typeCps
      for (let n = 1; n <= text.length; n++) {
        setFieldValue(el, text.slice(0, n))
        await delay(1000 / cps)
        check()
      }
      if (step.k === 'ai') {
        const send = await ctx.find(step.send, 1500)
        check()
        if (!send || !clickHook(send)) ctx.fallback(step.send)
        await delay(2600)
      }
      break
    }
  }
  check()
}

/** the product's own ecosystem (its chains: ?cerita=1 starts without the first-interaction preload) + the script's */
async function prepareEcosystems(s: StoryScript, root: HTMLElement | null): Promise<void> {
  const eco = root?.getAttribute('data-eco')
  const own: WorldEco | null = eco === 'usaha-pintar' ? 'usaha-pintar' : eco === 'pasar-daerah' || eco === 'inti' ? 'pasar-daerah' : null
  const want = new Set<WorldEco>([...(own ? [own] : []), ...(s.ecosystems ?? [])])
  if (!want.size) return
  try {
    await Promise.all([...want].map(ensureEcosystem))
    await settled()
  } catch {
    /* offline: the store gate loads them on the first event that needs them, as without a story */
  }
}
let lastSnapSig: string | null = null
/** the reading / speaking time of the last non-blocking line, still running */
let pendingSay: Promise<unknown> | null = null

/** the visitor switched the region (picker) while the story ran: stop, keep their region (contract §1.5) */
let offSession: (() => void) | null = null
function watchSession() {
  offSession?.()
  const region = getSession().regionId
  offSession = subscribeSession(() => {
    if (getSession().regionId !== region && storyStore.get().phase !== 'restoring' && storyStore.get().phase !== 'idle') {
      regionMoved = true
      void finish('takeover')
    }
  })
}

async function finish(how: 'done' | 'takeover' | 'error'): Promise<void> {
  const my = ++token
  waiters = []
  stopVoice()
  offSession?.()
  offSession = null
  offEvents?.()
  offEvents = null
  const s = snap
  snap = null
  spot(null, null)
  storyStore.set({ phase: 'restoring', interrupted: false })
  sync()
  setStageRoot(null)
  if (s) await restoreSnapshot(s, { keepRegion: regionMoved }).catch(() => undefined)
  regionMoved = false
  if (my !== token) return
  log.push(`end:${how}`)
  if (how === 'done') storyStore.set({ phase: 'done', current: null })
  else if (how === 'error') storyStore.set({ phase: 'error', current: null })
  else storyStore.reset()
}

export const runner = {
  /** play `s` inside the demo shell `root` (the shell's .dk-shell element) */
  async start(s: StoryScript, root: HTMLElement | null): Promise<void> {
    const ph = storyStore.get().phase
    if (ph !== 'idle' && ph !== 'done' && ph !== 'error') return
    const my = ++token
    script = s
    rootEl = root
    log.length = 0
    pendingSay = null
    log.push(`start:${s.id}`)
    storyStore.set({ phase: 'preparing', slug: s.product, scriptId: s.id, step: 0, total: s.steps.length, beat: null, lines: [], current: null, photo: null, spot: null, interrupted: false, fallbacks: 0, voice: voicePref() })
    // the world modules the story's events need, attached to the visitor's world before the snapshot (contract §1.4)
    await prepareEcosystems(s, root)
    // minutes the visitor's clock already crossed but the world has not replayed yet (a slow page, the natural-events
    // chunk still loading): let them land first, so the snapshot holds them and the restore never replays them later
    for (let i = 0; i < 400 && my === token; i++) {
      await settled()
      if (naturalBacklog() === 0) break
      await realDelay(8)
    }
    if (my !== token) return
    snap = takeSnapshot(s, root)
    lastSnapSig = snap.sig
    if (s.photos?.length) {
      const css = window.innerWidth <= 640 ? window.innerWidth * STORY.photoPhoneVw : STORY.photoCssPx
      void prefetchMedia(s.photos.map(assetOf), css * (window.devicePixelRatio || 1))
    }
    watchSession()
    const ok = await enterStoryWorld(s)
    if (my !== token) return
    if (!ok) return void finish('error')
    if (s.clock) await jumpTo(s.clock)
    if (my !== token) return
    setStageRoot(root)
    storyStore.set({ phase: 'playing' })
    sync()
    const ctx = ctxFor(my)
    try {
      watchEvents()
      for (let i = 0; i < s.steps.length; i++) {
        stepStartN[i] = evN
        storyStore.set({ step: i })
        await runStep(s.steps[i]!, i, ctx)
        if (i < s.steps.length - 1) await delay(STORY.stepGapMs)
      }
      // the last line is read to its end too
      if (pendingSay) await pendingSay
      if (my !== token) return
    } catch (e) {
      if (e instanceof Cancelled) return
      log.push(`error:${String(e)}`)
      return void finish('error')
    }
    if (my === token) await finish('done')
  },
  pause(): void {
    if (storyStore.get().phase !== 'playing') return
    storyStore.set({ phase: 'paused' })
    sync()
  },
  resume(): void {
    if (storyStore.get().phase !== 'paused') return
    storyStore.set({ phase: 'playing', interrupted: false })
    sync()
  },
  /** the visitor touched the demo while it played */
  interrupt(): void {
    if (storyStore.get().phase !== 'playing') return
    runner.pause()
    storyStore.set({ interrupted: true })
  },
  /** "Ambil alih": stop the script and give the visitor their own sandbox back (restored) */
  takeOver(): Promise<void> {
    return finish('takeover')
  },
  /** close the player (×, Esc, leaving the page): same as Ambil alih */
  stop(): Promise<void> {
    const ph = storyStore.get().phase
    if (ph === 'idle') return Promise.resolve()
    if (ph === 'done' || ph === 'error') {
      storyStore.reset()
      return Promise.resolve()
    }
    return finish('takeover')
  },
  /** the player offers STORY.rates; e2e may pass any positive rate */
  setRate(rate: number): void {
    if (rate > 0) {
      storyStore.set({ rate })
      sync()
    }
  },
  setVoice(on: boolean): void {
    storyStore.set({ voice: on })
    if (!on) stopVoice()
  },
  log,
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', sync)
}

/** ?e2e=1: the spec reads the runner */
export function exposeStoryForTests(): void {
  if (typeof window === 'undefined' || new URLSearchParams(window.location.search).get('e2e') !== '1') return
  ;(window as unknown as { __gamadaStory?: unknown }).__gamadaStory = {
    get state() {
      return storyStore.get()
    },
    log,
    /** meta.seq of the visitor's world in the last snapshot (after the story's ecosystems were attached) */
    get snapSig() {
      return lastSnapSig
    },
    listeners: storyTickerListeners,
    runner,
  }
}

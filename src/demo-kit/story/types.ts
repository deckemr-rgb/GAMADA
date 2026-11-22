/**
 * story/types.ts — Mode Cerita DSL (Tahap 13, contract docs/build/tahap13-contract.md §1). TYPES ONLY: safe to import
 * from the eager button and from every lazy story.ts.
 *
 * A product's story is `src/demos/<slug>/story.ts` with `export default defineStory({...})` (story/define.ts). The
 * registry finds it by file name (import.meta.glob, one lazy chunk per story); no shared file is edited to add one.
 *
 * Steps reuse the tour vocabulary (tour/types.ts `Step`: setClock, world, focus, click, type, ai, wait) with the
 * tour's meaning, minus the tour-only ones (navigate / story / caption: a story stays inside its product, and its text
 * is a 'say' line, not a narration index). Story-only steps: say, photo, beat, role, await (DOM / world / event), run.
 */
import type { ReactNode } from 'react'
import type { ProductSlug, RoleId } from '../../content/products'
import type { AwaitKey, Bi, Lang, Step } from '../tour/types'
import type { EventType, WorldState } from '../world/types'

export type { Bi, Lang }

/** the tour steps a story may use, unchanged (selectors are searched inside the demo shell + its dialogs) */
export type TourStep = Extract<Step, { k: 'setClock' | 'world' | 'focus' | 'click' | 'type' | 'ai' | 'wait' }>

/** a speaker of the transcript (the narrator is the guide's voice; the others are people in the scene) */
export interface StorySpeaker {
  name: Bi
  kind: 'narrator' | 'citizen' | 'officer' | 'leader' | 'ai' | 'system'
}

/** a transcript line. With the voice on it is spoken (speechSynthesis today, the recorded `audio` from Tahap 15). */
export interface SayStep {
  k: 'say'
  /** key of StoryScript.speakers */
  speaker: string
  text: Bi
  /**
   * audio slot id: Tahap 15 plays `public/audio/demo/<slug>/<lang>/<audio>.(opus|m4a)` (story/voice.ts `audioUrl`).
   * Until then the slot is silent and the line holds for its reading time (STORY.msPerChar, STORY.minHoldMs).
   */
  audio?: string
  /** hold this long (ms at 1×) instead of the reading time */
  hold?: number
  /** false: the next step starts while this line is still shown/spoken (default true: wait for it) */
  block?: boolean
}

/** show an evidence photo in the player's media card (SimPhoto: lazy manifest, SVG fallback, SIMULASI watermark) */
export interface PhotoStep {
  k: 'photo'
  /**
   * media manifest id (src/demo-kit/media/manifest.ts), e.g. 'sw-genangan-bojonegoro'. `{region}` is replaced by the
   * session's region id ('sw-genangan-{region}'); an id the manifest lacks resolves to its region-neutral id, then
   * to the SVG fallback.
   */
  asset: string
  /** the SVG scene shown while loading, offline or on error (a sapa-warga PhotoScene, or 'none') */
  fallback?: string
  caption?: Bi
  /** ms at 1× the card stays before the next step (default STORY.minHoldMs); the card stays until the next photo / end */
  hold?: number
}

/** a chapter title inside the story (the player shows it above the transcript and on the progress bar) */
export interface BeatStep {
  k: 'beat'
  title: Bi
}

/** switch the demo role through the session (the shell re-renders the role's view) */
export interface RoleStep {
  k: 'role'
  role: RoleId
}

/**
 * wait for a condition (real time, at most `timeout` ms, default STORY.awaitTimeoutMs; a timeout logs a fallback and
 * the story goes on): exactly one of `until` (tour AwaitKey), `sel` (a hook appears, or disappears with `gone`) or
 * `event` (the next processed world event of that type).
 */
export type AwaitStoryStep =
  | { k: 'await'; until: AwaitKey; timeout?: number }
  | { k: 'await'; sel: string; gone?: boolean; timeout?: number }
  | { k: 'await'; event: EventType; timeout?: number }

/** escape hatch: product code (emit a payload, open a sheet the DOM cannot reach). Must be idempotent and quick. */
export interface RunStep {
  k: 'run'
  /** shown in the e2e log */
  label: string
  fn: (ctx: StoryCtx) => void | Promise<void>
}

export type StoryStep = TourStep | SayStep | PhotoStep | BeatStep | RoleStep | AwaitStoryStep | RunStep

export interface StoryScript {
  /** stable id, e.g. 'sapa-warga-banjir' (e2e, analytics-free log, audio folder) */
  id: string
  product: ProductSlug
  title: Bi
  /** one sentence for the button tooltip / the player header */
  summary: Bi
  /** seconds at 1× with the voice off, rounded up to 5 s (the progress bar; e2e asserts the run ends within 2× this) */
  duration: number
  /** the role the story starts in (default: the product's default role) */
  role?: RoleId
  /** query params the story starts with (?tab=…), written before the clean world mounts */
  q?: Record<string, string>
  /** world clock at the start ('HH:MM', forward only from the fresh world's clockStart) */
  clock?: string
  speakers: Record<string, StorySpeaker>
  /**
   * world ecosystems the story's chain reaches beyond its product's own (a flood alert, a role on the other side):
   * the runner loads them, and the product's own, BEFORE it takes the snapshot, so attaching them (their seeded
   * tables, `meta.seq` counters) is part of the visitor's world before and after alike and every event finds its
   * handlers from the first step (also with ?cerita=1, which has no first interaction to preload on)
   */
  ecosystems?: Array<'usaha-pintar' | 'pasar-daerah'>
  /** photos to prefetch on start (sum ≤ 400 KB at the widths the player uses) */
  photos?: string[]
  /**
   * sessionStorage / localStorage keys the demo writes for its own UI (e.g. Sapa Warga's phone threads): the runner
   * saves them before the story and puts them back afterwards. Prefix 'local:' for localStorage.
   */
  storageKeys?: string[]
  /**
   * languages that have recorded audio for the `say.audio` slots (Tahap 15). Only these are ever fetched; any other
   * language uses the temporary browser voice (when the visitor turned the voice on) or stays silent.
   */
  audioLangs?: Lang[]
  /**
   * the SVG art shown in the photo card while the photo loads, offline, on error, or for an id the manifest lacks
   * (`photo.fallback` is the scene name, `label` the accessible caption). Absent: a plain tile.
   */
  fallbackArt?: (scene: string, label: string) => ReactNode
  steps: StoryStep[]
}

/** the lazy module at src/demos/<slug>/story.ts */
export interface StoryModule {
  default: StoryScript
}

/** what a RunStep (and the runner's step executors) get */
export interface StoryCtx {
  slug: ProductSlug
  lang: () => Lang
  /** false once the story was stopped / taken over: return early */
  alive: () => boolean
  /** virtual ms (× rate, frozen while paused) */
  delay: (ms: number) => Promise<void>
  /** the demo shell root (.dk-shell) the story plays in */
  root: () => HTMLElement | null
  /** tour/exec.ts findHook scoped to the shell (+ its dialogs) */
  find: (sel: string, timeout?: number) => Promise<HTMLElement | null>
  /** record a missing hook / timeout (e2e asserts 0 for the happy path) */
  fallback: (what: string) => void
  /**
   * a 'click' step with a selector built at run time (e.g. the row of the ticket the story just created): find,
   * reveal, spotlight, wait STORY.clickLeadMs, click. Missing or disabled → fallback logged, resolves false.
   */
  click: (sel: string, timeout?: number) => Promise<boolean>
  /** a 'focus' step with a run-time selector (spotlight for `ms` virtual ms, default STORY.focusMs); missing → fallback */
  focus: (sel: string, ms?: number, timeout?: number) => Promise<boolean>
  /** the demo shell measured itself phone-sized (< 640 px): split stages are tabs there */
  phone: () => boolean
  /**
   * the running (story) world. A story.ts reads the world through this, never by importing the world barrel or its
   * product's modules: any import from story.ts lands in the eager registry's preload list and splits the shared
   * chunks of every demo (contract §1.2).
   */
  world: { get: () => WorldState; settled: () => Promise<void> }
}

/* ------------------------------------------------------------------ runtime state (story/state.ts) */

export type StoryPhase = 'idle' | 'preparing' | 'playing' | 'paused' | 'restoring' | 'done' | 'error'

export interface TranscriptLine {
  /** `${stepIndex}` */
  id: string
  speaker: string
  text: Bi
  audio?: string
}

export interface StoryState {
  phase: StoryPhase
  slug: ProductSlug | null
  scriptId: string | null
  /** current step index and total */
  step: number
  total: number
  beat: Bi | null
  lines: TranscriptLine[]
  /** the line being shown / spoken */
  current: string | null
  photo: { asset: string; fallback?: string; caption?: Bi } | null
  /** spotlighted selector (inside the shell) */
  spot: string | null
  rate: number
  /** speechSynthesis voice on (default off; story/voice.ts) */
  voice: boolean
  /** the visitor touched the demo while it played: paused, "Lanjutkan cerita" / "Ambil alih" */
  interrupted: boolean
  /** missing hooks / timeouts in this run */
  fallbacks: number
}

/* ------------------------------------------------------------------ component props (lazy Player, story/Player.tsx) */

export interface StoryPlayerProps {
  script: StoryScript
  /** the player closed itself (done, Ambil alih, ×): the button returns to idle */
  onClose: () => void
}

export interface StoryTranscriptProps {
  lines: TranscriptLine[]
  speakers: StoryScript['speakers']
  current: string | null
  lang: Lang
}

/** the waveform strip under the transcript: animated while a line is spoken, flat (silent slot) otherwise */
export interface StoryWaveProps {
  active: boolean
  /** a level source while speechSynthesis / audio plays (0..1); absent → a seeded idle shape */
  level?: () => number
  label: string
}

/** the eager button in the demo top bar (TopBar end group) */
export interface StoryButtonProps {
  product: ProductSlug
  /** compact = icon only (phone top bar) */
  compact?: boolean
}

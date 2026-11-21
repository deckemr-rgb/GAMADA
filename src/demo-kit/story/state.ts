/**
 * story/state.ts — the Mode Cerita UI state (useSyncExternalStore). EAGER and tiny: the button reads `phase`; the
 * lazy runner writes everything else.
 */
import { useSyncExternalStore } from 'react'
import type { StoryState } from './types'

export const IDLE: StoryState = {
  phase: 'idle', slug: null, scriptId: null, step: 0, total: 0, beat: null, lines: [], current: null, photo: null, spot: null, rate: 1, voice: false,
  interrupted: false, fallbacks: 0,
}

let state: StoryState = IDLE
const subs = new Set<() => void>()

export const storyStore = {
  get: (): StoryState => state,
  set(patch: Partial<StoryState> | ((s: StoryState) => Partial<StoryState>)): void {
    const p = typeof patch === 'function' ? patch(state) : patch
    let changed = false
    for (const k of Object.keys(p) as (keyof StoryState)[]) if (p[k] !== state[k]) changed = true
    if (!changed) return
    state = { ...state, ...p }
    for (const fn of [...subs]) fn()
  },
  reset(): void {
    storyStore.set({ ...IDLE, voice: state.voice, rate: state.rate })
  },
  subscribe(fn: () => void): () => void {
    subs.add(fn)
    return () => subs.delete(fn)
  },
}

export function useStory(): StoryState {
  return useSyncExternalStore(storyStore.subscribe, storyStore.get, storyStore.get)
}

/** true while a story owns the demo (demos may skip writing their own UI storage then; contract §1.4) */
export const storyActive = (): boolean => state.phase !== 'idle'

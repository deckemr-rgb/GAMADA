/**
 * naskah-pintar/scope.ts — the product's module memory (letter trails, submitted dispositions, the working day's
 * "already fired" marks) is kept per world scope. A story (Mode Cerita) plays on its own fresh world with the same seed,
 * so the same letter and task ids: without a scope in the key, what the story did would show up in the visitor's
 * sandbox afterwards (a letter "waiting for the Regional Secretary" that nothing approves), and a replayed story would
 * start half done. sk() prefixes a key with the running scope; every tracked store drops its story entries the moment
 * a new story world is installed. Tiny, React-free.
 */
import { world } from '../../demo-kit/world'

const STORY = 'story|'
const stores: (Map<string, unknown> | Set<string>)[] = []
let last = world.scope()
world.subscribe(() => {
  const sc = world.scope()
  if (sc === last) return
  last = sc
  if (sc !== 'story') return
  for (const m of stores) for (const k of [...m.keys()]) if (k.startsWith(STORY)) m.delete(k)
})

/** the key in the running world's scope */
export const sk = (k: string): string => `${world.scope()}|${k}`
/** true for a key of the running world's scope */
export const inScope = (k: string): boolean => k.startsWith(`${world.scope()}|`)

/** register a module store whose keys are built with sk() */
export function track<T extends Map<string, unknown> | Set<string>>(m: T): T {
  stores.push(m)
  return m
}

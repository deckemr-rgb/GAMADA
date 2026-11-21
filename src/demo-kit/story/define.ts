/**
 * story/define.ts — `defineStory` for src/demos/<slug>/story.ts. Identity at runtime; in dev it warns when a 'say'
 * step names a speaker the script does not declare. Imported only by the lazy story chunks.
 */
import type { StoryScript } from './types'

export function defineStory(script: StoryScript): StoryScript {
  if (import.meta.env.DEV) {
    for (const s of script.steps) if (s.k === 'say' && !script.speakers[s.speaker]) console.warn(`[story] ${script.id}: unknown speaker "${s.speaker}"`)
  }
  return script
}

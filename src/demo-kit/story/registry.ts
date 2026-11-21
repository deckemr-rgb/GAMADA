/**
 * story/registry.ts — which products have a Mode Cerita, and their lazy loaders (EAGER, tiny: a map of import()
 * thunks). Adding `src/demos/<slug>/story.ts` registers it; no shared file is edited (contract §1.2).
 * Keep this file and StoryButton.tsx free of anything else: they are part of every demo's first load.
 */
import type { ProductSlug } from '../../content/products'
import type { StoryModule } from './types'

const FILES = import.meta.glob<StoryModule>('../../demos/*/story.ts')

/** the product's lazy story loader, or undefined when it has no story (the button then renders nothing) */
export const storyLoader = (slug: ProductSlug): (() => Promise<StoryModule>) | undefined => FILES[`../../demos/${slug}/story.ts`]

/** the lazy player chunk (runner, snapshot, voice, strings, CSS) through story/launch.ts — one import() site for the
 *  button and its preload */
export const loadPlayer = () => import('./launch').then((m) => m.player())

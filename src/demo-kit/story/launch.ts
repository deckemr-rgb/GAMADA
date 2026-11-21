/**
 * story/launch.ts (lazy, tiny) — one hop between the eager button and the player. Vite writes the static dependency
 * list of a dynamically imported chunk next to its import() site; the player's list (world, media, tour helpers…)
 * would otherwise sit in every demo's first load. Importing it from here keeps that list in this lazy chunk.
 */
export const player = () => import('./Player')

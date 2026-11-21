/**
 * world/photos.ts — the ONE rule for which evidence photo a complaint carries (Tahap 13, contract
 * docs/build/tahap13-contract.md §3). Pure (no DOM, no rng draws): the generator, the natural events, the persona
 * payloads and Sapa Warga's phone all call `photoRefFor`, so a generated world, a restored one and a live report agree.
 *
 * A ref names a media manifest id (`src/demo-kit/media/manifest.ts`, lazy) plus the SVG scene every screen can draw
 * offline. The world never stores an image URL.
 */
import type { ComplaintCategory, Complaint, LngLat, Minutes, PhotoRef, PhotoScene } from './types'

/** the scene a category's citizen photo shows (categories without one carry `photo: true`, drawn generically) */
export const CATEGORY_SCENE: Partial<Record<ComplaintCategory, PhotoScene>> = {
  banjir: 'genangan',
  'jalan-rusak': 'lubang',
  pju: 'lampu',
}

/** flood reports alternate between the road and the house scene (by a stable index, never by an rng draw) */
const FLOOD_SCENES: readonly PhotoScene[] = ['genangan', 'air-rumah']

/** manifest id of a scene in a region: `sw-<scene>-<regionId>`; the media resolver falls back to `sw-<scene>` */
export const photoId = (scene: PhotoScene, regionId: string): string => `sw-${scene}-${regionId}`

/**
 * The photo ref of a complaint in `category` (null when the category has no photo scene). `n` is any stable index
 * (draft number, minute, neighbour count) that picks between the flood scenes.
 */
export function photoRefFor(category: ComplaintCategory, regionId: string, n = 0, at?: { takenAt?: Minutes; coord?: LngLat }): PhotoRef | null {
  const base = CATEGORY_SCENE[category]
  if (!base) return null
  const scene = category === 'banjir' ? FLOOD_SCENES[Math.abs(n) % FLOOD_SCENES.length]! : base
  return { id: photoId(scene, regionId), scene, ...(at?.takenAt != null ? { takenAt: at.takenAt } : {}), ...(at?.coord ? { coord: at.coord } : {}) }
}

/** the "after" photo of a scene ('sesudah' for roads and lights, 'surut' for floods) */
export const afterSceneOf = (scene: PhotoScene): PhotoScene => (scene === 'genangan' || scene === 'air-rumah' ? 'surut' : 'sesudah')

/**
 * The photo ref of a stored complaint, whatever its age: `photo` is `boolean | PhotoRef` (worlds before version 9 and
 * reports without a scene carry `true`). `true` gives a ref with the category's scene when it has one, else null
 * (the UI then shows its generic "foto terlampir" chip).
 */
export function photoRefOf(c: Pick<Complaint, 'photo' | 'category' | 'at' | 'coord'>, regionId: string): PhotoRef | null {
  if (!c.photo) return null
  if (typeof c.photo === 'object') return c.photo
  return photoRefFor(c.category, regionId, 0)
}

/** true when the complaint has any photo attached (boolean or ref) */
export const hasPhoto = (c: Pick<Complaint, 'photo'>): boolean => !!c.photo

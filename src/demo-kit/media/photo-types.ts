/**
 * media/photo-types.ts — the realistic-photo asset contract (Tahap 13, docs/build/tahap13-contract.md §2). Types and
 * pure helpers only (no data): the manifest itself is `media/manifest.ts`, loaded lazily by SimPhoto.
 *
 * Files: public/media/<group>/<id>-<width>.<format>, e.g. public/media/sapa-warga/sw-genangan-bojonegoro-960.avif.
 * Every file has the SIMULASI watermark burnt into its pixels (tools/media.mjs); the label chip is drawn by SimPhoto.
 */
import { withBase } from '../../lib/base'

export type MediaKind = 'photo' | 'scan'
/** 'ilustrasi-ai' = generated (Canva); 'foto-stok' = licensed stock; 'ilustrasi' = drawn / composed by us */
export type MediaLabel = 'ilustrasi-ai' | 'ilustrasi' | 'foto-stok'
export type MediaFormat = 'avif' | 'webp'

export interface MediaAsset {
  /** unique, kebab-case; region variants end in -<regionId> (sw-genangan-bojonegoro) */
  id: string
  /** folder under public/media (usually the product slug) */
  group: string
  kind: MediaKind
  /** region pack id the scene belongs to; absent = region-neutral */
  region?: string
  /** pixel widths produced, ascending (e.g. [480, 960, 1600]) */
  widths: number[]
  formats: MediaFormat[]
  /** intrinsic aspect ratio width / height (the aspect box: no layout shift) */
  aspect: number
  alt: { id: string; en: string }
  label: MediaLabel
  /** key into docs/assets/credits.md (prompt / media id / licence / date) */
  credit: string
  /** bytes of the largest file (budget check: ≤ 400 KB per story at the widths it shows) */
  bytes?: Record<number, number>
}

export type MediaManifest = readonly MediaAsset[]

/** the URL of one file (through the deploy base: works under GitHub Pages) */
export const mediaUrl = (a: Pick<MediaAsset, 'group' | 'id'>, width: number, format: MediaFormat): string => withBase(`/media/${a.group}/${a.id}-${width}.${format}`)

/** `srcset` of one format */
export const mediaSrcSet = (a: MediaAsset, format: MediaFormat): string => a.widths.map((w) => `${mediaUrl(a, w, format)} ${w}w`).join(', ')

/**
 * Resolve an id: exact id, else the region-neutral id (strip a trailing `-<region>` that the manifest marks as
 * region), else null (the caller shows its SVG fallback). `byId` is the manifest as a map.
 */
export function resolveMedia(byId: ReadonlyMap<string, MediaAsset>, id: string, regions: readonly string[] = ['bojonegoro', 'bandung', 'padang', 'diy']): MediaAsset | null {
  const hit = byId.get(id)
  if (hit) return hit
  for (const r of regions) if (id.endsWith(`-${r}`)) return byId.get(id.slice(0, -r.length - 1)) ?? null
  return null
}

export const LABEL_TEXT: Record<MediaLabel, { id: string; en: string }> = {
  'ilustrasi-ai': { id: 'Ilustrasi AI', en: 'AI illustration' },
  ilustrasi: { id: 'Ilustrasi', en: 'Illustration' },
  'foto-stok': { id: 'Foto stok', en: 'Stock photo' },
}

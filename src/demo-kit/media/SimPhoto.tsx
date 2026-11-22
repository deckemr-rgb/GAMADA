/**
 * media/SimPhoto.tsx — one realistic evidence photo (Tahap 13, contract docs/build/tahap13-contract.md §2).
 *
 * <picture> with AVIF + WebP srcsets through the deploy base, loading="lazy", inside an aspect box (no layout shift),
 * with a "SIMULASI" / "SIMULATION" chip and the label chip ("Ilustrasi AI" / "Foto stok" / "Ilustrasi"), plus an optional EXIF-style
 * chip (time · place). The manifest is a lazy chunk (0 KB on a first load); until it resolves, for an unknown id, on
 * a failed load and offline the caller's `fallback` (the existing SVG scene) is shown in the same box. While a known
 * photo is still downloading the fallback stays underneath and the photo fades in over it (opacity only, token
 * timing), so the box is never empty. The files carry their own burnt-in SIMULASI watermark (tools/media.mjs).
 * Owner of the implementation: lane C.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '../../lib/i18n'
import { LABEL_TEXT, mediaSrcSet, mediaUrl, resolveMedia, type MediaAsset } from './photo-types'
import './photo.css'

type ManifestMod = typeof import('./manifest')
let manifestP: Promise<ManifestMod> | null = null
/** the lazy manifest (shared promise; a failed fetch is retried on the next call) */
export function loadMediaManifest(): Promise<ManifestMod> {
  manifestP ??= import('./manifest').catch((e) => {
    manifestP = null
    throw e
  })
  return manifestP
}
/** prefetch the files of a story (the widths the player shows); never rejects */
export async function prefetchMedia(ids: readonly string[], width = 960): Promise<void> {
  try {
    const m = await loadMediaManifest()
    for (const id of ids) {
      const a = resolveMedia(m.MEDIA_BY_ID, id)
      if (!a) continue
      const w = a.widths.find((x) => x >= width) ?? a.widths[a.widths.length - 1]!
      const img = new Image()
      img.decoding = 'async'
      img.src = mediaUrl(a, w, a.formats.includes('avif') ? 'avif' : 'webp')
    }
  } catch {
    /* offline: the fallbacks show */
  }
}

export interface SimPhotoProps {
  /** manifest id (region variants fall back to the neutral id) */
  id: string
  /** shown while the manifest loads, for an unknown id, on error and offline (the SVG scene) */
  fallback: ReactNode
  /** overrides the manifest alt text */
  alt?: string
  /** <img sizes>, default '(max-width: 640px) 92vw, 480px' */
  sizes?: string
  /** fixed box ratio (w / h); the photo cover-fills it (no layout shift). Omitted: the asset's own ratio (4 / 3 until
   *  the manifest resolves) */
  aspect?: number
  /** EXIF-style chip, e.g. { at: '07.12', place: 'Ds. Ledok Kulon, Kalitidu' } */
  exif?: { at: string; place: string }
  /** label chips (SIMULASI + label); default true */
  chips?: boolean
  /** loading="eager" (only for a photo that is the focus of a user action, e.g. the story card) */
  eager?: boolean
  className?: string
}

export function SimPhoto({ id, fallback, alt, sizes = '(max-width: 640px) 92vw, 480px', aspect, exif, chips = true, eager, className }: SimPhotoProps) {
  const { lang } = useI18n()
  const [asset, setAsset] = useState<MediaAsset | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let alive = true
    setFailed(false)
    setLoaded(false)
    loadMediaManifest().then(
      (m) => alive && setAsset(resolveMedia(m.MEDIA_BY_ID, id)),
      () => alive && setAsset(null),
    )
    return () => {
      alive = false
    }
  }, [id])
  const ok = !!asset && !failed
  const ratio = aspect ?? asset?.aspect ?? 4 / 3
  return (
    <figure className={`dk-simphoto${ok ? ' is-photo' : ' is-fallback'}${ok && loaded ? ' is-loaded' : ''}${className ? ` ${className}` : ''}`} style={{ aspectRatio: String(ratio) }} data-media={id}>
      {ok && <div className="dk-simphoto-under" aria-hidden="true">{fallback}</div>}
      {ok ? (
        <picture>
          {asset.formats.includes('avif') && <source type="image/avif" srcSet={mediaSrcSet(asset, 'avif')} sizes={sizes} />}
          {asset.formats.includes('webp') && <source type="image/webp" srcSet={mediaSrcSet(asset, 'webp')} sizes={sizes} />}
          <img
            src={mediaUrl(asset, asset.widths[0]!, asset.formats.includes('webp') ? 'webp' : asset.formats[0]!)}
            alt={alt ?? asset.alt[lang]}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        </picture>
      ) : (
        fallback
      )}
      {chips && (
        <figcaption className="dk-simphoto-chips">
          <span className="dk-simphoto-chip is-sim">{lang === 'en' ? 'SIMULATION' : 'SIMULASI'}</span>
          <span className="dk-simphoto-chip">{LABEL_TEXT[ok ? asset.label : 'ilustrasi'][lang]}</span>
        </figcaption>
      )}
      {exif && (
        <span className="dk-simphoto-exif">
          {exif.at} · {exif.place}
        </span>
      )}
    </figure>
  )
}

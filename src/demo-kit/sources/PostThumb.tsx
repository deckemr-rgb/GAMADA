/**
 * demo-kit/sources/PostThumb.tsx — the post "thumbnail": an SVG illustration drawn from a ThumbSpec (owner decision
 * Tahap 11 #2: no photos, no third-party media, nothing downloaded). The motif (flood, dam, road, crowd, document,
 * market, map, landscape) and its colours come from the data; the layout follows the post kind: a landscape video
 * (YouTube) or a portrait one (TikTok, drawn letterboxed) with a play mark and its duration, a photo, an article
 * page or a text post. The accessible name says it is an illustration, not the original image.
 */
import type { Platform, ThumbSpec } from '../world/types'
import { PLATFORM_LABEL } from './platforms'
import { durationText } from './rows'
import { fillStr, useSourceStr } from './strings'

export interface PostThumbProps {
  spec: ThumbSpec | undefined
  platform: Platform
  /** px width; height follows 16:9 (a portrait video is drawn letterboxed inside it) */
  width?: number
  className?: string
}

/** tiny deterministic generator from the spec seed (layout jitter only) */
function rng(seed: number): () => number {
  let x = (seed * 2654435761) >>> 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
}

/** the motif drawn in a 160 × 90 box (ink = foreground colour, soft = secondary) */
function Motif({ motif, r, ink, soft }: { motif: ThumbSpec['motif']; r: () => number; ink: string; soft: string }) {
  const j = (n: number) => Math.round((r() - 0.5) * n)
  switch (motif) {
    case 'banjir':
      return (
        <g>
          <path d={`M18 58 h22 v-14 l11 -9 l11 9 v14 h8`} fill={soft} />
          <path d={`M96 58 h16 v-18 h18 v18 h12`} fill={soft} />
          <path d={`M0 ${60 + j(4)} Q20 ${54 + j(4)} 40 60 T80 60 T120 60 T160 60 V90 H0z`} fill={ink} opacity="0.9" />
          <path d="M0 72 Q20 67 40 72 T80 72 T120 72 T160 72" fill="none" stroke={soft} strokeWidth="1.5" opacity="0.6" />
        </g>
      )
    case 'bendungan':
      return (
        <g>
          <path d="M0 34 H160 V48 H0z" fill={soft} opacity="0.55" />
          <path d={`M22 ${36 + j(4)} H138 L128 74 H32z`} fill={ink} />
          {[44, 62, 80, 98, 116].map((x) => (
            <path key={x} d={`M${x} 42 V70`} stroke={soft} strokeWidth="2" opacity="0.7" />
          ))}
          <path d="M0 74 H160 V90 H0z" fill={soft} opacity="0.8" />
        </g>
      )
    case 'jalan':
      return (
        <g>
          <path d="M0 52 H160 V90 H0z" fill={soft} opacity="0.5" />
          <path d={`M${62 + j(8)} 90 L77 48 H83 L${98 + j(8)} 90z`} fill={ink} />
          <path d="M80 54 V60 M80 66 V74 M80 80 V90" stroke={soft} strokeWidth="2" />
          <ellipse cx={86 + j(10)} cy="74" rx="7" ry="2.5" fill={soft} opacity="0.9" />
        </g>
      )
    case 'kerumunan':
      return (
        <g>
          {[22, 44, 66, 88, 110, 132].map((x, i) => {
            const h = 6 + Math.round(r() * 5)
            return (
              <g key={x} fill={i % 2 ? soft : ink}>
                <circle cx={x + j(4)} cy={56 - h} r={6} />
                <path d={`M${x - 11} 90 a11 ${22 + h} 0 0 1 22 0z`} />
              </g>
            )
          })}
        </g>
      )
    case 'dokumen':
      return (
        <g>
          <path d={`M${54 + j(6)} 14 H98 L108 24 V80 H${54 + j(6)}z`} fill={ink} />
          {[32, 40, 48, 56, 64].map((y) => (
            <path key={y} d={`M62 ${y} H${92 + j(10)}`} stroke={soft} strokeWidth="2.5" strokeLinecap="round" />
          ))}
          <circle cx="98" cy="70" r="7" fill="none" stroke={soft} strokeWidth="2" />
        </g>
      )
    case 'pasar':
      return (
        <g>
          <path d={`M18 40 H142 L130 26 H30z`} fill={ink} />
          {[26, 50, 74, 98, 122].map((x, i) => (
            <path key={x} d={`M${x} 40 h12 v6 a6 6 0 0 1 -12 0z`} fill={i % 2 ? soft : ink} opacity="0.85" />
          ))}
          <path d="M28 46 V84 M132 46 V84" stroke={ink} strokeWidth="3" />
          {[40, 62, 84, 106].map((x) => (
            <circle key={x} cx={x + j(6)} cy={74 + j(4)} r={5 + Math.round(r() * 3)} fill={soft} />
          ))}
        </g>
      )
    case 'peta':
      return (
        <g>
          <path d="M28 22 L62 14 L96 24 L132 16 V74 L96 82 L62 72 L28 80z" fill={soft} opacity="0.75" />
          <path d="M62 14 V72 M96 24 V82" stroke={ink} strokeWidth="1.5" opacity="0.6" />
          <path d={`M${80 + j(30)} ${44 + j(14)} m-7 0 a7 7 0 1 1 14 0 c0 6 -7 13 -7 13 s-7 -7 -7 -13z`} fill={ink} />
        </g>
      )
    default:
      return (
        <g>
          <circle cx={118 + j(16)} cy={24 + j(6)} r="9" fill={soft} />
          <path d={`M0 72 L${40 + j(10)} 40 L72 62 L${100 + j(10)} 44 L160 76 V90 H0z`} fill={ink} />
        </g>
      )
  }
}

export function PostThumb({ spec, platform, width = 160, className }: PostThumbProps) {
  const { t, lang } = useSourceStr()
  const s: ThumbSpec = spec ?? { kind: 'text', motif: 'umum', hue: 210, seed: 0 }
  const h = s.hue
  const r = rng(s.seed + 1)
  const pname = PLATFORM_LABEL[platform][lang]
  const video = s.kind === 'video'
  const portrait = video && platform === 'tiktok'
  const label = video && s.durationSec ? fillStr(t.videoLabel, { p: pname, d: durationText(s.durationSec) }) : fillStr(t.thumbAlt, { p: pname })
  const sky = `hsl(${h} 38% 34%)`
  const sky2 = `hsl(${(h + 24) % 360} 42% 46%)`
  const ink = `hsl(${(h + 190) % 360} 26% 18%)`
  const soft = `hsl(${(h + 170) % 360} 32% 76%)`
  const scene = (
    <g>
      <rect width="160" height="90" fill={sky} />
      <rect width="160" height="44" fill={sky2} opacity="0.55" />
      <Motif motif={s.motif} r={r} ink={ink} soft={soft} />
    </g>
  )
  let body
  if (s.kind === 'article') {
    // an article page: masthead, lead image, text lines
    body = (
      <g>
        <rect width="160" height="90" fill={`hsl(${h} 18% 90%)`} />
        <rect width="160" height="12" fill={`hsl(${h} 30% 28%)`} />
        <rect x="6" y="4" width={28 + Math.round(r() * 20)} height="4" rx="1" fill="rgba(255,255,255,.85)" />
        <svg x="6" y="17" width="82" height="46" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">
          {scene}
        </svg>
        {[19, 27, 35, 43, 51, 59].map((y) => (
          <rect key={y} x="94" y={y} width={42 + Math.round(r() * 18)} height="3" rx="1.5" fill={`hsl(${h} 12% 55%)`} />
        ))}
        {[70, 77, 84].map((y) => (
          <rect key={y} x="6" y={y} width={100 + Math.round(r() * 48)} height="3" rx="1.5" fill={`hsl(${h} 12% 62%)`} />
        ))}
      </g>
    )
  } else if (s.kind === 'text') {
    // a text post: a speech bubble with lines
    body = (
      <g>
        <rect width="160" height="90" fill={`hsl(${h} 22% 24%)`} />
        <path d="M18 14 H142 a6 6 0 0 1 6 6 V60 a6 6 0 0 1 -6 6 H52 L38 78 V66 H18 a6 6 0 0 1 -6 -6 V20 a6 6 0 0 1 6 -6z" fill={`hsl(${h} 20% 88%)`} />
        {[26, 36, 46].map((y, i) => (
          <rect key={y} x="24" y={y} width={i === 2 ? 50 + Math.round(r() * 30) : 96 + Math.round(r() * 20)} height="4" rx="2" fill={`hsl(${h} 14% 46%)`} />
        ))}
      </g>
    )
  } else if (portrait) {
    // a portrait video, letterboxed in the 16:9 box
    body = (
      <g>
        <rect width="160" height="90" fill={`hsl(${h} 20% 12%)`} />
        <svg x="55" y="0" width="50" height="90" viewBox="40 0 80 90" preserveAspectRatio="xMidYMid slice">
          {scene}
        </svg>
      </g>
    )
  } else body = scene
  return (
    <figure className={`dk-src-thumb is-${s.kind}${portrait ? ' is-portrait' : ''}${className ? ` ${className}` : ''}`} style={{ width }} data-motif={s.motif}>
      <svg viewBox="0 0 160 90" role="img" aria-label={label} focusable="false">
        {body}
        {video && (
          <g>
            <circle cx="80" cy="45" r="13" fill="rgba(0,0,0,.5)" />
            <path d="M76.5 38.5 L88 45 L76.5 51.5z" fill="#fff" />
          </g>
        )}
        {s.kind === 'photo' && <rect x="0.5" y="0.5" width="159" height="89" fill="none" stroke="rgba(255,255,255,.25)" />}
      </svg>
      {video && s.durationSec ? (
        <span className="dk-src-thumb-dur dk-num" aria-hidden="true">
          {durationText(s.durationSec)}
        </span>
      ) : null}
    </figure>
  )
}

export default PostThumb

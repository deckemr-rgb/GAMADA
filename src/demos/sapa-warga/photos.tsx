/**
 * demos/sapa-warga/photos.tsx — the sample "photos" a citizen can attach: small original line-art scenes drawn as
 * inline SVG (no image files, no real people). Labelled "foto contoh" wherever they are offered. Since Tahap 13 they are
 * also the offline / not-yet-generated fallback of the realistic evidence photos (SimPhoto, evidence.tsx). Not on the
 * first load: only lazy chunks import this file.
 */
import { memo } from 'react'
import type { PhotoId } from './model'

const SKY: Record<PhotoId, [string, string]> = {
  genangan: ['#7d8db6', '#c9cfe0'],
  'air-rumah': ['#6f7ea6', '#bcc5db'],
  lampu: ['#1b1838', '#3a3366'],
  lubang: ['#9fb4cf', '#e2e6ef'],
  sesudah: ['#8fc3d9', '#eef3f2'],
  surut: ['#8fc3d9', '#eef3f2'],
}

function Scene({ id }: { id: PhotoId }) {
  switch (id) {
    case 'genangan':
      return (
        <>
          <rect x="0" y="70" width="240" height="90" fill="#7a8a6a" />
          <rect x="132" y="38" width="86" height="44" fill="#d9d2c3" />
          <path d="M126 40 L175 18 L224 40 Z" fill="#8a4b3a" />
          <rect x="146" y="52" width="14" height="14" fill="#5f7ea0" />
          <rect x="168" y="52" width="14" height="14" fill="#5f7ea0" />
          <rect x="190" y="52" width="14" height="14" fill="#5f7ea0" />
          <line x1="40" y1="20" x2="40" y2="70" stroke="#444" strokeWidth="2" />
          <path d="M40 22 h18 v10 h-18z" fill="#c8383b" />
          <path d="M40 32 h18 v10 h-18z" fill="#f4f1ea" />
          <rect x="0" y="92" width="240" height="68" fill="#8c7b5a" />
          <path d="M0 96 Q60 90 120 95 T240 94 V160 H0 Z" fill="#6b7c86" opacity=".92" />
          <g stroke="#c8d5dc" strokeWidth="1.4" fill="none" opacity=".75">
            <path d="M14 112 q10 -4 20 0 t20 0" />
            <path d="M92 124 q10 -4 20 0 t20 0" />
            <path d="M170 110 q10 -4 20 0 t20 0" />
            <path d="M40 142 q10 -4 20 0 t20 0" />
            <path d="M150 140 q10 -4 20 0 t20 0" />
          </g>
          <g transform="translate(78 100)">
            <circle cx="0" cy="14" r="9" fill="none" stroke="#2c2c34" strokeWidth="3" />
            <circle cx="34" cy="14" r="9" fill="none" stroke="#2c2c34" strokeWidth="3" />
            <path d="M0 14 L14 2 H26 L34 14" fill="none" stroke="#2c2c34" strokeWidth="3" />
          </g>
          <rect x="0" y="108" width="240" height="52" fill="#5d6f7a" opacity=".55" />
        </>
      )
    case 'air-rumah':
      return (
        <>
          <rect x="30" y="34" width="140" height="90" fill="#e7dccb" />
          <path d="M20 38 L100 8 L180 38 Z" fill="#7d4232" />
          <rect x="88" y="66" width="28" height="58" fill="#6a4a36" />
          <rect x="44" y="56" width="26" height="22" fill="#5f7ea0" />
          <rect x="132" y="56" width="26" height="22" fill="#5f7ea0" />
          <rect x="186" y="60" width="44" height="64" fill="#5b7a52" />
          <path d="M0 100 Q60 94 120 99 T240 97 V160 H0 Z" fill="#6c7c84" />
          <g stroke="#cfdbe0" strokeWidth="1.4" fill="none" opacity=".8">
            <path d="M18 120 q10 -4 20 0 t20 0" />
            <path d="M110 134 q10 -4 20 0 t20 0" />
            <path d="M178 118 q10 -4 20 0 t20 0" />
          </g>
          <path d="M8 104 h22" stroke="#e8eef0" strokeWidth="2" />
          <text x="10" y="100" fontSize="9" fill="#f4f6f8" fontFamily="sans-serif">60 cm</text>
        </>
      )
    case 'lampu':
      return (
        <>
          <circle cx="200" cy="26" r="9" fill="#e9e4c8" opacity=".55" />
          <rect x="0" y="104" width="240" height="56" fill="#2a2740" />
          <path d="M0 132 H240" stroke="#5a5470" strokeWidth="2" strokeDasharray="14 10" />
          <rect x="0" y="80" width="70" height="26" fill="#25213f" />
          <rect x="160" y="74" width="80" height="32" fill="#25213f" />
          <line x1="110" y1="30" x2="110" y2="112" stroke="#57536e" strokeWidth="4" />
          <path d="M110 32 Q110 22 126 22 H136" fill="none" stroke="#57536e" strokeWidth="4" />
          <rect x="128" y="22" width="18" height="7" rx="2" fill="#4a4660" />
          <path d="M131 30 l2 6 M143 30 l-2 6" stroke="#7a768f" strokeWidth="1.2" />
          <g stroke="#e05c4f" strokeWidth="2" fill="none">
            <path d="M150 12 l8 8 M158 12 l-8 8" />
          </g>
        </>
      )
    case 'lubang':
      return (
        <>
          <path d="M0 64 H240 V160 H0 Z" fill="#6f6a66" />
          <path d="M100 64 L140 64 L230 160 L10 160 Z" fill="#5b5753" />
          <path d="M120 66 V82 M120 92 V110 M120 122 V150" stroke="#e4ddc4" strokeWidth="3" />
          <ellipse cx="96" cy="124" rx="34" ry="11" fill="#2b2827" />
          <ellipse cx="96" cy="122" rx="28" ry="7" fill="#596d78" opacity=".85" />
          <path d="M60 128 q8 6 18 2 M120 132 q8 4 14 0" stroke="#3b3836" strokeWidth="2" fill="none" />
          <rect x="0" y="40" width="240" height="24" fill="#6f8a5c" />
          <path d="M196 70 l10 -28 l10 28 z" fill="#f2b33d" stroke="#3b3836" strokeWidth="1.5" />
          <text x="203" y="66" fontSize="12" fontWeight="700" fill="#3b3836" fontFamily="sans-serif">!</text>
        </>
      )
    case 'surut':
      // the flood scene from the same spot (house, flag, motorbike), water gone and a damp road
      return (
        <>
          <circle cx="210" cy="22" r="11" fill="#ffe7a6" />
          <rect x="0" y="70" width="240" height="90" fill="#7a8a6a" />
          <rect x="132" y="38" width="86" height="44" fill="#d9d2c3" />
          <path d="M126 40 L175 18 L224 40 Z" fill="#8a4b3a" />
          <rect x="146" y="52" width="14" height="14" fill="#5f7ea0" />
          <rect x="168" y="52" width="14" height="14" fill="#5f7ea0" />
          <rect x="190" y="52" width="14" height="14" fill="#5f7ea0" />
          <line x1="40" y1="20" x2="40" y2="70" stroke="#444" strokeWidth="2" />
          <path d="M40 22 h18 v10 h-18z" fill="#c8383b" />
          <path d="M40 32 h18 v10 h-18z" fill="#f4f1ea" />
          <rect x="0" y="92" width="240" height="68" fill="#8c7b5a" />
          <path d="M0 118 Q60 112 120 117 T240 116 V124 Q180 128 120 124 T0 126 Z" fill="#6b7c86" opacity=".35" />
          <g transform="translate(78 100)">
            <circle cx="0" cy="14" r="9" fill="none" stroke="#2c2c34" strokeWidth="3" />
            <circle cx="34" cy="14" r="9" fill="none" stroke="#2c2c34" strokeWidth="3" />
            <path d="M0 14 L14 2 H26 L34 14" fill="none" stroke="#2c2c34" strokeWidth="3" />
          </g>
          <g transform="translate(206 112)">
            <circle r="14" fill="#2aa58d" />
            <path d="M-6 0 l4 4 l8 -9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        </>
      )
    case 'sesudah':
      return (
        <>
          <circle cx="204" cy="24" r="12" fill="#ffe7a6" />
          <path d="M0 64 H240 V160 H0 Z" fill="#7e7a73" />
          <path d="M100 64 L140 64 L230 160 L10 160 Z" fill="#605c58" />
          <path d="M120 66 V82 M120 92 V110 M120 122 V150" stroke="#f2ead0" strokeWidth="3" />
          <ellipse cx="96" cy="124" rx="34" ry="11" fill="#4c4945" />
          <rect x="0" y="40" width="240" height="24" fill="#73975e" />
          <g transform="translate(176 92)">
            <circle r="16" fill="#2aa58d" />
            <path d="M-7 0 l5 5 l9 -10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        </>
      )
  }
}

/** one sample photo; `tag` is the small camera caption burnt into the corner ("07.12 · Banjarsari") */
export const Photo = memo(function Photo({ id, label, tag, className }: { id: PhotoId; label: string; tag?: string; className?: string }) {
  const [a, b] = SKY[id]
  return (
    <svg viewBox="0 0 240 160" className={className ? `dk-sw-photo ${className}` : 'dk-sw-photo'} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`sw-sky-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="240" height="160" fill={`url(#sw-sky-${id})`} />
      <Scene id={id} />
      {tag && (
        <g>
          <rect x="6" y="140" width={Math.min(228, 8 + tag.length * 5.6)} height="14" rx="3" fill="rgba(0,0,0,.45)" />
          <text x="10" y="150.5" fontSize="9" fill="#fff" fontFamily="sans-serif">
            {tag}
          </text>
        </g>
      )}
    </svg>
  )
})

// the small eager drawings (location tile, fake QR, voice wave) live in tiles.tsx: this file is lazy-only (sheets,
// ticket drawer, evidence chunk, story)
export { LocationTile, FakeQr, StaticWave } from './tiles'

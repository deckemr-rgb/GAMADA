/**
 * demos/sapa-warga/tiles.tsx — the small drawings the citizen thread needs on its first paint: the stylised location
 * tile (older shared locations; the newest one is the real map), the fake QR of a queue ticket and the voice-note wave.
 * Split from photos.tsx (the photo scenes) so the scenes stay out of the first load.
 */
import { memo } from 'react'

/** a stylised map tile with a pin (location bubble on the phone) — not a real map; the console shows the real one */
export const LocationTile = memo(function LocationTile({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 240 110" className="dk-sw-loctile" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="110" fill="#e9e6dc" />
      <path d="M-10 78 C40 60 70 96 120 80 S200 50 250 66" stroke="#9cc3d8" strokeWidth="14" fill="none" />
      <path d="M0 30 H240 M60 0 V110 M170 0 V110 M0 100 L240 20" stroke="#fff" strokeWidth="6" />
      <path d="M0 30 H240 M60 0 V110 M170 0 V110" stroke="#d8d2c2" strokeWidth="1" />
      <rect x="78" y="40" width="30" height="18" fill="#d6dccb" />
      <rect x="182" y="38" width="40" height="22" fill="#d6dccb" />
      <g transform="translate(120 50)">
        <ellipse cx="0" cy="18" rx="8" ry="3" fill="rgba(0,0,0,.18)" />
        <path d="M0 18 C-12 2 -10 -12 0 -12 C10 -12 12 2 0 18 Z" fill="#c8383b" />
        <circle cx="0" cy="-3" r="4" fill="#fff" />
      </g>
    </svg>
  )
})

/** a fake QR-like pattern from a code (deterministic; labelled "QR contoh (fiktif)" next to it) */
export const FakeQr = memo(function FakeQr({ code, label }: { code: string; label: string }) {
  const n = 21
  let h = 2166136261
  const bits: boolean[] = []
  for (let i = 0; i < n * n; i++) {
    h = Math.imul(h ^ (code.charCodeAt(i % code.length) + i), 16777619)
    bits.push(((h >>> 0) & 7) < 3)
  }
  const finder = (x: number, y: number) => {
    const dx = x < 7 ? x : x >= n - 7 ? x - (n - 7) : -1
    const dy = y < 7 ? y : y >= n - 7 ? y - (n - 7) : -1
    if (dx < 0 || dy < 0 || (x >= n - 7 && y >= n - 7)) return null
    return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
  }
  let d = ''
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const f = finder(x, y)
      if (f === true || (f === null && bits[y * n + x])) d += `M${x} ${y}h1v1h-1z`
    }
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="dk-sw-qr" role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      <path d={d} fill="#15112f" />
    </svg>
  )
})

/** static waveform bars for a voice bubble (deterministic from the text) */
export const StaticWave = memo(function StaticWave({ seed, bars = 28, progress = 1 }: { seed: string; bars?: number; progress?: number }) {
  let h = 7
  const heights: number[] = []
  for (let i = 0; i < bars; i++) {
    h = (h * 31 + (seed.charCodeAt(i % Math.max(1, seed.length)) || 3)) % 997
    heights.push(0.25 + ((h % 100) / 100) * 0.75)
  }
  return (
    <svg viewBox={`0 0 ${bars * 4} 24`} className="dk-sw-wave" aria-hidden="true" preserveAspectRatio="none">
      {heights.map((v, i) => (
        <rect key={i} x={i * 4} y={12 - v * 11} width="2.4" height={v * 22} rx="1.2" className={i / bars < progress ? 'is-on' : undefined} />
      ))}
    </svg>
  )
})

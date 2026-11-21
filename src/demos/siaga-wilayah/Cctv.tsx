/**
 * siaga-wilayah/Cctv.tsx — the river gauge's monitoring camera (Tahap 13 realism, spec §8.3 "foto/CCTV sungai
 * simulasi"). A LAZY chunk: opened from the Situation card ("Lihat kamera pos pantau"), never on a first load.
 *
 * One still per 5 world minutes, as a gauge camera uploads it: the normal-level still while the river is below
 * SIAGA, the high-water still from SIAGA up (sg-cctv-sungai-{normal|siaga}-<region>; an id the manifest lacks falls
 * back to the drawn sketch below). Camera name, time and site are drawn by the UI, never in the image (contract §7).
 * Every still is an AI illustration with the SIMULASI chip and watermark (SimPhoto).
 */
import { SimPhoto } from '../../demo-kit/media/SimPhoto'
import { Icon } from '../../demo-kit/ui'
import { useClock, useWorld, type WaterGauge } from '../../demo-kit/world'
import { clockText, gaugeName, gaugeNow } from './data'
import { nf, type Bi } from './strings'
import { useI18n } from '../../lib/i18n'
import './field.css'

const T = {
  cam: { id: 'Kamera pos pantau · CAM-01', en: 'Gauge camera · CAM-01' },
  still: { id: 'Gambar diam tiap 5 menit · terakhir {t}', en: 'Still every 5 minutes · last {t}' },
  level: { id: 'Muka air saat gambar diambil: {v} m ({st})', en: 'Water level when taken: {v} m ({st})' },
  sim: { id: 'Ilustrasi AI, bukan rekaman kamera sungguhan. Lokasi pos nyata; gambar dan pembacaan simulasi.', en: 'AI illustration, not real camera footage. Real gauge site; image and readings simulated.' },
  normal: { id: 'normal', en: 'normal' },
  siaga: { id: 'SIAGA', en: 'WATCH' },
  awas: { id: 'AWAS', en: 'WARNING' },
  altHigh: { id: 'Kamera pos pantau: air sungai tinggi dan keruh', en: 'Gauge camera: the river high and muddy' },
  altLow: { id: 'Kamera pos pantau: muka air sungai normal', en: 'Gauge camera: the river at a normal level' },
} satisfies Record<string, Bi>

/** a drawn stand-in (offline, loading, or a region without that still): the river from the bridge, water at `h` */
function Sketch({ high, label }: { high: boolean; label: string }) {
  const y = high ? 58 : 86
  return (
    <svg viewBox="0 0 320 180" className="dk-sg-cctv-sk" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="180" fill={high ? '#8d9aa3' : '#a8bccb'} />
      <path d="M0 40 L320 30 L320 70 L0 84 Z" fill="#5f7556" />
      <rect y={y} width="320" height={180 - y} fill={high ? '#8a6e4d' : '#5b7f8f'} />
      <path d={`M0 ${y + 10} Q80 ${y + 4} 160 ${y + 12} T320 ${y + 8}`} stroke="#e6e0d2" strokeOpacity=".35" strokeWidth="2" fill="none" />
      <path d="M0 180 L0 120 L60 110 L90 180 Z M320 180 L320 116 L262 108 L232 180 Z" fill="#4f5d48" />
      <rect x="150" y={y - 30} width="4" height="70" fill="#d9d4c7" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x="154" y={y - 30 + i * 12} width="8" height="2" fill="#d9d4c7" />
      ))}
    </svg>
  )
}

export default function Cctv({ gauge }: { gauge: WaterGauge }) {
  const { lang } = useI18n()
  const { minutes } = useClock()
  const regionId = useWorld((s) => s.regionId)
  // the last 5-minute still (the camera uploads on the quarter of its own cycle, not every world minute)
  const at = Math.floor(minutes / 5) * 5
  const now = gaugeNow(gauge, at)
  const high = now.state !== 'normal'
  const id = `sg-cctv-sungai-${high ? 'siaga' : 'normal'}-${regionId}`
  const alt = T[high ? 'altHigh' : 'altLow'][lang]
  const st = T[now.state][lang]
  return (
    <figure className="dk-sg-cctv" data-sw="cctv-still" data-state={now.state}>
      <p className="dk-sg-cctv-h">
        <span className="dk-sg-cctv-rec" aria-hidden="true" />
        <Icon name="eye" size={13} /> {T.cam[lang]} · {gaugeName(gauge.name, lang)}
      </p>
      <SimPhoto key={id} id={id} fallback={<Sketch high={high} label={alt} />} alt={alt} aspect={16 / 9} sizes="(max-width: 640px) 92vw, 360px" exif={{ at: clockText(at, lang), place: 'CAM-01' }} />
      <figcaption>
        <span className="dk-num">{T.still[lang].replace('{t}', clockText(at, lang))}</span>
        <span className="dk-num">{T.level[lang].replace('{v}', nf(now.level, lang, 2)).replace('{st}', st)}</span>
        <span className="dk-sg-fine">{T.sim[lang]}</span>
      </figcaption>
    </figure>
  )
}

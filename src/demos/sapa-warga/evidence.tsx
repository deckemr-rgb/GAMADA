/**
 * demos/sapa-warga/evidence.tsx — the citizen's evidence photo wherever a Sapa Warga report travels (§8.1 chain): the
 * phone bubble and the ticket drawer here, the report card in Siaga Wilayah, the cluster drill-down in Meja Pimpinan
 * and the comparison evidence in Radar Isu. A LAZY chunk (never on a first load): hosts import it with React.lazy.
 *
 * Every photo is a SimPhoto (media kit): the realistic "Ilustrasi AI" file from the manifest when it exists, else the
 * Sapa Warga SVG scene of the same ref, always with the SIMULASI chip and an EXIF-style chip (time · place). The world
 * stores a PhotoRef (world/photos.ts), never an image URL.
 */
import { useI18n, type Lang } from '../../lib/i18n'
import AppLink from '../../components/AppLink'
import { SimPhoto } from '../../demo-kit/media/SimPhoto'
import { Icon, IconButton } from '../../demo-kit/ui'
import { hhmm, photoRefOf, rows, shallowEqual, useClock, useWorld, type Complaint, type PhotoRef, type PhotoScene, type WorldState } from '../../demo-kit/world'
import { Photo } from './photos'
import './evidence.css'

type Bi = { id: string; en: string }
const T = {
  citizenPhoto: { id: 'Foto warga', en: "Citizen's photo" },
  afterPhoto: { id: 'Foto sesudah ditangani', en: 'After the fix' },
  evidence: { id: 'Bukti foto dari Sapa Warga', en: 'Photo evidence from Sapa Warga' },
  ofCluster: { id: '{n} dari {m} aduan klaster ini melampirkan foto', en: '{n} of the {m} complaints in this cluster carry a photo' },
  noPhoto: { id: 'Belum ada aduan berfoto di klaster ini.', en: 'No complaint in this cluster has a photo yet.' },
  open: { id: 'Buka di Sapa Warga', en: 'Open in Sapa Warga' },
  close: { id: 'Tutup bukti foto', en: 'Close the photo evidence' },
  compare: { id: 'Bukti pembanding', en: 'Comparison evidence' },
  dam: { id: 'Pelimpah bendungan · CCTV simulasi', en: 'Dam spillway · simulated CCTV' },
  damNote: { id: 'Muka air bendungan normal', en: 'Dam level normal' },
  field: { id: 'Lapangan · laporan warga', en: 'On the ground · citizen report' },
  fieldNote: { id: 'Genangan dari luapan sungai dan saluran, bukan dari bendungan', en: 'Flooding from the river and drains, not from the dam' },
  sim: { id: 'Semua foto simulasi', en: 'All photos simulated' },
} satisfies Record<string, Bi>
const tx = (k: keyof typeof T, lang: Lang, v: Record<string, string | number> = {}) => T[k][lang].replace(/\{(\w+)\}/g, (m, x: string) => (x in v ? String(v[x]) : m))
const clock = (m: number, lang: Lang) => (lang === 'id' ? hhmm(m).replace(':', '.') : hhmm(m))

const SCENE_TITLE: Record<PhotoScene, Bi> = {
  genangan: { id: 'Genangan jalan', en: 'Flooded road' },
  'air-rumah': { id: 'Air masuk rumah', en: 'Water inside the house' },
  lampu: { id: 'Lampu jalan padam', en: 'Street light out' },
  lubang: { id: 'Jalan berlubang', en: 'Pothole' },
  sesudah: { id: 'Sesudah ditangani', en: 'After the fix' },
  surut: { id: 'Air sudah surut', en: 'Water receded' },
}

/* ------------------------------------------------------------------ one photo */

export interface EvidencePhotoProps {
  photo: PhotoRef
  /** EXIF-style chip */
  at?: number
  place?: string
  alt?: string
  sizes?: string
  className?: string
}
export function EvidencePhoto({ photo, at, place, alt, sizes, className }: EvidencePhotoProps) {
  const { lang } = useI18n()
  const label = alt ?? SCENE_TITLE[photo.scene][lang]
  const when = photo.takenAt ?? at
  return (
    <SimPhoto
      id={photo.id}
      fallback={<Photo id={photo.scene} label={label} />}
      alt={label}
      aspect={3 / 2}
      sizes={sizes}
      className={className}
      exif={when !== undefined || place ? { at: when !== undefined ? clock(when, lang) : '', place: place ?? '' } : undefined}
    />
  )
}

/* ------------------------------------------------------------------ a complaint's photo (other products) */

const placeOf = (s: Pick<WorldState, 'region'>, c: Pick<Complaint, 'kecamatanId' | 'desaId'>) => {
  const k = s.region.kecamatan.find((x) => x.id === c.kecamatanId)
  const d = k?.desa.find((x) => x.id === c.desaId)
  return d ? `${d.name}, ${k!.name}` : (k?.name ?? '')
}

/** the evidence photo of one complaint (null when it has none); `compact` = the small card size */
export function ComplaintEvidence({ complaintId, compact }: { complaintId: string; compact?: boolean }) {
  const { lang } = useI18n()
  const v = useWorld((s) => {
    const c = s.complaints.byId[complaintId]
    const ref = c ? photoRefOf(c, s.regionId) : null
    return c && ref ? { ref, at: c.at, place: placeOf(s, c), code: c.code } : null
  }, shallowEqual)
  if (!v) return null
  return (
    <figure className={`dk-ev${compact ? ' is-compact' : ''}`} data-evidence={complaintId}>
      <EvidencePhoto photo={v.ref} at={v.at} place={v.place} sizes="240px" />
      <figcaption>
        <Icon name="camera" size={12} /> {tx('citizenPhoto', lang)} · <b className="dk-num">{v.code}</b>
      </figcaption>
    </figure>
  )
}

/* ------------------------------------------------------------------ Meja Pimpinan: cluster drill-down */

const clusterPhotos = (s: WorldState, clusterId: string) => {
  const cl = s.clusters.byId[clusterId]
  if (!cl) return null
  const list = cl.complaintIds.map((id) => s.complaints.byId[id]).filter((c): c is Complaint => !!c)
  const withPhoto = list.filter((c) => !!c.photo).sort((a, b) => b.at - a.at)
  return { n: list.length, photos: withPhoto.slice(0, 3).map((c) => c.id), total: withPhoto.length, kec: s.region.kecamatan.find((k) => k.id === cl.kecamatanId)?.name ?? '' }
}

export function ClusterEvidence({ clusterId, onClose, hrefOf }: { clusterId: string; onClose: () => void; hrefOf: (focus: string) => string }) {
  const { lang } = useI18n()
  const v = useWorld((s) => {
    const x = clusterPhotos(s, clusterId)
    return x ? { ...x, photos: x.photos.join('|') } : null
  }, shallowEqual)
  if (!v) return null
  const ids = v.photos ? v.photos.split('|') : []
  return (
    <aside className="dk-ev-card" aria-label={tx('evidence', lang)} data-evidence-cluster={clusterId}>
      <header>
        <Icon name="camera" size={14} />
        <b>{tx('evidence', lang)}</b>
        <IconButton icon="close" size="sm" label={tx('close', lang)} onClick={onClose} />
      </header>
      <p className="dk-ev-fine">{ids.length ? tx('ofCluster', lang, { n: v.total, m: v.n }) : tx('noPhoto', lang)}</p>
      {ids.length > 0 && (
        <div className="dk-ev-grid">
          {ids.map((id) => (
            <ComplaintEvidence key={id} complaintId={id} compact />
          ))}
        </div>
      )}
      <AppLink to={hrefOf(ids[0] ?? clusterId)} className="dk-ev-link">
        {tx('open', lang)} <Icon name="arrowUpRight" size={13} />
      </AppLink>
    </aside>
  )
}

/* ------------------------------------------------------------------ Radar Isu: field photo vs the dam */

/** the newest flood complaint with a photo in a kecamatan (any kecamatan when none there) */
const fieldPhotoOf = (s: WorldState, kecamatanId: string, now: number): string | null => {
  const flood = rows(s.complaints).filter((c) => c.category === 'banjir' && !!c.photo && c.at <= now)
  const here = flood.filter((c) => c.kecamatanId === kecamatanId)
  const pick = (here.length ? here : flood).sort((a, b) => b.at - a.at)[0]
  return pick?.id ?? null
}

function DamSketch({ label }: { label: string }) {
  // a calm spillway (original line art, offline fallback for ri-bendungan-normal)
  return (
    <svg viewBox="0 0 240 160" className="dk-sw-photo" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      <rect width="240" height="160" fill="#a9bccf" />
      <rect y="58" width="240" height="40" fill="#5d7f93" />
      <rect y="96" width="240" height="64" fill="#6f7c6a" />
      <rect x="30" y="76" width="180" height="30" fill="#c9c4b8" />
      <g fill="#9aa3a6">
        <rect x="44" y="82" width="20" height="24" />
        <rect x="84" y="82" width="20" height="24" />
        <rect x="124" y="82" width="20" height="24" />
        <rect x="164" y="82" width="20" height="24" />
      </g>
      <path d="M44 106 h20 v40 h-20z M84 106 h20 v40 h-20z M124 106 h20 v40 h-20z M164 106 h20 v40 h-20z" fill="#d8e6ee" opacity=".55" />
      <path d="M0 58 Q60 54 120 58 T240 57" stroke="#e3edf2" strokeWidth="1.4" fill="none" opacity=".7" />
    </svg>
  )
}

/** `focusId` = the Sapa Warga complaint the radar card cites (its kecamatan picks the field photo) */
export function RadarEvidence({ focusId }: { focusId: string }) {
  const { lang } = useI18n()
  const { minutes: now } = useClock()
  const id = useWorld((s) => fieldPhotoOf(s, s.complaints.byId[focusId]?.kecamatanId ?? '', now))
  return (
    <div className="dk-ev-compare" role="group" aria-label={tx('compare', lang)} data-evidence-compare="">
      <p className="dk-ev-h">
        <Icon name="camera" size={13} /> {tx('compare', lang)} <span>· {tx('sim', lang)}</span>
      </p>
      <div className="dk-ev-pair">
        <figure className="dk-ev is-compact">
          <SimPhoto id="ri-bendungan-normal" fallback={<DamSketch label={tx('dam', lang)} />} alt={tx('dam', lang)} aspect={3 / 2} sizes="200px" />
          <figcaption>
            <b>{tx('dam', lang)}</b> {tx('damNote', lang)}
          </figcaption>
        </figure>
        {id && (
          <div className="dk-ev-field">
            <ComplaintEvidence complaintId={id} compact />
            <p className="dk-ev-fine">
              <b>{tx('field', lang)}</b> {tx('fieldNote', lang)}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

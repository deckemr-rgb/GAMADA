/**
 * /lab — replaces /tools: grid of the 17 product demos + GAMADA Inti, with working filters by ecosystem and
 * try-time (2 / 5 / 10 minutes). Filters start from ?eco= / ?menit= and are written back to the URL (replaceState,
 * no navigation) so a filtered view can be shared. Every card is a live demo ("Bisa dicoba", CTA "Buka demo").
 * Tahap 6 (plan §2.4): cards in the home Card style with an art box; on hover / focus (fine pointer only) a
 * ECO_SITE.mini.previewDelayMs-delayed preview mounts the product's mini (MINIS via useMini) and plays it; on leave it
 * pauses and stays mounted, at most ECO_SITE.mini.maxMounted at once (LRU). Touch: static icon art.
 */
import { useEffect, useRef, useState } from 'react'
import { useEcoI18n } from '../content/i18n/useEco'
import { ECOSYSTEMS, PRODUCTS, fullName, type EcoOrInti, type ProductSlug } from '../content/products'
import { useEcoPages } from '../content/ecoPages'
import { ECO_SITE } from '../lib/motion'
import LabArt from './eco/LabArt'
import { useMedia } from './eco/parts'
import PageShell from '../components/PageShell'
import AppLink from '../components/AppLink'
import Card from '../components/ui/Card'
import { Icon } from '../demo-kit/ui/icons'
import { ECO_ORDER, EcoBadge, fill } from './EcoParts'
import Arrow from '../components/ui/Arrow'

/** Typical time a visitor needs to see the product's "wow" moment in its sandbox (minutes). */
const TRY_MINUTES: Record<ProductSlug, TryMin> = {
  inti: 10,
  'sapa-warga': 5,
  'meja-pimpinan': 5,
  'naskah-pintar': 5,
  'radar-isu': 5,
  'siaga-wilayah': 10,
  'awas-belanja': 10,
  'cek-berkas': 2,
  'toko-autopilot': 10,
  'pajak-beres': 5,
  'juara-jualan': 5,
  'kenal-mitra': 2,
  'pantau-merek': 2,
  tenderpilot: 5,
  'katalog-lokal': 5,
  'rapor-usaha': 2,
  'indeks-ekonomi': 5,
  'sinyal-pasar': 2,
}

type TryMin = 2 | 5 | 10
type EcoFilter = 'all' | EcoOrInti
type TimeFilter = 'all' | TryMin

const TIMES: readonly TryMin[] = [2, 5, 10]
const ECO_FILTERS: readonly EcoFilter[] = ['all', ...ECO_ORDER]

interface Filters {
  eco: EcoFilter
  time: TimeFilter
}
const NO_FILTERS: Filters = { eco: 'all', time: 'all' }

interface LabItem {
  key: string
  /** product with a mini-demo */
  slug: ProductSlug
  group: EcoOrInti
  minutes: TryMin
  icon: string
  name: string
  desc: string
  tagline?: string
  to: string
  cta: string
  more: { to: string; label: string }
}

function readInitial(): Filters {
  if (typeof window === 'undefined') return NO_FILTERS
  const q = new URLSearchParams(window.location.search)
  const e = q.get('eco')
  const m = Number(q.get('menit'))
  return {
    eco: ECO_FILTERS.includes(e as EcoFilter) ? (e as EcoFilter) : 'all',
    time: TIMES.includes(m as TryMin) ? (m as TryMin) : 'all',
  }
}

function writeUrl({ eco, time }: Filters) {
  try {
    const url = new URL(window.location.href)
    if (eco === 'all') url.searchParams.delete('eco')
    else url.searchParams.set('eco', eco)
    // a shared link from the time the grid also had a status filter keeps working, minus that filter
    url.searchParams.delete('status')
    if (time === 'all') url.searchParams.delete('menit')
    else url.searchParams.set('menit', String(time))
    // replaceState keeps react-router's history state (no route change, focus stays on the filter)
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  } catch {
    /* ignore */
  }
}

export default function Lab() {
  const { lang, eco: copy } = useEcoI18n()
  const P = useEcoPages(lang)
  const s = copy.lab
  const c = copy.common
  const [filters, setFilters] = useState(readInitial)
  const { eco, time } = filters

  const set = (next: Partial<Filters>) => {
    const v = { ...filters, ...next }
    setFilters(v)
    writeUrl(v)
  }

  const items: LabItem[] = ECO_ORDER.flatMap((g) =>
    PRODUCTS.filter((p) => p.eco === g).map<LabItem>((p) => ({
      key: p.slug,
      slug: p.slug,
      group: g,
      minutes: TRY_MINUTES[p.slug],
      icon: p.icon,
      name: p.name,
      desc: p.descriptor[lang],
      tagline: p.tagline[lang],
      to: `/demo/${p.slug}`,
      cta: c.openDemo,
      more: { to: `/produk/${p.slug}`, label: `${c.productPage}: ${fullName(p, lang)}` },
    })),
  )

  const shown = items.filter((it) => (eco === 'all' || it.group === eco) && (time === 'all' || it.minutes === time))
  const demoCount = PRODUCTS.filter((p) => p.slug !== 'inti').length
  const preview = usePreview()

  return (
    <PageShell eyebrow={s.eyebrow} title={s.title} lead={fill(s.lead, { n: demoCount })} docTitle={s.docTitle}>
      <div className="eco-page">
        <div className="eco-stack">
        <div className="eco-filters" role="group" aria-label={s.filtersLabel}>
          <FilterGroup
            label={s.filterEco}
            options={ECO_FILTERS.map((f) => ({
              value: f,
              label: f === 'all' ? s.all : f === 'inti' ? ECOSYSTEMS.inti.name : ECOSYSTEMS[f].name.replace('GAMADA ', ''),
              eco: f === 'all' ? undefined : f,
            }))}
            value={eco}
            onChange={(v) => set({ eco: v })}
          />
          <FilterGroup
            label={s.filterTime}
            options={[{ value: 'all' as TimeFilter, label: s.all }, ...TIMES.map((m) => ({ value: m as TimeFilter, label: fill(s.minutes, { n: m }) }))]}
            value={time}
            onChange={(v) => set({ time: v })}
          />
        </div>

        <p className="eco-results" aria-live="polite">
          {fill(s.results, { n: shown.length })}
        </p>
        {preview.enabled && P ? <p className="es-lab-hint">{P.lab.previewHint}</p> : null}
        </div>

        {shown.length > 0 ? (
          <ul className="eco-grid eco-lab-grid">
            {shown.map((it) => (
              <Card key={it.key} as="li" className="eco-lab-card es-lab-card">
                <div className="eco-lab-in" data-eco={it.group} {...preview.bind(it.slug)}>
                  <LabArt
                    slug={it.slug}
                    icon={it.icon}
                    eco={it.group}
                    mounted={preview.mounted.includes(it.slug)}
                    playing={preview.hovered === it.slug}
                    label={P?.lab.preview ?? ''}
                  />
                  <div className="eco-pcard-top">
                    <span className="eco-pcard-icon">
                      <Icon name={it.icon} size={22} />
                    </span>
                    <span className="eco-lab-time">
                      <Icon name="clock" size={14} />
                      {fill(s.tryTime, { n: it.minutes })}
                    </span>
                  </div>
                  <h2 className="eco-lab-name">{it.name}</h2>
                  <p className="eco-pcard-desc">{it.desc}</p>
                  {it.tagline ? <p className="eco-pcard-tag">{it.tagline}</p> : null}
                  <div className="eco-lab-meta">
                    <EcoBadge eco={it.group} />
                    <span className="eco-status is-live">{s.statusLive}</span>
                  </div>
                  <div className="eco-lab-actions">
                    <AppLink to={it.to} className="eco-lab-cta" aria-label={`${it.cta}: ${it.name}`}>
                      {it.cta}
                      <Arrow />
                    </AppLink>
                    <AppLink to={it.more.to} className="eco-lab-more" aria-label={it.more.label}>
                      {c.productPage}
                    </AppLink>
                  </div>
                </div>
              </Card>
            ))}
          </ul>
        ) : (
          <div className="eco-empty">
            <p>{s.empty}</p>
            <button type="button" className="btn btn--ghost" onClick={() => set(NO_FILTERS)}>
              <span className="btn-label">{s.reset}</span>
            </button>
          </div>
        )}
      </div>
    </PageShell>
  )
}

function FilterGroup<V extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: V; label: string; eco?: EcoOrInti }[]
  value: V
  onChange: (v: V) => void
}) {
  return (
    <div className="eco-fgroup" role="group" aria-label={label}>
      <span className="eco-flabel" aria-hidden="true">
        {label}
      </span>
      <div className="eco-fopts">
        {options.map((o) => (
          <button key={String(o.value)} type="button" className="eco-fbtn" aria-pressed={value === o.value} onClick={() => onChange(o.value)} data-eco={o.eco}>
            {o.eco ? <span className="eco-badge-dot" aria-hidden="true" /> : null}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Hover / focus preview state: `hovered` = the card playing now, `mounted` = minis kept mounted (LRU, newest last,
 * at most ECO_SITE.mini.maxMounted). Only for a fine pointer that can hover (desktop); touch keeps static art.
 */
function usePreview() {
  const enabled = useMedia('(hover: hover) and (pointer: fine)')
  const [hovered, setHovered] = useState<ProductSlug | null>(null)
  const [mounted, setMounted] = useState<ProductSlug[]>([])
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const start = (slug: ProductSlug) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setHovered(slug)
      setMounted((m) => [...m.filter((x) => x !== slug), slug].slice(-ECO_SITE.mini.maxMounted))
    }, ECO_SITE.mini.previewDelayMs)
  }
  const stop = (slug: ProductSlug) => {
    window.clearTimeout(timer.current)
    setHovered((h) => (h === slug ? null : h))
  }
  const bind = (slug: ProductSlug | null) =>
    !enabled || !slug
      ? {}
      : {
          onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && start(slug),
          onPointerLeave: (e: React.PointerEvent) => {
            const el = e.currentTarget as HTMLElement
            if (!el.contains(document.activeElement)) stop(slug)
          },
          onFocus: () => start(slug),
          onBlur: (e: React.FocusEvent) => {
            if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) stop(slug)
          },
        }
  return { enabled, hovered, mounted, bind }
}

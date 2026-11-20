/**
 * demos/radar-isu/Stream.tsx — the live mention stream (spec P4 "Kolom kiri"): fictional outlets and accounts, newest
 * first, the channel type (own glyph + name, never a logo), sentiment badge, topic, reach, hoax / suspicious-narrative
 * tags. An ordinary citizen's handle is masked (spec §7.3). New rows slide in with the kit highlight; one polite live
 * region announces the newest mention. Each row can be sent to the AI analyst ("Nilai dengan AI").
 * The exact platform of a simulated mention comes from the source layer (sources.ts platformOf), which is loaded on
 * the visitor's first interaction (never in the first-load chunk); until then a row names its kind (Berita / Medsos /
 * Forum), which the platform refines.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button, Icon, IconButton, Segmented, EmptyState, animatePose, flashNewRow, motionMode } from '../../demo-kit/ui'
import type { Mention, Platform } from '../../demo-kit/world'
import { GlyphSvg } from '../../demo-kit/sources/glyphs'
import { PLATFORM_LABEL, displayPublisher, maskHandle } from '../../demo-kit/sources/platforms'
import { loadSources } from './model'
import { publisherKindOf } from './publisher'
import { clockWib, compact } from '../../demo-kit/viz/format'
import { fill, topicName, useStr, type Strings } from './strings'

export type StreamFilter = 'all' | 'berita' | 'sosmed' | 'neg'

/** rows a phone shows before "Show more" */
const PHONE_ROWS = 6

/**
 * The publisher as it may be shown: citizens' accounts masked (spec §7.3), outlets and community accounts in full.
 * Same rule as the source layer (`publisherKindOf` in publisher.ts), so no account is masked in one view only.
 */
export function shownPublisher(m: Pick<Mention, 'outlet' | 'rumor' | 'kind' | 'publisherKind'>): string {
  return displayPublisher(m.outlet, publisherKindOf(m))
}

/** sources.ts platformOf: the channel type of a simulated mention (deterministic from the seed) */
export type PlatformOf = (m: Mention, seed: number) => Platform
let platformFn: PlatformOf | null = null
const WAKE = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const
/**
 * The source layer's platformOf once loaded (null before). It loads on the visitor's first interaction with the page
 * (or at once when an earlier screen already loaded it), so the first-load chunk carries none of the source layer.
 */
export function usePlatformOf(): PlatformOf | null {
  const [fn, setFn] = useState<PlatformOf | null>(() => platformFn)
  useEffect(() => {
    if (fn) return
    let alive = true
    const off = () => {
      for (const e of WAKE) window.removeEventListener(e, go, true)
    }
    function go() {
      off()
      void loadSources().then(
        (mod) => {
          platformFn = mod.platformOf
          if (alive) setFn(() => mod.platformOf)
        },
        () => undefined,
      )
    }
    for (const e of WAKE) window.addEventListener(e, go, { capture: true, passive: true })
    return () => {
      alive = false
      off()
    }
  }, [fn])
  return fn
}

/** the platform shown for a mention: exact once the source layer is loaded, else what its kind tells (null: social) */
export function shownPlatform(m: Mention, seed: number, pf: PlatformOf | null): Platform | null {
  if (pf) return pf(m, seed)
  return m.platform ?? (m.kind === 'berita' ? 'news' : m.kind === 'forum' ? 'forum' : null)
}
/** a channel for display: a platform (own glyph + name), or "Medsos" while the exact social platform is not known */
export interface Channel {
  key: Platform | 'sosmed'
  label: string
  glyph: ReactNode
}
export function channel(p: Platform | null, t: Strings, lang: 'id' | 'en', size = 14): Channel {
  if (p) return { key: p, label: PLATFORM_LABEL[p][lang], glyph: <GlyphSvg platform={p} size={size} /> }
  return { key: 'sosmed', label: t.kindSosmed, glyph: <Icon name="chat" size={size} /> }
}

const Row = memo(function Row({ m, platform, t, lang, onAssess, tab }: { m: Mention; platform: Platform | null; t: Strings; lang: 'id' | 'en'; onAssess: (m: Mention) => void; tab: boolean }) {
  const chan = channel(platform, t, lang)
  const kind = chan.label
  const pub = shownPublisher(m)
  // the rumour's own posts are flagged; the positive posts that answer it (same hoaxId, no rumour key) are not
  const flagged = !!m.rumor
  const related = !m.rumor && !!m.hoaxId
  return (
    <li className={`dk-ri-m is-${m.sentiment}${flagged ? ' is-flag' : ''}`} data-id={m.id}>
      <div className="dk-ri-m-top">
        <span className="dk-ri-m-kind" data-platform={chan.key} aria-hidden="true">
          {chan.glyph}
        </span>
        <span className="dk-ri-m-pf">{kind}</span>
        <span className="dk-ri-m-outlet">{pub}</span>
        {/* a social post is shown under its account only; a forum post names its (masked) author ("oleh @x") */}
        {m.kind === 'forum' && m.author !== m.outlet && <span className="dk-ri-m-author">{fill(t.byAuthor, { a: maskHandle(m.author) })}</span>}
        <time className="dk-ri-m-time dk-num">{clockWib(m.at, lang)}</time>
      </div>
      <p className="dk-ri-m-text">{m.text[lang]}</p>
      <div className="dk-ri-m-foot">
        <span className={`dk-ri-sent is-${m.sentiment}`}>
          <i aria-hidden="true" />
          {t[m.sentiment]}
        </span>
        <span className="dk-ri-m-topic">#{topicName(m.topic, lang)}</span>
        <span className="dk-ri-m-reach dk-num">{fill(t.reach, { n: compact(m.reach, lang) })}</span>
        {flagged && <span className="dk-ri-flag">{m.hoaxId ? t.hoaxTag : t.rumorTag}</span>}
        {related && <span className="dk-ri-flag is-related">{t.clarTag}</span>}
        <IconButton icon="spark" size="sm" variant="quiet" label={`${t.assess}: ${pub}`} className="dk-ri-m-ai" tabIndex={tab ? 0 : -1} onClick={() => onAssess(m)} />
      </div>
    </li>
  )
})

/** the filter lives here, so switching it re-renders only the stream (not the charts beside it) */
export const Stream = memo(function Stream({
  items,
  seed,
  platformOf,
  initialFilter,
  onAssess,
  compact,
}: {
  items: Mention[]
  /** world seed: the channel type of a simulated mention is derived from it (sources.ts platformOf) */
  seed: number
  /** the source layer's platformOf once loaded (usePlatformOf); null: rows name their kind */
  platformOf: PlatformOf | null
  initialFilter: StreamFilter
  onAssess: (m: Mention) => void
  /** phones: natural height (no scroll box inside the scrolling page), the newest rows + "Show more" */
  compact?: boolean
}) {
  const { t, lang } = useStr()
  const [filter, onFilter] = useState<StreamFilter>(initialFilter)
  const [shown, setShown] = useState(PHONE_ROWS)
  const all = useMemo(
    () => items.filter((m) => (filter === 'all' ? true : filter === 'neg' ? m.sentiment === 'negatif' : filter === 'berita' ? m.kind === 'berita' : m.kind !== 'berita')),
    [items, filter],
  )
  const list = useMemo(() => (compact ? all.slice(0, shown) : all), [all, compact, shown])
  const ul = useRef<HTMLUListElement>(null)
  const seen = useRef<Set<string> | null>(null)
  const [said, setSaid] = useState('')
  // a language switch must not leave the previous language in the live region
  useEffect(() => setSaid(''), [lang])

  /* one tab stop for the whole list (roving tabindex): ↑/↓/Home/End move between the rows' "assess" buttons */
  const [active, setActive] = useState<string | null>(null)
  const activeId = active && list.some((m) => m.id === active) ? active : (list[0]?.id ?? null)
  const onKey = useCallback((e: KeyboardEvent<HTMLUListElement>) => {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(e.key)) return
    const btns = [...(ul.current?.querySelectorAll<HTMLButtonElement>('.dk-ri-m-ai') ?? [])]
    const i = btns.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0 || !btns.length) return
    e.preventDefault()
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : Math.max(0, Math.min(btns.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
    const next = btns[j]
    if (!next) return
    const id = next.closest<HTMLElement>('[data-id]')?.dataset.id
    if (id) setActive(id)
    next.focus()
  }, [])
  const onFocusIn = useCallback((e: FocusEvent<HTMLUListElement>) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id
    if (id) setActive(id)
  }, [])

  // slide + highlight rows that were not there before (not on first paint, not when the filter changes)
  const lastFilter = useRef(filter)
  useLayoutEffect(() => {
    const ids = new Set(list.map((m) => m.id))
    const prev = seen.current
    const refilter = lastFilter.current !== filter
    lastFilter.current = filter
    seen.current = ids
    if (!prev) {
      // first paint: the newest rows settle in from the top, one after another (full motion only; write-only)
      if (motionMode() !== 'full') return
      const els = [...(ul.current?.querySelectorAll<HTMLElement>(':scope > li') ?? [])].slice(0, 5)
      if (!els.length) return
      const tw = animatePose(els, { y: -10, opacity: 0 }, { y: 0, opacity: 1 }, { duration: 0.42, stagger: 0.07, delay: 0.15, ease: 'power2.out' })
      return () => tw.kill()
    }
    if (refilter) return
    const fresh = list.filter((m) => !prev.has(m.id))
    if (!fresh.length) return
    const kills: (() => void)[] = []
    // one or two new rows slide in; a bulk insert (a clock jump's backfill, the burst) only flashes in place, so the
    // list never shows a band of still-transparent rows above the old ones
    const slide = fresh.length <= 2
    for (const m of fresh.slice(0, 6)) {
      const el = ul.current?.querySelector<HTMLElement>(`[data-id="${m.id}"]`)
      if (el) kills.push(flashNewRow(el, { slide }))
    }
    const top = fresh[0]
    if (top)
      setSaid(
        fill(t.newMention, {
          o: shownPublisher(top),
          s: t[top.sentiment].toLowerCase(),
        }),
      )
    return () => {
      // let the running highlight finish; only drop references
      kills.length = 0
    }
  }, [list, filter, t])

  return (
    <section className="dk-ri-stream" aria-labelledby="dk-ri-stream-h">
      <header className="dk-ri-sec-h">
        <h3 id="dk-ri-stream-h" className="dk-ri-sec-t">
          {t.streamTitle}
          <span className="dk-ri-sec-meta">{t.streamMeta}</span>
        </h3>
      </header>
      <Segmented<StreamFilter>
        size="sm"
        label={t.filterLabel}
        value={filter}
        onChange={onFilter}
        options={[
          { value: 'all', label: t.fAll },
          { value: 'berita', label: t.fNews },
          { value: 'sosmed', label: t.fSocial },
          { value: 'neg', label: t.fNeg },
        ]}
        className="dk-ri-filter"
      />
      <p className="dk-sr" aria-live="polite">
        {said}
      </p>
      {list.length ? (
        <>
          <p id="dk-ri-stream-keys" className="dk-sr">
            {t.streamKeys}
          </p>
          <ul ref={ul} className={`dk-ri-mlist${compact ? ' is-plain' : ''}`} aria-describedby="dk-ri-stream-keys" onKeyDown={onKey} onFocus={onFocusIn}>
            {list.map((m) => (
              <Row key={m.id} m={m} platform={shownPlatform(m, seed, platformOf)} t={t} lang={lang} onAssess={onAssess} tab={m.id === activeId} />
            ))}
          </ul>
          {compact && all.length > list.length && (
            <Button size="sm" variant="ghost" icon="plus" className="dk-ri-more" onClick={() => setShown((n) => n + PHONE_ROWS)}>
              {fill(t.showMore, { n: Math.min(PHONE_ROWS, all.length - list.length) })}
            </Button>
          )}
        </>
      ) : (
        <EmptyState compact art="inbox" title={t.streamEmpty} action={{ label: t.streamEmptyCta, onClick: () => onFilter('all') }} />
      )}
    </section>
  )
})

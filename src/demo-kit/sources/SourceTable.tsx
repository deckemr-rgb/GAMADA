/**
 * demo-kit/sources/SourceTable.tsx — "Siapa yang memberitakan": every source of a story / hoax alert with its
 * platform glyph, publisher (citizen handles masked), title or excerpt, time, engagement, reach, an "Unggahan pertama"
 * badge and "Buka sumber" (opens the in-demo preview, never a real site). Platform filter chips (with counts) and the
 * sort newest / largest reach use the pure `sortRows` rule, so the report and the exports list sources in the same
 * order. A real <table> with explicit roles; in a narrow container (phone) every row is drawn as a card, the column
 * names printed beside the values.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button } from '../ui'
import { enterPanel } from '../ui/motion'
import { clockWib, compact } from '../viz/format'
import type { Platform, Sentiment } from '../world/types'
import { GlyphSvg } from './glyphs'
import { PlatformGlyph } from './PlatformGlyph'
import { PLATFORMS, PLATFORM_LABEL, displayPublisher } from './platforms'
import { durationText, platformsOf, sortRows, type SourceRow, type SourceSort } from './rows'
import { fillStr, metricUnit, useSourceStr, type SourceStrings } from './strings'
import type { SourceTableProps } from './types'
import './sources.css'

const SENT_KEY: Record<Sentiment, 'sentNeg' | 'sentNeu' | 'sentPos'> = { negatif: 'sentNeg', netral: 'sentNeu', positif: 'sentPos' }

function Engagement({ r, t, lang }: { r: SourceRow; t: SourceStrings; lang: 'id' | 'en' }) {
  const e = r.engagement
  if (!e) return <span aria-hidden="true">–</span>
  const aria = fillStr(t.engagementAria, { v: compact(e.views, lang), l: compact(e.likes, lang), c: compact(e.comments, lang), s: compact(e.shares, lang) })
  return (
    <span className="dk-src-eng">
      <span className="dk-sr">{aria}</span>
      <span aria-hidden="true">
        <b>{compact(e.views, lang)}</b> {metricUnit(t, 'views', e.views)}
      </span>
      <span aria-hidden="true">
        {compact(e.likes, lang)} {metricUnit(t, 'likes', e.likes)} · {compact(e.comments, lang)} {metricUnit(t, 'comments', e.comments)}
      </span>
      <span aria-hidden="true">
        {compact(e.shares, lang)} {metricUnit(t, 'shares', e.shares)}
      </span>
    </span>
  )
}

export function SourceTable({ rows, caption, captionKind = 'story', now, onOpen, initialPlatform = 'all', initialSort = 'newest', limit = 8, idPrefix = 'src', dataBadge, className }: SourceTableProps) {
  const { t, lang } = useSourceStr()
  const [platform, setPlatform] = useState<Platform | 'all'>(initialPlatform)
  const [sort, setSort] = useState<SourceSort>(initialSort)
  const [more, setMore] = useState(false)
  const visible = useMemo(() => rows.filter((r) => r.at <= now), [rows, now])
  const present = useMemo(() => platformsOf(visible, PLATFORMS), [visible])
  const counts = useMemo(() => {
    const c = new Map<Platform, number>()
    for (const r of visible) c.set(r.platform, (c.get(r.platform) ?? 0) + 1)
    return c
  }, [visible])
  // a filter on a platform that has no source (any more) falls back to all
  const pf = platform !== 'all' && !counts.has(platform) ? 'all' : platform
  const list = useMemo(() => sortRows(visible, sort, pf), [visible, sort, pf])
  const shown = more ? list : list.slice(0, limit)
  const body = useRef<HTMLTableSectionElement>(null)
  // a new filter / sort: the rows settle in (transform + opacity only, write-only kit tween)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = body.current
    if (!el) return
    const tw = enterPanel(el, { y: 4 })
    return () => tw?.kill()
  }, [pf, sort])
  const masked = visible.some((r) => r.publisherKind === 'warga')
  return (
    <section className={`dk-src-table${className ? ` ${className}` : ''}`} data-testid={`${idPrefix}-table`} aria-labelledby={`${idPrefix}-title`}>
      <header className="dk-src-head">
        <h3 id={`${idPrefix}-title`} className="dk-src-title">
          {t.tableTitle}
        </h3>
        <Badge>{dataBadge ?? (visible.some((r) => r.origin === 'live') ? fillStr(t.liveBadge, { t: clockWib(now, lang) }) : t.simBadge)}</Badge>
      </header>
      <div className="dk-src-tools">
        <div className="dk-src-chips" role="group" aria-label={t.filterPlatform}>
          <button type="button" className="dk-src-chip" aria-pressed={pf === 'all'} data-filter="all" onClick={() => setPlatform('all')}>
            {t.filterAll} <span className="dk-num">{visible.length}</span>
          </button>
          {present.map((p) => (
            <button key={p} type="button" className="dk-src-chip" aria-pressed={pf === p} data-filter={p} onClick={() => setPlatform(pf === p ? 'all' : p)}>
              <GlyphSvg platform={p} size={14} />
              {PLATFORM_LABEL[p][lang]} <span className="dk-num">{counts.get(p) ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="dk-src-chips" role="group" aria-label={t.sortLabel}>
          {(['newest', 'biggest'] as const).map((s) => (
            <button key={s} type="button" className="dk-src-chip is-sort" aria-pressed={sort === s} data-sort={s} onClick={() => setSort(s)}>
              {s === 'newest' ? t.sortNewest : t.sortBiggest}
            </button>
          ))}
        </div>
      </div>
      <p className="dk-sr" aria-live="polite">
        {fillStr(t.tableShown, { n: shown.length, m: list.length })}
      </p>
      {shown.length === 0 ? (
        <p className="dk-src-empty">{t.emptySources}</p>
      ) : (
        <div className="dk-src-scroll">
          <table className="dk-src-grid is-sources" role="table">
            <caption className="dk-src-cap">{fillStr(captionKind === 'plain' ? t.tableCaptionPlain : t.tableCaption, { c: caption, n: list.length })}</caption>
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">
                  {t.colSource}
                </th>
                <th role="columnheader" scope="col">
                  {t.colTitle}
                </th>
                <th role="columnheader" scope="col">
                  {t.colTime}
                </th>
                <th role="columnheader" scope="col">
                  {t.colEngagement} · {t.colReach}
                </th>
                <th role="columnheader" scope="col">
                  <span className="dk-sr">{t.colAction}</span>
                </th>
              </tr>
            </thead>
            <tbody ref={body} role="rowgroup">
              {shown.map((r) => {
                const pub = displayPublisher(r.publisher, r.publisherKind)
                const dur = r.thumbnail?.kind === 'video' && r.thumbnail.durationSec ? durationText(r.thumbnail.durationSec) : null
                return (
                  <tr key={r.id} role="row" data-id={r.id} data-platform={r.platform} data-first={r.firstPost ? 'true' : undefined} data-follow-up={r.followUp ? 'true' : undefined} data-testid={`${idPrefix}-row`} className={r.firstPost ? 'is-first' : undefined}>
                    <td role="cell" className="is-src">
                      <PlatformGlyph platform={r.platform} />
                      <span className="dk-src-pub">
                        <span className="dk-sr">{t.colPublisher}: </span>
                        {pub}
                      </span>
                      {r.firstPost && (
                        <span className="dk-src-first" title={t.firstPostNote}>
                          <Badge tone="warn">{t.firstPost}</Badge>
                        </span>
                      )}
                      {r.followUp && (
                        <span className="dk-src-first" title={t.followUpNote} data-testid={`${idPrefix}-followup`}>
                          <Badge>{t.followUp}</Badge>
                          <span className="dk-sr">: {t.followUpNote}</span>
                        </span>
                      )}
                    </td>
                    <td role="cell" className="is-text">
                      {r.title && <span className="dk-src-row-title">{r.title[lang]}</span>}
                      {(!r.title || r.title[lang] !== r.excerpt[lang]) && r.excerpt[lang] && <span className="dk-src-row-ex">{r.excerpt[lang]}</span>}
                      <span className="dk-src-row-meta">
                        {r.sentiment && (
                          <span className={`dk-src-sent is-${r.sentiment}`}>
                            <i aria-hidden="true" />
                            <span className="dk-sr">{t.sentLabel}: </span>
                            {t[SENT_KEY[r.sentiment]]}
                          </span>
                        )}
                        {dur && <span className="dk-src-dur dk-num">{fillStr(t.duration, { d: dur })}</span>}
                      </span>
                    </td>
                    <td role="cell" className="dk-num is-time">
                      <time dateTime={r.publishedAt}>{clockWib(r.at, lang)}</time>
                    </td>
                    <td role="cell" className="dk-num is-eng">
                      <Engagement r={r} t={t} lang={lang} />
                      <span className="dk-src-reach">{fillStr(t.reachShort, { n: compact(r.reach, lang) })}</span>
                    </td>
                    <td role="cell" className="is-act">
                      {r.url ? (
                        <Button size="sm" variant="ghost" icon="eye" onClick={() => onOpen(r)} aria-label={fillStr(t.openSourceOf, { p: pub })} data-testid={`${idPrefix}-open`}>
                          {t.openSource}
                        </Button>
                      ) : (
                        <span aria-hidden="true">–</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.length > limit && (
        <Button size="sm" variant="quiet" icon={more ? undefined : 'plus'} onClick={() => setMore((v) => !v)} className="dk-src-more">
          {more ? t.showLess : fillStr(t.showMore, { n: list.length - limit })}
        </Button>
      )}
      {masked && <p className="dk-src-note">{t.maskedNote}</p>}
    </section>
  )
}

export default SourceTable

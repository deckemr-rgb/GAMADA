/**
 * demo-kit/sources/PlatformBreakdown.tsx — volume and sentiment per channel type: the kit Donut for the share of
 * volume (the five largest platforms plus "Lainnya") and one stacked bar per platform (negative / neutral /
 * positive, width = volume relative to the largest), with count and reach. With `onPick` every row is a button
 * that filters the source table to that platform.
 */
import { useEffect, useId, useMemo, useRef } from 'react'
import { Badge } from '../ui'
import { enterPanel } from '../ui/motion'
import { Donut, type DonutDatum } from '../viz'
import { compact } from '../viz/format'
import { PLATFORM_COLOR, SENT_COLOR } from './colors'
import { PlatformGlyph } from './PlatformGlyph'
import { PLATFORM_LABEL } from './platforms'
import { fillStr, useSourceStr } from './strings'
import type { PlatformBreakdownProps } from './types'
import './sources.css'

export function PlatformBreakdown({ slices, title, onPick, dataBadge, className }: PlatformBreakdownProps) {
  const { t, lang } = useSourceStr()
  const sorted = useMemo(() => [...slices].filter((s) => s.count > 0).sort((a, b) => b.count - a.count), [slices])
  const total = sorted.reduce((n, s) => n + s.count, 0)
  const max = Math.max(1, ...sorted.map((s) => s.count))
  const donut = useMemo<DonutDatum[]>(() => {
    const top = sorted.slice(0, 5).map((s) => ({ id: s.platform, label: PLATFORM_LABEL[s.platform][lang], value: s.count, color: PLATFORM_COLOR[s.platform] }))
    const rest = sorted.slice(5).reduce((n, s) => n + s.count, 0)
    return rest ? [...top, { id: 'other', label: t.donutOther, value: rest, color: '#6f6898' }] : top
  }, [sorted, lang, t.donutOther])
  const list = useRef<HTMLUListElement>(null)
  const capId = useId()
  useEffect(() => {
    const el = list.current
    if (!el) return
    const tw = enterPanel(el, { y: 6 })
    return () => tw?.kill()
  }, [])
  return (
    <section className={`dk-src-break${className ? ` ${className}` : ''}`} data-testid="src-breakdown">
      <header className="dk-src-head">
        <div>
          <h3 className="dk-src-title">{title ?? t.breakdownTitle}</h3>
          <p className="dk-src-cap">{fillStr(t.breakdownTotal, {
              n: total.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB'),
              p: sorted.length,
              posts: lang === 'id' ? 'unggahan' : total === 1 ? 'post' : 'posts',
              platforms: lang === 'id' || sorted.length === 1 ? 'platform' : 'platforms',
            })}</p>
        </div>
        <Badge tone={dataBadge ? 'accent' : 'neutral'}>{dataBadge ?? t.simBadge}</Badge>
      </header>
      {total === 0 ? (
        <p className="dk-src-empty">{t.emptySources}</p>
      ) : (
        <div className="dk-src-break-body">
          <Donut bare title={t.donutTitle} data={donut} size={128} source={dataBadge ?? t.simBadge} center={{ value: total.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB'), label: t.colPosts }} className="dk-src-donut" />
          <div className="dk-src-break-bars">
            <p className="dk-src-cap" id={capId}>
              {t.breakdownCaption}
            </p>
            <ul ref={list} className="dk-src-break-list" aria-labelledby={capId}>
              {sorted.map((s) => {
                const name = PLATFORM_LABEL[s.platform][lang]
                const row = fillStr(t.breakdownRow, { p: name, n: s.count, neg: s.neg, neu: s.neu, pos: s.pos })
                const inner = (
                  <>
                    <PlatformGlyph platform={s.platform} />
                    <span className="dk-src-bar-wrap" aria-hidden="true">
                      <span className="dk-src-bar" style={{ width: `${Math.max(4, (s.count / max) * 100)}%` }}>
                        {s.neg > 0 && <span style={{ flexGrow: s.neg, background: SENT_COLOR.neg }} />}
                        {s.neu > 0 && <span style={{ flexGrow: s.neu, background: SENT_COLOR.neu }} />}
                        {s.pos > 0 && <span style={{ flexGrow: s.pos, background: SENT_COLOR.pos }} />}
                      </span>
                    </span>
                    <span className="dk-num dk-src-break-n" aria-hidden="true">
                      {s.count}
                      <small>{fillStr(t.reachShort, { n: compact(s.reach, lang) })}</small>
                    </span>
                  </>
                )
                return (
                  <li key={s.platform} data-platform={s.platform}>
                    {onPick ? (
                      <button type="button" className="dk-src-break-row" onClick={() => onPick(s.platform)} aria-label={fillStr(t.breakdownPick, { row, p: name })} data-testid="src-breakdown-pick">
                        {inner}
                      </button>
                    ) : (
                      <div className="dk-src-break-row" role="group" aria-label={row}>
                        {inner}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="dk-src-legend" aria-hidden="true">
              <span>
                <i style={{ background: SENT_COLOR.neg }} /> {t.sentNeg}
              </span>
              <span>
                <i style={{ background: SENT_COLOR.neu }} /> {t.sentNeu}
              </span>
              <span>
                <i style={{ background: SENT_COLOR.pos }} /> {t.sentPos}
              </span>
            </p>
          </div>
        </div>
      )}
    </section>
  )
}

export default PlatformBreakdown

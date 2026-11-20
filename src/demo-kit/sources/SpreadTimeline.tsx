/**
 * demo-kit/sources/SpreadTimeline.tsx — the spread of a story on one time axis: posts per hour stacked per channel
 * type (bars), the cumulative sentiment index (line, −100…100) and the narrative steps claim → spread →
 * counter-evidence → fact check → clarification → sentiment recovery (markers on the axis + an ordered list that also
 * names the steps that have not happened yet). Only buckets / steps / points up to `now` are drawn. The chart is
 * decorative for screen readers; a hidden table carries the same numbers.
 */
import { useEffect, useMemo, useRef } from 'react'
import { enterPanel } from '../ui/motion'
import { clockWib } from '../viz/format'
import type { EvidenceStepKind, Platform } from '../world/types'
import { PLATFORM_COLOR, SENT_COLOR } from './colors'
import { GlyphSvg } from './glyphs'
import { PLATFORMS, PLATFORM_LABEL } from './platforms'
import { fillStr, STEP_LABEL, useSourceStr } from './strings'
import type { SpreadTimelineProps } from './types'
import './sources.css'

const ORDER: readonly EvidenceStepKind[] = ['klaim', 'sebaran', 'bukti', 'cek-fakta', 'klarifikasi', 'pemulihan']

export function SpreadTimeline({ buckets, steps = [], sentiment = [], now, className }: SpreadTimelineProps) {
  const { t, lang } = useSourceStr()
  const shown = useMemo(() => buckets.filter((b) => b.hour <= now), [buckets, now])
  const done = useMemo(() => steps.filter((s) => s.at <= now).sort((a, b) => a.at - b.at), [steps, now])
  const points = useMemo(() => sentiment.filter((p) => p.at <= now), [sentiment, now])
  // the axis: whole hours from the first bucket / step to the last one (a recovery after the last post extends it)
  const axis = useMemo(() => {
    const hs = [...shown.map((b) => b.hour), ...done.map((s) => Math.floor(s.at / 60) * 60)]
    if (!hs.length) return [] as number[]
    const h0 = Math.min(...hs)
    const h1 = Math.max(...hs)
    const out: number[] = []
    for (let h = h0; h <= h1; h += 60) out.push(h)
    return out
  }, [shown, done])
  const byHour = useMemo(() => new Map(shown.map((b) => [b.hour, b])), [shown])
  const present = useMemo(() => {
    const seen = new Set<Platform>()
    for (const b of shown) for (const p of Object.keys(b.byPlatform) as Platform[]) if ((b.byPlatform[p] ?? 0) > 0) seen.add(p)
    return PLATFORMS.filter((p) => seen.has(p))
  }, [shown])
  const max = Math.max(1, ...shown.map((b) => b.total))
  const peak = shown.reduce<(typeof shown)[number] | null>((a, b) => (!a || b.total > a.total ? b : a), null)
  const t0 = axis[0] ?? 0
  const span = Math.max(60, (axis.length || 1) * 60)
  const xOf = (at: number) => Math.max(0, Math.min(100, ((at - t0) / span) * 100))
  const line = points.length > 1 ? points.map((p) => `${xOf(p.at).toFixed(2)},${(((100 - p.value) / 200) * 100).toFixed(2)}`).join(' ') : ''
  const kinds = new Set(done.map((s) => s.kind))
  const plot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = plot.current
    if (!el) return
    const tw = enterPanel(el, { y: 8 })
    return () => tw?.kill()
  }, [])
  return (
    <section className={`dk-src-tl${className ? ` ${className}` : ''}`} data-testid="src-timeline">
      <header className="dk-src-head">
        <div>
          <h3 className="dk-src-title">{t.timelineTitle}</h3>
          <p className="dk-src-cap">{t.timelineCaption}</p>
        </div>
      </header>
      {axis.length === 0 ? (
        <p className="dk-src-empty">{t.timelineEmpty}</p>
      ) : (
        <>
          <p className="dk-src-tl-sum">{fillStr(t.timelineSummary, { n: peak?.total ?? 0, h: clockWib(peak?.hour ?? t0, lang), s: kinds.size })}</p>
          <div className="dk-src-tl-scroll">
            <div ref={plot} className="dk-src-tl-plot" style={{ minWidth: `${Math.max(260, axis.length * 30)}px` }} aria-hidden="true">
              <ol className="dk-src-tl-bars">
                {axis.map((h) => {
                  const b = byHour.get(h)
                  return (
                    <li key={h}>
                      <span className="dk-src-tl-col" style={{ height: `${((b?.total ?? 0) / max) * 100}%` }} title={`${clockWib(h, lang)} · ${b?.total ?? 0}`}>
                        {present.map((p) => {
                          const n = b?.byPlatform[p] ?? 0
                          return n ? <span key={p} style={{ flexGrow: n, background: PLATFORM_COLOR[p] }} /> : null
                        })}
                      </span>
                    </li>
                  )
                })}
              </ol>
              {line && (
                <svg className="dk-src-tl-line" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
                  <path d="M0 50 H100" className="is-zero" vectorEffect="non-scaling-stroke" />
                  <polyline points={line} fill="none" stroke={SENT_COLOR.pos} vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              <div className="dk-src-tl-marks">
                {done.map((s, i) => {
                  // steps at (nearly) the same minute sit side by side instead of on top of each other
                  const k = done.slice(0, i).filter((o) => Math.abs(o.at - s.at) * 100 < span * 3).length
                  return (
                    <span key={`${s.kind}-${s.at}-${i}`} className={`dk-src-tl-mark is-${s.kind}`} style={{ left: `calc(${xOf(s.at)}% + ${k * 17}px)` }} title={`${clockWib(s.at, lang)} · ${STEP_LABEL[s.kind][lang]}`}>
                      {ORDER.indexOf(s.kind) + 1}
                    </span>
                  )
                })}
              </div>
              <ol className="dk-src-tl-hours">
                {axis.map((h, i) => (
                  <li key={h} className="dk-num">
                    {axis.length <= 12 || i % 2 === 0 ? clockWib(h, lang) : ''}
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className="dk-src-legend" aria-hidden="true">
            {present.map((p) => (
              <span key={p}>
                <i style={{ background: PLATFORM_COLOR[p] }} />
                <GlyphSvg platform={p} size={12} /> {PLATFORM_LABEL[p][lang]}
              </span>
            ))}
            {line && (
              <span>
                <i className="is-line" style={{ background: SENT_COLOR.pos }} /> {t.timelineSentiment}
              </span>
            )}
          </div>
          <table className="dk-sr">
            <caption>{t.timelineCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{t.colHour}</th>
                <th scope="col">{t.colPosts}</th>
                <th scope="col">{t.colPlatform}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((b) => (
                <tr key={b.hour}>
                  <th scope="row">{clockWib(b.hour, lang)}</th>
                  <td>{b.total}</td>
                  <td>
                    {present
                      .filter((p) => (b.byPlatform[p] ?? 0) > 0)
                      .map((p) => `${PLATFORM_LABEL[p][lang]} ${b.byPlatform[p]}`)
                      .join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="dk-src-tl-steps-w">
        <h4 className="dk-src-sub">{t.timelineSteps}</h4>
        <ol className="dk-src-tl-steps" data-testid="src-timeline-steps">
          {ORDER.map((k, i) => {
            const s = done.filter((x) => x.kind === k)
            const last = s[s.length - 1]
            return (
              <li key={k} data-step={k} className={last ? 'is-done' : 'is-pending'}>
                <span className="dk-src-tl-n" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="dk-src-tl-k">{STEP_LABEL[k][lang]}</span>
                {last ? (
                  <>
                    <time className="dk-num">{clockWib(last.at, lang)}</time>
                    <span className="dk-src-tl-l">{last.label[lang]}</span>
                  </>
                ) : (
                  <span className="dk-src-tl-l is-muted">{t.stepPending}</span>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

export default SpreadTimeline

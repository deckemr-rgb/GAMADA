/**
 * demo-kit/sources/SourceHealthPanel.tsx — health of every collection source: status, latency, posts collected today
 * and the last update (clock + "n mnt lalu"). Replaces Radar Isu's made-up "dipindai N unggahan" counter: in the
 * simulation the counts are the posts on screen. The badge says "Data simulasi" or, for live rows, "Data live ·
 * diperbarui …". In a narrow container the rows become cards (sources.css).
 */
import { Badge } from '../ui'
import { clockWib } from '../viz/format'
import type { SourceHealth } from '../world/types'
import { PlatformGlyph } from './PlatformGlyph'
import { fillStr, HEALTH_LABEL, useSourceStr } from './strings'
import type { SourceHealthPanelProps } from './types'
import './sources.css'

const TONE: Record<SourceHealth, 'accent' | 'warn' | 'danger' | 'neutral'> = { ok: 'accent', lambat: 'warn', gangguan: 'danger', mati: 'danger', menunggu: 'neutral' }

export function SourceHealthPanel({ statuses, now, dataBadge, className }: SourceHealthPanelProps) {
  const { t, lang } = useSourceStr()
  const live = statuses.some((s) => s.origin === 'live')
  // a live row may carry its availability (radar-isu/live HealthRow): a source that is not live yet (belum live,
  // tidak tersedia, dimatikan) shows as 'mati' with its reason but is not counted as a disruption in the summary
  const notRunning = (s: (typeof statuses)[number]) => {
    const a = (s as { availability?: string }).availability
    return a !== undefined && a !== 'live-tanpa-key' && a !== 'live-dengan-key'
  }
  const n = (h: SourceHealth) => statuses.filter((s) => s.status === h && !notRunning(s)).length
  const fmtLatency = (ms: number) => (ms >= 10_000 ? fillStr(t.latencyS, { n: Math.round(ms / 1000) }) : fillStr(t.latencyMs, { n: ms.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB') }))
  const ago = (min: number | undefined) => {
    if (min == null) return ''
    const d = Math.max(0, Math.round(now - min))
    return d < 1 ? t.healthJustNow : fillStr(t.healthAgo, { n: d })
  }
  return (
    <section className={`dk-src-health${className ? ` ${className}` : ''}`} data-testid="src-health">
      <header className="dk-src-head">
        <div>
          <h3 className="dk-src-title">{t.healthTitle}</h3>
          <p className="dk-src-cap">{fillStr(t.healthSummary, { ok: n('ok'), slow: n('lambat'), bad: n('gangguan') + n('mati') })}</p>
        </div>
        <Badge tone={live || dataBadge ? 'accent' : 'neutral'}>{dataBadge ?? (live ? fillStr(t.liveBadge, { t: clockWib(now, lang) }) : t.simBadge)}</Badge>
      </header>
      <div className="dk-src-scroll">
        <table className="dk-src-grid is-health" role="table">
          <caption className="dk-sr">{t.healthCaption}</caption>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">
                {t.colSource}
              </th>
              <th role="columnheader" scope="col">
                {t.colStatus}
              </th>
              <th role="columnheader" scope="col" className="is-num">
                {t.colLatency}
              </th>
              <th role="columnheader" scope="col" className="is-num">
                {t.colCount}
              </th>
              <th role="columnheader" scope="col">
                {t.colUpdated}
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {statuses.map((s) => (
              <tr key={s.id} role="row" data-status={s.status} data-platform={s.platform} data-testid="src-health-row">
                <td role="cell" data-label={t.colSource}>
                  <PlatformGlyph platform={s.platform} />
                </td>
                <td role="cell" data-label={t.colStatus}>
                  <Badge tone={TONE[s.status]}>{HEALTH_LABEL[s.status][lang]}</Badge>
                  {s.error && <span className="dk-src-err">{s.error[lang]}</span>}
                </td>
                <td role="cell" data-label={t.colLatency} className="dk-num is-num">
                  {fmtLatency(s.latencyMs)}
                  {s.typicalMs != null && s.status !== 'gangguan' && s.status !== 'mati' && s.status !== 'menunggu' && <span className="dk-src-ago"> ({fillStr(t.latencyTypical, { n: fmtLatency(s.typicalMs) })})</span>}
                </td>
                <td role="cell" data-label={t.colCount} className="dk-num is-num">
                  {s.count.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB')}
                </td>
                <td role="cell" data-label={t.colUpdated} className="dk-num">
                  <time dateTime={s.lastUpdated}>{s.lastUpdatedMin != null ? clockWib(s.lastUpdatedMin, lang) : s.lastUpdated.slice(11, 16)}</time>
                  {s.lastUpdatedMin != null && <span className="dk-src-ago"> · {ago(s.lastUpdatedMin)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {statuses.some((s) => s.typicalMs != null) && <p className="dk-src-note">{t.healthRule}</p>}
      {!live && <p className="dk-src-note">{t.healthNote}</p>}
    </section>
  )
}

export default SourceHealthPanel

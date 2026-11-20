/**
 * demo-kit/sources/FactCheckPanel.tsx — fact checks matched to a narrative (fictional organisations in the
 * simulation, labelled as such) with their verdict, plus the human review state. The panel never calls anything
 * "hoaks" by itself (spec §7.3): the badge says "Perlu verifikasi" until the Comms Office has reviewed it, and the
 * rule is printed under the list. "Buka hasil cek fakta" opens the in-demo preview, never a real site.
 */
import { useEffect, useRef } from 'react'
import { Badge, Button } from '../ui'
import { dropChips } from '../ui/motion'
import { clockWib } from '../viz/format'
import type { FactVerdict } from '../world/types'
import { GlyphSvg } from './glyphs'
import { fillStr, useSourceStr, VERDICT_LABEL } from './strings'
import type { FactCheckPanelProps } from './types'
import './sources.css'

const VERDICT_TONE: Record<FactVerdict, 'accent' | 'warn' | 'danger' | 'neutral'> = {
  salah: 'danger',
  menyesatkan: 'warn',
  'sebagian-benar': 'warn',
  benar: 'accent',
  'belum-terbukti': 'neutral',
}

export function FactCheckPanel({ checks, reviewStatus, now, onOpen, noClaim = false, className }: FactCheckPanelProps) {
  const { t, lang } = useSourceStr()
  const shown = checks.filter((c) => c.at <= now).sort((a, b) => a.at - b.at)
  const reviewed = reviewStatus === 'ditinjau-humas'
  const list = useRef<HTMLUListElement>(null)
  const n = shown.length
  // a newly published fact check drops in (also when the world clock brings it while the panel is open)
  const seen = useRef(n)
  useEffect(() => {
    const el = list.current
    if (!el || n <= seen.current) {
      seen.current = n
      return
    }
    const fresh = [...el.children].slice(seen.current)
    seen.current = n
    return dropChips(fresh)
  }, [n])
  return (
    <section className={`dk-src-fact${className ? ` ${className}` : ''}`} data-testid="src-factcheck" data-review={reviewStatus}>
      <header className="dk-src-head">
        <h3 className="dk-src-title">
          <GlyphSvg platform="cek-fakta" size={16} /> {t.factTitle}
        </h3>
        {/* a story without a claim needs no verification: a neutral badge, never "Perlu verifikasi" */}
        {noClaim ? <Badge>{t.noClaim}</Badge> : <Badge tone={reviewed ? 'accent' : 'warn'}>{reviewed ? t.reviewDone : t.reviewPending}</Badge>}
      </header>
      {shown.length === 0 ? (
        <p className="dk-src-empty">{noClaim ? t.factNoneTopic : checks.length ? t.factPending : t.factNone}</p>
      ) : (
        <ul ref={list} className="dk-src-fact-list">
          {shown.map((c) => (
            <li key={c.id} data-verdict={c.verdict} data-testid="src-factcheck-item">
              <div className="dk-src-fact-top">
                <Badge tone={VERDICT_TONE[c.verdict]}>{VERDICT_LABEL[c.verdict][lang]}</Badge>
                <span className="dk-src-pub">{fillStr(t.factBy, { p: c.publisher })}</span>
                <span className="dk-src-fict">({t.factFictional})</span>
                <time className="dk-num">{clockWib(c.at, lang)}</time>
              </div>
              {c.title && <p className="dk-src-text">{c.title[lang]}</p>}
              <div>
                <Button size="sm" variant="ghost" icon="eye" onClick={() => onOpen(c)} data-testid="src-factcheck-open">
                  {t.factOpen}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!noClaim && <p className="dk-src-note">{t.factRule}</p>}
    </section>
  )
}

export default FactCheckPanel

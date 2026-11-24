/**
 * tour/Narration.tsx — chapter n / 20, the big world clock, title (Fraunces), body (≤ 60 words), "Yang terjadi",
 * the current step caption, and a polite live region (chapter title + first sentence on change; captions ≤ 1 / 5 s).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DEMO_MOTION } from '../../lib/motion'
import { enterPanel } from '../ui/motion'
import { useClock, formatTime } from '../world'
import { fillText, hasFacts } from './narration-load'
import { TOUR_STRINGS, fill } from './strings'
import type { Fills, Lang, NarrationEntry } from './types'

export function BigClock({ lang }: { lang: Lang }) {
  const { minutes } = useClock()
  const h = (minutes / 60) % 12
  const m = minutes % 60
  return (
    <span className="dk-tour-clock" aria-label={formatTime(minutes)}>
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <circle cx="20" cy="20" r="18" className="dk-tour-clock-face" />
        <line x1="20" y1="20" x2="20" y2="10" className="dk-tour-clock-h" style={{ transform: `rotate(${h * 30}deg)` }} />
        <line x1="20" y1="20" x2="20" y2="6" className="dk-tour-clock-m" style={{ transform: `rotate(${m * 6}deg)` }} />
      </svg>
      <span className="dk-tour-clock-t">{formatTime(minutes).replace(':', lang === 'id' ? '.' : ':')}</span>
    </span>
  )
}

export function NarrationText({ entry, fills, cap, lang, n, total, compact = false, subtitle, fallbackTitle = '' }: { entry: NarrationEntry | undefined; fills: Fills; cap: number | null; lang: Lang; n: number; total: number; compact?: boolean; subtitle?: string | null; fallbackTitle?: string }) {
  const t = TOUR_STRINGS[lang]
  const title = entry && hasFacts(entry.title, fills) ? fillText(entry.title, fills) : fallbackTitle
  const body = entry && hasFacts(entry.body, fills) ? fillText(entry.body, fills) : ''
  const stepCaption = cap != null ? entry?.caps[cap] : undefined
  const caption = subtitle !== undefined ? subtitle : stepCaption && hasFacts(stepCaption, fills) ? fillText(stepCaption, fills) : null
  const happened = entry?.happened.filter((item) => hasFacts(item, fills)) ?? []
  // live region: title + first sentence on chapter change, captions throttled to one per 5 s
  const [live, setLive] = useState('')
  const lastCap = useRef(0)
  // text swaps fade up instead of snapping (transform / opacity; a fade under reduced motion, none when static):
  // the chapter block when the chapter or language changes, the caption line when the caption changes
  const block = useRef<HTMLDivElement>(null)
  const capEl = useRef<HTMLParagraphElement>(null)
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const els = block.current ? Array.from(block.current.querySelectorAll<HTMLElement>(':scope > .dk-tour-title, :scope > .dk-tour-body, :scope > .dk-tour-happened')) : []
    const tws = els.map((el) => enterPanel(el, { y: DEMO_MOTION.kit.narrRisePx }, DEMO_MOTION.kit.narrIn))
    return () => tws.forEach((tw) => tw?.kill())
  }, [n, lang])
  useLayoutEffect(() => {
    if (!caption || !capEl.current) return
    const tw = enterPanel(capEl.current, { y: DEMO_MOTION.kit.narrRisePx }, DEMO_MOTION.kit.narrIn)
    return () => {
      tw?.kill()
    }
  }, [caption])
  // Tahap 14: announced once the chapter's facts are in (never "… butir dari … produk" while the world prepares)
  const lead = body.split(/(?<=[.!?])\s/)[0] ?? ''
  const ready = !!entry && !!title && !!body
  useEffect(() => {
    if (!ready) return
    setLive(`${fill(t.chapterOf, { n, total })}. ${title}. ${lead}`)
    lastCap.current = Date.now()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, entry, lang, ready])
  useEffect(() => {
    if (!caption || Date.now() - lastCap.current < 5000) return
    lastCap.current = Date.now()
    setLive(caption)
  }, [caption])
  return (
    <div className="dk-tour-narr" ref={block}>
      <h1 className="dk-tour-title">{title}</h1>
      {!compact ? <p className="dk-tour-body">{body || t.waitFacts}</p> : null}
      {caption ? (
        <p className="dk-tour-caption" data-tour="caption" ref={capEl}>
          {caption}
        </p>
      ) : null}
      {!compact && happened.length ? (
        <section className="dk-tour-happened" aria-label={t.happened}>
          <h2 className="dk-tour-eyebrow">{t.happened}</h2>
          <ul>
            {happened.map((h, i) => (
              <li key={i}>{fillText(h, fills)}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
    </div>
  )
}

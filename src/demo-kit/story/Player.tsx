/**
 * story/Player.tsx (LAZY) — the Mode Cerita dock: header (title, beat, step n/total, progress), the photo card
 * (SimPhoto with the script's SVG fallback), the transcript (speaker + line, the last three on screen, the whole run
 * in a disclosure), the waveform strip (the audio slot: a recorded file from Tahap 15, the temporary browser voice
 * when the visitor turns it on, flat while silent), and the controls: Jeda / Lanjutkan, Ambil alih, speed 1× / 1,5×,
 * voice, close; Ulangi when it ends.
 * Portalled to its own kit host on <body> (above the product's drawers and dialogs, which the story opens too), next to
 * the side of the screen the story is NOT pointing at. A pointerdown anywhere outside the dock while it plays pauses
 * the story with the "Lanjutkan cerita" / "Ambil alih" choice (runner.interrupt). Esc = close = Ambil alih (restores
 * the sandbox), unless a product dialog is open (Esc closes that one first).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../../lib/i18n'
import { STORY } from '../../lib/motion'
import { Button, IconButton } from '../ui/Button'
import { SimPhoto } from '../media/SimPhoto'
import { subscribeOverlays } from '../ui/Overlay'
import { useShellOptional } from '../shell/context'
import { Waveform } from '../media/Waveform'
import { currentRegion, getSession, world } from '../world'
import { worldReady } from './snapshot'
import { exposeStoryForTests, runner, setStoryLang } from './runner'
import { storyStore, useStory } from './state'
import { STORY_STRINGS } from './strings'
import { voiceLevel, setVoicePref } from './voice'
import { dubFor, storyDubKey } from '../media/dub'
import type { StoryPlayerProps, StoryTranscriptProps, StoryWaveProps } from './types'
import './story.css'

/**
 * Tahap 14: in a provinsi pack (DIY) the leader's seat is the Sekda (decision #37, contract §5: the Gubernur DIY is a
 * real person and never speaks, decides or signs here), so the scripts' "Kepala Daerah" / "regional head" read so
 */
export function ownLead(t: string, lang: 'id' | 'en'): string {
  const p = currentRegion()
  if (p?.type !== 'provinsi') return t
  return lang === 'id' ? t.replace(/[Kk]epala [Dd]aerah/g, `Sekda ${p.shortName}`) : t.replace(/[Rr]egional [Hh]ead/g, `${p.shortName} Regional Secretary`)
}

export function StoryTranscript({ lines, speakers, current, lang }: StoryTranscriptProps) {
  const t = STORY_STRINGS[lang]
  const shown = lines.slice(-3)
  const row = (l: (typeof lines)[number], on: boolean) => (
    <li key={l.id} className={`dk-story-line${on ? ' is-on' : ''}`} data-speaker={speakers[l.speaker]?.kind}>
      <span className="dk-story-who">{ownLead(speakers[l.speaker]?.name[lang] ?? l.speaker, lang)}</span>
      <span className="dk-story-text">{ownLead(l.text[lang], lang)}</span>
    </li>
  )
  return (
    <div className="dk-story-transcript">
      <ol className="dk-story-lines" aria-live="polite" aria-label={t.transcript}>
        {shown.map((l) => row(l, l.id === current))}
      </ol>
      {lines.length > 1 && (
        <details className="dk-story-full">
          <summary>
            {t.full} ({lines.length})
          </summary>
          <ol className="dk-story-lines is-full">{lines.map((l) => row(l, false))}</ol>
        </details>
      )}
    </div>
  )
}

export function StoryWave({ active, level, label }: StoryWaveProps) {
  return <Waveform active={active} level={level} bars={32} height={24} label={label} className="dk-story-wave" />
}

/** the card for a photo the manifest lacks (no story SVG art): a neutral sketch, the caption is printed below it once */
function PhotoSketch({ label }: { label: string }) {
  return (
    <div className="dk-story-photo-fb" role="img" aria-label={label}>
      <svg viewBox="0 0 160 90" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <rect width="160" height="90" fill="currentColor" opacity="0.06" />
        <circle cx="122" cy="24" r="9" fill="currentColor" opacity="0.22" />
        <path d="M0 90 46 44l26 24 20-16 68 38Z" fill="currentColor" opacity="0.16" />
        <path d="M0 90 30 66l22 12 30-22 78 34Z" fill="currentColor" opacity="0.24" />
      </svg>
    </div>
  )
}

const fmtRate = (r: number, lang: 'id' | 'en') => `${String(r).replace('.', lang === 'id' ? ',' : '.')}×`

export default function Player({ script, onClose }: StoryPlayerProps) {
  const { lang } = useI18n()
  const t = STORY_STRINGS[lang]
  const st = useStory()
  const shell = useShellOptional()
  const dock = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const host = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.dk-shell') : null
  // the dock's own portal host (kit tokens via .dk-root, the shell's ecosystem colours via data-eco)
  const [box] = useState(() => {
    if (typeof document === 'undefined') return null
    const el = document.createElement('div')
    el.className = 'dk-root dk-portal dk-story-host'
    // stays interactive (not inert) while a product dialog the story opened is up (ui/Overlay.tsx applyInert)
    el.setAttribute('data-keep', '')
    return el
  })
  useLayoutEffect(() => {
    if (!box) return
    const eco = host?.closest('[data-eco]')?.getAttribute('data-eco') ?? host?.getAttribute('data-eco')
    if (eco) box.setAttribute('data-eco', eco)
    document.body.appendChild(box)
    return () => box.remove()
  }, [box, host])
  // which corner: away from the hook the story points at (and from an open drawer)
  const [side, setSide] = useState<{ left: boolean; top: boolean }>({ left: false, top: false })
  // a product dialog opened / closed (the story opens them): place the dock again once it is in the DOM
  const [ov, setOv] = useState(0)
  useEffect(() => subscribeOverlays(() => setOv((n) => n + 1)), [])

  // the toast stack keeps clear of the dock (story.css reads these): which side the dock is on + its height
  useLayoutEffect(() => {
    const html = document.documentElement
    html.setAttribute('data-story-dock', `${side.left ? 'l' : 'r'}${side.top ? 't' : 'b'}`)
  }, [side])
  useEffect(() => {
    const d = dock.current
    const html = document.documentElement
    const ro = d && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => html.style.setProperty('--dk-story-h', `${d.offsetHeight}px`)) : null
    if (d) ro?.observe(d)
    return () => {
      ro?.disconnect()
      html.removeAttribute('data-story-dock')
      html.style.removeProperty('--dk-story-h')
    }
  }, [])

  // keyboard: while a product dialog is open, Tab cycles through the dialog AND the dock (the dialog's own trap
  // would keep focus inside it, and the dock's Jeda / Ambil alih must stay reachable)
  useEffect(() => {
    const SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !dock.current) return
      const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')
      const dlg = dialogs[dialogs.length - 1]
      if (!dlg) return
      const vis = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(SEL)).filter((el) => el.offsetParent !== null)
      const cycle = [...vis(dlg), ...vis(dock.current)]
      if (!cycle.length) return
      const i = cycle.indexOf(document.activeElement as HTMLElement)
      const next = i < 0 ? cycle[0] : cycle[(i + (e.shiftKey ? -1 : 1) + cycle.length) % cycle.length]
      e.preventDefault()
      e.stopPropagation()
      next?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', on, true)
    return () => window.removeEventListener('keydown', on, true)
  }, [])

  useEffect(() => setStoryLang(lang), [lang])

  // start once: after the visitor's own world is ready (so the snapshot is theirs), then run
  useEffect(() => {
    exposeStoryForTests()
    let alive = true
    void (async () => {
      await worldReady(getSession().scope)
      if (alive && world.status() === 'ready') await runner.start(script, host)
    })()
    return () => {
      alive = false
      void runner.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a new line is always in view: the body (photo, transcript) scrolls to its end when it overflows
  useLayoutEffect(() => {
    const b = body.current
    if (b && b.scrollHeight > b.clientHeight) b.scrollTop = b.scrollHeight
  }, [st.current])

  // keyboard users land on the controls once the story plays (no scroll jump)
  const focused = useRef(false)
  useEffect(() => {
    if (st.phase !== 'playing' || focused.current) return
    focused.current = true
    toggle.current?.focus({ preventScroll: true })
  }, [st.phase])

  // the visitor touches the demo (anywhere outside the dock, product dialogs included) while it plays: pause + choice
  useEffect(() => {
    const on = (e: PointerEvent) => {
      if (!e.isTrusted || dock.current?.contains(e.target as Node)) return
      runner.interrupt()
    }
    document.addEventListener('pointerdown', on, true)
    return () => document.removeEventListener('pointerdown', on, true)
  }, [])

  // Esc closes (= Ambil alih); with a product dialog open, Esc is that dialog's
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || storyStore.get().phase === 'idle') return
      if (document.querySelector('[role="dialog"][aria-modal="true"]') && !dock.current?.contains(e.target as Node)) return
      void runner.stop().then(onClose)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [onClose])

  useLayoutEffect(() => {
    const d = dock.current
    if (!d) return
    const keep = [document.querySelector<HTMLElement>('.dk-story-spot'), document.querySelector<HTMLElement>('.dk-drawer'), document.querySelector<HTMLElement>('.dk-modal')].filter((x): x is HTMLElement => !!x).map((x) => x.getBoundingClientRect())
    if (!keep.length) return
    const W = window.innerWidth
    const H = window.innerHeight
    const { width: w, height: h } = d.getBoundingClientRect()
    // how much of what the story shows a dock rectangle would hide (share of each rect's area, summed)
    const hides = (x: number, y: number) =>
      keep.reduce((sum, r) => {
        const ox = Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left))
        const oy = Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top))
        return sum + (ox * oy) / Math.max(1, r.width * r.height)
      }, 0)
    let next: { left: boolean; top: boolean }
    if (W <= 640) {
      const bottom = hides(16, H - 12 - h)
      next = { left: false, top: bottom > 0.25 && hides(16, 64) < bottom }
    } else {
      const right = hides(W - 16 - w, H - 16 - h)
      next = { left: right > 0.25 && hides(16, H - 16 - h) < right, top: false }
    }
    setSide((s) => (s.left === next.left && s.top === next.top ? s : next))
  }, [st.spot, st.step, ov])

  if (!host || !box) return null
  const close = () => void runner.stop().then(onClose)
  // "Ambil alih" says on screen where the visitor lands: their own sandbox, the story's state gone (persona)
  const takeOver = () =>
    void runner.takeOver().then(() => {
      shell?.toast({ id: 'story-left', tone: 'neutral', icon: 'info', title: t.leftTitle, body: t.leftBody })
      onClose()
    })
  const playing = st.phase === 'playing'
  const ended = st.phase === 'done' || st.phase === 'error'
  const status =
    st.phase === 'preparing' ? t.preparing : st.phase === 'restoring' ? t.restoring : st.phase === 'done' ? t.done : st.phase === 'error' ? t.error : st.interrupted ? t.interrupted : null
  const session = getSession()
  const track = lang === 'id' && session.seed === 2026
    ? script.steps.flatMap((step) => step.k === 'say' && step.audio ? [dubFor(storyDubKey(script.product, session.regionId, step.audio))] : []).find(Boolean)
    : undefined
  const voiceOk = !!track
  const speaking = voiceOk && playing && st.voice && st.current != null
  const rates = STORY.rates as readonly number[]
  const nextRate = rates[(rates.indexOf(st.rate) + 1) % rates.length] ?? 1
  const progress = st.total ? (st.step + (st.phase === 'done' ? 1 : 0)) / st.total : 0
  const ph = st.photo
  const phLabel = ph?.caption?.[lang] ?? t.photoLabel

  return createPortal(
    <div ref={dock} className={`dk-story${side.left ? ' is-left' : ''}${side.top ? ' is-top' : ''}`} role="region" aria-label={`${t.player}: ${ownLead(script.title[lang], lang)}`} data-story-phase={st.phase} data-story-id={script.id}>
      <header className="dk-story-head">
        <span className="dk-story-badge">{t.player}</span>
        <div className="dk-story-title">
          <strong>{ownLead(script.title[lang], lang)}</strong>
          {st.beat && <span className="dk-story-beat">{ownLead(st.beat[lang], lang)}</span>}
        </div>
        <IconButton icon="close" label={t.close} size="sm" onClick={close} data-story="close" />
      </header>
      <div className="dk-story-meta">
        <span className="dk-story-step">{t.step(Math.min(st.step + 1, st.total || 1), st.total || 1)}</span>
        <div className="dk-story-bar" role="progressbar" aria-label={t.player} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      <div ref={body} className="dk-story-body">
      {ph && (
        <div className="dk-story-media">
          <SimPhoto
            key={ph.asset}
            id={ph.asset}
            eager
            sizes={`(max-width: 640px) ${Math.round(STORY.photoPhoneVw * 100)}vw, ${STORY.photoCssPx}px`}
            fallback={script.fallbackArt && ph.fallback && ph.fallback !== 'none' ? script.fallbackArt(ph.fallback, phLabel) : <PhotoSketch label={phLabel} />}
            className="dk-story-photo"
          />
          {ph.caption && <p className="dk-story-caption">{ownLead(ph.caption[lang], lang)}</p>}
        </div>
      )}
      <StoryTranscript lines={st.lines} speakers={script.speakers} current={st.current} lang={lang} />
      <div className="dk-story-voice">
        <StoryWave active={speaking} level={speaking ? voiceLevel : undefined} label={t.wave} />
        <span className="dk-story-voice-note">{!voiceOk ? t.voiceNone : st.voice ? (speaking ? t.speaking : t.voiceHint) : t.silent}{track?.voice === 'ai' ? ` · ${lang === 'id' ? 'Suara AI' : 'AI voice'}` : ''}</span>
      </div>
      </div>
      {status && (
        <p className="dk-story-status" role="status">
          {status}
        </p>
      )}
      <div className="dk-story-ctrl">
        {ended ? (
          <>
            {st.phase === 'done' && (
              <Button size="sm" variant="primary" icon="replay" title={t.replayHint} onClick={() => void runner.stop().then(() => runner.start(script, host))} data-story="replay">
                {t.replay}
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={close}>
              {t.close}
            </Button>
          </>
        ) : (
          <>
            <Button
              ref={toggle}
              size="sm"
              variant="primary"
              icon={playing ? 'pause' : 'play'}
              onClick={() => (playing ? runner.pause() : runner.resume())}
              disabled={st.phase !== 'playing' && st.phase !== 'paused'}
              data-story="toggle"
            >
              {playing ? t.pause : t.resume}
            </Button>
            <Button size="sm" variant="secondary" title={t.takeOverHint} onClick={takeOver} disabled={st.phase === 'restoring'} data-story="takeover">
              {t.takeOver}
            </Button>
            <Button size="sm" variant="ghost" aria-label={t.rateNow(fmtRate(st.rate, lang))} title={t.rateNow(fmtRate(st.rate, lang))} onClick={() => runner.setRate(nextRate)} data-story="rate">
              {fmtRate(st.rate, lang)}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={st.voice}
              title={voiceOk ? t.voiceHint : t.voiceNone}
              disabled={!voiceOk}
              onClick={() => {
                setVoicePref(!st.voice)
                runner.setVoice(!st.voice)
              }}
              data-story="voice"
            >
              {st.voice ? t.voiceOn : t.voiceOff}
            </Button>
          </>
        )}
      </div>
      <p className="dk-story-note">{t.simulated}</p>
    </div>,
    box,
  )
}

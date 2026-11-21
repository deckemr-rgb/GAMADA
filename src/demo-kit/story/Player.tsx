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
import { Waveform } from '../media/Waveform'
import { getSession, world } from '../world'
import { worldReady } from './snapshot'
import { exposeStoryForTests, runner, setStoryLang } from './runner'
import { storyStore, useStory } from './state'
import { STORY_STRINGS } from './strings'
import { voiceLevel, voiceSupported, setVoicePref } from './voice'
import type { StoryPlayerProps, StoryTranscriptProps, StoryWaveProps } from './types'
import './story.css'

export function StoryTranscript({ lines, speakers, current, lang }: StoryTranscriptProps) {
  const t = STORY_STRINGS[lang]
  const shown = lines.slice(-3)
  const row = (l: (typeof lines)[number], on: boolean) => (
    <li key={l.id} className={`dk-story-line${on ? ' is-on' : ''}`} data-speaker={speakers[l.speaker]?.kind}>
      <span className="dk-story-who">{speakers[l.speaker]?.name[lang] ?? l.speaker}</span>
      <span className="dk-story-text">{l.text[lang]}</span>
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

const fmtRate = (r: number, lang: 'id' | 'en') => `${String(r).replace('.', lang === 'id' ? ',' : '.')}×`

export default function Player({ script, onClose }: StoryPlayerProps) {
  const { lang } = useI18n()
  const t = STORY_STRINGS[lang]
  const st = useStory()
  const dock = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const host = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.dk-shell') : null
  // the dock's own portal host (kit tokens via .dk-root, the shell's ecosystem colours via data-eco)
  const [box] = useState(() => {
    if (typeof document === 'undefined') return null
    const el = document.createElement('div')
    el.className = 'dk-root dk-portal dk-story-host'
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
    const keep = [document.querySelector<HTMLElement>('.dk-story-spot'), document.querySelector<HTMLElement>('.dk-drawer')].filter((x): x is HTMLElement => !!x).map((x) => x.getBoundingClientRect())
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
  }, [st.spot, st.step])

  if (!host || !box) return null
  const close = () => void runner.stop().then(onClose)
  const playing = st.phase === 'playing'
  const ended = st.phase === 'done' || st.phase === 'error'
  const status =
    st.phase === 'preparing' ? t.preparing : st.phase === 'restoring' ? t.restoring : st.phase === 'done' ? t.done : st.phase === 'error' ? t.error : st.interrupted ? t.interrupted : null
  const recorded = !!script.audioLangs?.includes(lang)
  const voiceOk = voiceSupported() || recorded
  const speaking = playing && st.voice && st.current != null
  const rates = STORY.rates as readonly number[]
  const nextRate = rates[(rates.indexOf(st.rate) + 1) % rates.length] ?? 1
  const progress = st.total ? (st.step + (st.phase === 'done' ? 1 : 0)) / st.total : 0
  const ph = st.photo
  const phLabel = ph?.caption?.[lang] ?? t.photoLabel

  return createPortal(
    <div ref={dock} className={`dk-story${side.left ? ' is-left' : ''}${side.top ? ' is-top' : ''}`} role="region" aria-label={`${t.player}: ${script.title[lang]}`} data-story-phase={st.phase} data-story-id={script.id}>
      <header className="dk-story-head">
        <span className="dk-story-badge">{t.player}</span>
        <div className="dk-story-title">
          <strong>{script.title[lang]}</strong>
          {st.beat && <span className="dk-story-beat">{st.beat[lang]}</span>}
        </div>
        <IconButton icon="close" label={t.close} size="sm" onClick={close} data-story="close" />
      </header>
      <div className="dk-story-meta">
        <span className="dk-story-step">{t.step(Math.min(st.step + 1, st.total || 1), st.total || 1)}</span>
        <div className="dk-story-bar" role="progressbar" aria-label={t.player} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      {ph && (
        <div className="dk-story-media">
          <SimPhoto
            key={ph.asset}
            id={ph.asset}
            eager
            sizes={`(max-width: 640px) ${Math.round(STORY.photoPhoneVw * 100)}vw, ${STORY.photoCssPx}px`}
            fallback={script.fallbackArt && ph.fallback && ph.fallback !== 'none' ? script.fallbackArt(ph.fallback, phLabel) : <div className="dk-story-photo-fb" role="img" aria-label={phLabel}><span aria-hidden="true">{phLabel}</span></div>}
            className="dk-story-photo"
          />
          {ph.caption && <p className="dk-story-caption">{ph.caption[lang]}</p>}
        </div>
      )}
      <StoryTranscript lines={st.lines} speakers={script.speakers} current={st.current} lang={lang} />
      <div className="dk-story-voice">
        <StoryWave active={speaking} level={speaking ? voiceLevel : undefined} label={t.wave} />
        <span className="dk-story-voice-note">{st.voice ? (speaking ? t.speaking : t.voiceHint) : t.silent}</span>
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
            <Button size="sm" variant="secondary" title={t.takeOverHint} onClick={() => void runner.takeOver().then(onClose)} disabled={st.phase === 'restoring'} data-story="takeover">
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

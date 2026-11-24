/**
 * BriefingPlayer highlights each item as the recording or text timeline advances. Recordings match the current
 * briefing transcript exactly. The bar offers pause and resume.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../lib/i18n'
import { IconButton } from '../../demo-kit/ui'
import { DEFAULT_SEED, useSession } from '../../demo-kit/world'
import { timeline, usePlayback } from '../../demo-kit/media'
import { briefingLines } from './briefing-recording'
import type { ShownItem } from './Briefing'

const P = {
  // short on purpose: item 1 (and its highlight) should start within ~3 s, not after a long greeting
  reading: { id: 'Membacakan butir {i} dari {n}', en: 'Reading item {i} of {n}' },
  intro2: { id: 'Pembukaan', en: 'Opening' },
  silent: { id: 'Mode teks', en: 'Text mode' },
  pause: { id: 'Jeda', en: 'Pause' },
  play: { id: 'Lanjutkan', en: 'Resume' },
}

export default function BriefingPlayer({ items: live, at, leader, onActive, onListened, onEnd }: {
  items: Pick<ShownItem, 'title' | 'detail'>[]
  at: string
  leader: string
  onActive: (i: number) => void
  onListened: () => void
  onEnd: () => void
}) {
  const { lang } = useI18n()
  const { regionId, seed } = useSession()
  // the items as they were when reading started (world updates must not restart the voice)
  const [items] = useState(live)
  const segs = useMemo(
    () =>
      timeline(
        briefingLines(leader, items, lang),
        { wps: 2.6, gap: 0.5, start: 0.2 },
      ),
    [items, lang, at, leader],
  )
  const recording = lang === 'id' && seed === DEFAULT_SEED ? `demo/meja-pimpinan/id/${regionId}/briefing-pagi` : undefined
  const { pb, state } = usePlayback(segs, lang === 'id' ? 'id-ID' : 'en-GB', { tts: false, recording })
  const listened = useRef(false)
  const ended = useRef(false)
  const cb = useRef({ onActive, onListened, onEnd })
  cb.current = { onActive, onListened, onEnd }

  useEffect(() => {
    // a destroyed-and-reused playback (React StrictMode re-runs effects in dev; usePlayback's cleanup destroys it)
    // still says "playing" with its ticker stopped: play() would then return early and the silent text mode would
    // sit on the opening forever. Pause first so play() really restarts the timeline.
    if (pb.getState().playing) pb.pause()
    pb.toSegment(0)
    pb.play()
  }, [pb])
  useEffect(() => {
    cb.current.onActive(state.seg - 1)
    // "Dengarkan 1 butir": the first item was read to its end
    if (!listened.current && (state.seg >= 2 || (state.ended && state.seg >= 1))) {
      listened.current = true
      cb.current.onListened()
    }
    if (state.ended && !ended.current) {
      ended.current = true
      cb.current.onEnd()
    }
  }, [state.seg, state.ended])
  useEffect(() => () => cb.current.onActive(-1), [])
  const i = Math.max(0, state.seg)
  const pct = segs.length ? Math.min(1, (i + (state.playing ? 0.5 : 0)) / segs.length) : 0
  return (
    <div className="dk-mp-player" role="group" aria-label={P.reading[lang].replace('{i}', String(Math.max(1, state.seg))).replace('{n}', String(items.length))}>
      <IconButton icon={state.playing ? 'pause' : 'play'} size="sm" label={state.playing ? P.pause[lang] : P.play[lang]} onClick={() => pb.toggle()} />
      <div className="dk-mp-player-b">
        <p aria-live="polite">
          {state.seg <= 0 ? P.intro2[lang] : P.reading[lang].replace('{i}', String(state.seg)).replace('{n}', String(items.length))}
          {state.mode === 'text' && <span className="dk-mp-player-m"> · {P.silent[lang]}</span>}
          {state.voiceType === 'ai' && <span className="dk-mp-player-m"> · Suara AI</span>}
        </p>
        <span className="dk-mp-player-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${pct})` }} />
        </span>
      </div>
    </div>
  )
}

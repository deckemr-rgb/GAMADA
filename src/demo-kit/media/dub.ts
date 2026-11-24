import { withBase } from '../../lib/base'
import catalog from './dub-catalog.json'

export interface DubCue { startMs: number; endMs: number; text: string; line?: number }
export interface DubTrack {
  durationMs: number
  voice: 'ai' | 'human'
  cues: DubCue[]
  /** Exact runtime transcript, when the scene is generated from world data. */
  transcript?: string[]
}

const tracks: Record<string, DubTrack> = catalog

export function audioEnabled(): boolean {
  const off = new URLSearchParams(globalThis.location?.search).get('off')?.split(',') ?? []
  return !off.some((flag) => flag.trim() === 'audio' || flag.trim() === 'dubbing')
}

export function dubFor(key: string, transcript?: readonly string[]): DubTrack | undefined {
  const track = audioEnabled() ? tracks[key] : undefined
  if (!track || !transcript) return track
  return track.transcript?.length === transcript.length && track.transcript.every((line, i) => line === transcript[i]) ? track : undefined
}

export function cueAt(cues: readonly DubCue[], elapsed: number): DubCue | undefined {
  return cues.find(({ startMs, endMs }) => elapsed >= startMs && elapsed < endMs)
}

export function storyDubKey(slug: string, region: string, id: string): string {
  return `demo/${slug}/id/${region}/${id}`
}

/** Try the other encoding once on a media failure. A denied play waits for a real user gesture. */
export function openDub(key: string, onEnd: () => void, onError: () => void) {
  const media = new Audio()
  const formats = media.canPlayType('audio/ogg; codecs="opus"') ? ['opus', 'm4a'] : ['m4a', 'opus']
  let index = 0
  let disposed = false
  let wantPlay = false
  let revision = 0
  let at = 0
  let failed = false
  media.preservesPitch = true
  media.preload = 'auto'
  const setSource = () => { media.src = withBase(`/audio/${key}.${formats[index]}`) }
  const tryPlay = () => {
    const attempt = ++revision
    void media.play().catch((error: DOMException) => {
      if (disposed || !wantPlay || attempt !== revision) return
      if (error.name === 'NotAllowedError') { wantPlay = false; onError(); return }
      recover()
    })
  }
  const recover = () => {
    if (disposed || failed) return
    revision++
    if (index + 1 >= formats.length) { failed = true; wantPlay = false; onError(); return }
    at = Math.max(at, media.currentTime)
    index++
    setSource()
    if (wantPlay) tryPlay()
  }
  media.onloadedmetadata = () => { if (at < media.duration) media.currentTime = at }
  media.onended = () => { wantPlay = false; onEnd() }
  media.onerror = recover
  setSource()
  return {
    media,
    update({ playing, rate, volume = 1, timeMs }: { playing: boolean; rate: number; volume?: number; timeMs?: number }) {
      if (disposed || failed) return
      media.playbackRate = rate
      media.volume = volume
      if (timeMs !== undefined) {
        at = timeMs / 1000
        if (media.readyState && !media.seeking && Math.abs(media.currentTime - at) > 0.18 && at < media.duration) media.currentTime = at
      }
      if (playing === wantPlay) return
      wantPlay = playing
      if (playing) tryPlay()
      else { revision++; media.pause() }
    },
    dispose() {
      disposed = true
      media.onloadedmetadata = media.onended = media.onerror = null
      media.pause()
      media.removeAttribute('src')
      media.load()
    },
  }
}

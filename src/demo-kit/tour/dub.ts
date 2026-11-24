import { cueAt, dubFor, openDub, type DubTrack } from '../media/dub'
import { tourStore } from './store'

let clip: { key: string; track: DubTrack } | undefined
let player: ReturnType<typeof openDub> | undefined
let failed = false

export function clearTourDub(): void {
  player?.dispose()
  player = clip = undefined
  failed = false
  tourStore.set({ voiceType: null, voiceCue: null, voiceError: false })
}

export function selectTourDub(region: string, seed: number, lang: string, chapter: number, maxMs: number): void {
  const key = `tour/${region}/id/ch-${String(chapter).padStart(2, '0')}`
  const track = seed === 2026 && lang === 'id' ? dubFor(key) : undefined
  if (clip?.key === key && track === clip.track) return
  clearTourDub()
  if (!track || track.durationMs > maxMs) return
  clip = { key, track }
  tourStore.set({ voiceType: track.voice })
}

export function syncTourDub(timeMs: number, playing: boolean): void {
  const state = tourStore.get()
  if (!clip || failed || !state.voiceEnabled || timeMs >= clip.track.durationMs) {
    player?.update({ playing: false, rate: state.rate })
    tourStore.set({ voiceCue: null })
    return
  }
  if (!player && playing) {
    player = openDub(clip.key, () => tourStore.set({ voiceCue: null }), () => {
      failed = true
      tourStore.set({ voiceError: true, voiceCue: null })
    })
  }
  player?.update({ playing, rate: state.rate, volume: state.voiceVolume, timeMs })
  const cue = player && !failed && player.media.readyState >= 1 ? cueAt(clip.track.cues, player.media.currentTime * 1000) : undefined
  tourStore.set({ voiceCue: cue?.text ?? null })
}

export function remainingTourDub(elapsed: number): number {
  const state = tourStore.get()
  return clip && !failed && state.voiceEnabled ? Math.max(0, clip.track.durationMs - elapsed) : 0
}

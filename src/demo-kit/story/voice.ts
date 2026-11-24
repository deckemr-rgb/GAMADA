/** Mode Cerita plays approved recordings on request. The runner supplies the reading time for missing audio. */
import { STORY } from '../../lib/motion'
import { dubFor, openDub } from '../media/dub'

const KEY = 'gamada:story:voice'

export function voicePref(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
export function setVoicePref(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    /* blocked storage: the choice lasts for this page only */
  }
}

let active: { player: ReturnType<typeof openDub>; cancel(): void } | null = null
let speakingSince = 0

/** a speech-like level (0..1) while a line is voiced, 0 otherwise (the waveform strip samples it per frame) */
export function voiceLevel(): number {
  if (!active || active.player.media.paused) return 0
  const t = (performance.now() - speakingSince) / 1000
  const breath = 0.55 + 0.35 * Math.sin(t * Math.PI * 2 * STORY.waveBreathHz)
  const syl = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * STORY.waveSyllableHz + Math.sin(t * 1.7) * 2)
  return Math.max(0, Math.min(1, breath * (0.35 + 0.65 * syl)))
}

export function speakLine(key: string, rate: number, deadline: Promise<void>): Promise<'end' | 'cancel' | 'error'> {
  stopVoice()
  if (typeof Audio === 'undefined' || !dubFor(key)) return Promise.resolve('error')
  return new Promise((resolve) => {
    const finish = (result: 'end' | 'cancel' | 'error') => {
      if (active?.player !== player) return
      active = null
      player.dispose()
      resolve(result)
    }
    const player = openDub(key, () => finish('end'), () => finish('error'))
    active = { player, cancel: () => finish('cancel') }
    speakingSince = performance.now()
    syncVoice(true, rate)
    void deadline.then(() => finish('error'))
  })
}

export function syncVoice(playing: boolean, rate: number): void {
  active?.player.update({ playing, rate })
}

export function stopVoice(): void {
  active?.cancel()
}

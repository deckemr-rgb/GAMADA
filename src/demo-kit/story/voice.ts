/**
 * story/voice.ts (lazy) — the voice of Mode Cerita (contract §1.6). The voice is OFF by default; the visitor turns
 * it on in the player (remembered per browser, try/catch). With the voice on, a line plays, in this order:
 *   1. its recorded file (`say.audio` slot), only when the script lists the language in `audioLangs` (Tahap 15
 *      records them; nothing is fetched for a language without recordings, so no 404s before then);
 *   2. else, or when the file fails, the browser's speechSynthesis as a temporary voice;
 *   3. else silence: the line holds for its reading time and the transcript carries the story.
 * Off ⇒ silence (3) without touching any audio API.
 */
import { withBase } from '../../lib/base'
import { STORY } from '../../lib/motion'
import { cancel as ttsCancel, speak as ttsSpeak, ttsSupported } from '../media/tts'
import type { ProductSlug } from '../../content/products'
import type { Lang } from './types'

const KEY = 'gamada:story:voice'

/** the temporary browser voice exists (a script with recordings plays its files even without it) */
export const voiceSupported = (): boolean => ttsSupported()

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

/** the recorded file of an audio slot (Tahap 15; nothing fetches it before the script lists the language) */
export const audioUrl = (slug: ProductSlug, lang: Lang, id: string): string => withBase(`/audio/demo/${slug}/${lang}/${id}.opus`)

export interface VoiceLine {
  text: string
  lang: Lang
  rate: number
  /** the slot, set only when a recording exists for this language */
  audio?: { slug: ProductSlug; id: string }
}

let active: { cancel(): void } | null = null
let speakingSince = 0

/** a speech-like level (0..1) while a line is voiced, 0 otherwise (the waveform strip samples it per frame) */
export function voiceLevel(): number {
  if (!active) return 0
  const t = (performance.now() - speakingSince) / 1000
  const breath = 0.55 + 0.35 * Math.sin(t * Math.PI * 2 * STORY.waveBreathHz)
  const syl = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * STORY.waveSyllableHz + Math.sin(t * 1.7) * 2)
  return Math.max(0, Math.min(1, breath * (0.35 + 0.65 * syl)))
}

function playFile(url: string, rate: number): { done: Promise<'end' | 'cancel' | 'error'>; cancel(): void } {
  const a = new Audio()
  let settle: (r: 'end' | 'cancel' | 'error') => void = () => undefined
  const done = new Promise<'end' | 'cancel' | 'error'>((res) => (settle = res))
  a.preload = 'auto'
  a.playbackRate = rate
  a.onended = () => settle('end')
  a.onerror = () => settle('error')
  a.src = url
  a.play().catch(() => settle('error'))
  return {
    done,
    cancel() {
      a.pause()
      a.removeAttribute('src')
      settle('cancel')
    },
  }
}

/**
 * Speak one line. Resolves 'end' when it finished, 'cancel' when stopped, 'error' when no voice could play it (the
 * caller then holds the reading time). Never throws.
 */
export async function speakLine(line: VoiceLine): Promise<'end' | 'cancel' | 'error'> {
  stopVoice()
  if (line.audio && typeof Audio !== 'undefined') {
    const h = playFile(audioUrl(line.audio.slug, line.lang, line.audio.id), line.rate)
    active = h
    speakingSince = performance.now()
    const r = await h.done
    if (active === h) active = null
    if (r !== 'error') return r
  }
  if (!ttsSupported()) return 'error'
  const h = ttsSpeak(line.text, line.lang === 'id' ? 'id-ID' : 'en-GB', { rate: line.rate })
  active = h
  speakingSince = performance.now()
  const r = await h.done
  if (active === h) active = null
  return r
}

export function stopVoice(): void {
  const a = active
  active = null
  a?.cancel()
  if (ttsSupported()) ttsCancel()
}

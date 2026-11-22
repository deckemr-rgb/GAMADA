/**
 * demos/juara-jualan/value.ts — the owner's money view of a sales score: an ILLUSTRATIVE model on simulated data,
 * always labelled as such. Closing rate rises ±2 points per +10 score (10 % + 0,2 % × score: 57 → 21,4 %,
 * 70 → 24 %); the value of one closed deal is a typical order/contract of the industry. Gain = closing points gained
 * when the score reaches 70 × conversations per month × deal value.
 */
import type { Industry } from '../../demo-kit/world'

const DEAL: Record<Industry, number> = { 'toko-bangunan': 2_400_000, multifinance: 1_800_000, asuransi: 3_600_000 }
export const TARGET = 70
export const closeRate = (score: number) => 0.1 + 0.002 * score

export interface ScoreValue { now: number; target: number; gain: number; perMonth: number }
/** conversations in the last 14 days → per month; gain is 0 once the score is at or above the target */
export function scoreValue(score: number, calls14: number, ind: Industry): ScoreValue {
  const perMonth = Math.round((calls14 * 30) / 14)
  const now = closeRate(score)
  const target = closeRate(Math.max(TARGET, score))
  return { now, target, gain: Math.round((target - now) * perMonth * DEAL[ind]), perMonth }
}
const loc = (lang: 'id' | 'en') => (lang === 'id' ? 'id-ID' : 'en-GB')
export const pctL = (r: number, lang: 'id' | 'en') => `${(r * 100).toLocaleString(loc(lang), { maximumFractionDigits: 0 })}%`
export const jtL = (n: number, lang: 'id' | 'en') => `Rp ${(n / 1e6).toLocaleString(loc(lang), { maximumFractionDigits: 1 })} ${lang === 'id' ? 'jt' : 'mn'}`
export const valueLine = (v: ScoreValue, score: number, lang: 'id' | 'en') =>
  v.gain > 0
    ? lang === 'id'
      ? `Untuk pemilik: skor ${score} ≈ closing ${pctL(v.now, lang)}. Naik ke ${TARGET} ≈ closing ${pctL(v.target, lang)} ≈ +${jtL(v.gain, lang)} omzet per bulan dari ±${v.perMonth} percakapan (model ilustrasi, simulasi).`
      : `For the owner: score ${score} ≈ ${pctL(v.now, lang)} closing. Reaching ${TARGET} ≈ ${pctL(v.target, lang)} closing ≈ +${jtL(v.gain, lang)} revenue a month from ±${v.perMonth} conversations (illustrative model, simulated).`
    : lang === 'id'
      ? `Untuk pemilik: skor ${score} ≈ closing ${pctL(v.now, lang)} dari ±${v.perMonth} percakapan per bulan (model ilustrasi, simulasi).`
      : `For the owner: score ${score} ≈ ${pctL(v.now, lang)} closing from ±${v.perMonth} conversations a month (illustrative model, simulated).`

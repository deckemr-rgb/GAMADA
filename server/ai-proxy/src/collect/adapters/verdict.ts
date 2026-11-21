/**
 * collect/adapters/verdict.ts — the fact-check organisation's own label → FactVerdict (contract §4.1). This is the
 * ORGANISATION's verdict as published, never the AI's.
 */
import type { FactVerdict } from '../types.js'
import { normText } from './util.js'

/** ordered: longer phrases before the words they contain ('tidak benar', 'sebagian benar' before 'benar') */
const RULES: readonly (readonly [string, FactVerdict])[] = [
  ['sebagian benar', 'sebagian-benar'],
  ['partly false', 'sebagian-benar'],
  ['partly true', 'sebagian-benar'],
  ['partly', 'sebagian-benar'],
  ['half true', 'sebagian-benar'],
  ['tidak benar', 'salah'],
  ['salah', 'salah'],
  ['hoaks', 'salah'],
  ['hoax', 'salah'],
  ['fitnah', 'salah'],
  ['penipuan', 'salah'],
  ['keliru', 'salah'],
  ['false', 'salah'],
  ['disinformasi', 'menyesatkan'],
  ['misinformasi', 'menyesatkan'],
  ['menyesatkan', 'menyesatkan'],
  ['misleading', 'menyesatkan'],
  ['satire', 'menyesatkan'],
  ['satir', 'menyesatkan'],
  ['benar', 'benar'],
  ['fakta', 'benar'],
  ['true', 'benar'],
]

/** map a published label ('SALAH', 'Keliru', 'Partly false', 'Tidak Benar') to a FactVerdict */
export function verdictOf(label: string): FactVerdict {
  const t = ` ${normText(label)} `
  if (t.trim() === '') return 'belum-terbukti'
  for (const [phrase, v] of RULES) if (t.includes(` ${phrase} `)) return v
  return 'belum-terbukti'
}

const LABEL_WORDS = /^(sebagian benar|tidak benar|salah|hoaks|hoax|fitnah|penipuan|keliru|disinformasi|misinformasi|menyesatkan|satire|benar|fakta)\b/i

/**
 * Split a fact-check headline into the organisation's label and the checked claim:
 * '[SALAH] Foto …' → ('SALAH', 'Foto …'); 'Keliru, Video …' → ('Keliru', 'Video …');
 * 'Cek Fakta: Hoaks Video …' → ('Hoaks', 'Video …'); no label → ('', headline).
 */
export function splitLabel(title: string): { label: string; claim: string } {
  const t = title.trim()
  const br = t.match(/^\[([^\]]{2,40})\]\s*(.*)$/)
  if (br) return { label: br[1]!.trim(), claim: br[2]!.trim() }
  const rest = t.replace(/^cek\s*fakta\s*:\s*/i, '')
  const lw = rest.match(LABEL_WORDS)
  if (lw) {
    const claim = rest.slice(lw[0].length).replace(/^[\s,:.\-–—]+/, '').trim()
    // 'Benar-benar …' or 'Salah satu …' (= "one of") starts an ordinary headline, not a label
    const ordinary = /^salah$/i.test(lw[0]) && /^satu\b/i.test(claim)
    if (claim && !ordinary && /^[,:\s]/.test(rest.slice(lw[0].length))) return { label: lw[0], claim }
  }
  return { label: '', claim: t }
}

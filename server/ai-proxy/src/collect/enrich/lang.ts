/**
 * enrich/lang.ts — language of a collected post: id / jv / su / min / en, by stopword scoring (lane C, Tahap 12).
 *
 * Word lists of very frequent function words per language. Indonesian is the default: a regional language or English
 * wins only with clear evidence (two hits, or one hit while no Indonesian word is present), because news headlines
 * borrow regional words now and then. The model may refine the answer on the real path; mock mode uses this alone.
 */
import type { PostLang } from '../types.js'
import { words } from './text.js'

const LISTS: Record<PostLang, ReadonlySet<string>> = {
  id: new Set(
    'yang dan di ke dari ini itu tidak dengan untuk akan sudah ada juga karena pada kami saya bisa belum lagi oleh bagi telah dalam para atau agar hingga warga tersebut menjadi masih kata ketika setelah sedang harus bahwa banyak tidak apakah benarkah mengapa bagaimana'.split(' '),
  ),
  jv: new Set(
    'ora aku kowe sing wis ana iki kuwi karo opo piye ngene lho banget dhewe durung isih nek ning saka menyang kula panjenengan sampun dereng wonten nggih mboten matur nuwun sanget lur omah dalan banyune kebanjiran mergo amarga arep lagi wae ojo aja enggal sedulur mas mbak rek neng podo ono ngungsi wes gak ae mung kabeh'.split(' '),
  ),
  su: new Set(
    'abdi teu aya nu jeung ieu eta kumaha sareng pisan mah atuh euy naon tiasa parantos hatur nuhun punten akang teteh geus bade mangga rek kitu oge dieu bae nya urang sim kuring maneh anjeun kamari ayeuna hoyong teh deui keur sabaraha ulah'.split(' '),
  ),
  min: new Set(
    'ambo awak indak ado alah nan jo baa kaba sanak uni lai bana iko apo sajo untuak dek nio tarimo salamaik ciek rancak bagai ndak tibo pai dima lah kok samo urang kini ko pamarintah baru indaklah ampek'.split(' '),
  ),
  en: new Set(
    'the and is are of to in for with this that not was has have from on at by will be it its an or but after residents people they there what when which who would could should been were'.split(' '),
  ),
}
/** words that are function words in two lists count for neither (e.g. 'urang' su/min, 'kini' id/min) */
const SHARED = new Set(['urang', 'kini', 'lagi', 'ada', 'ado', 'rek'])

export interface LangGuess {
  lang: PostLang
  /** 0..1 */
  confidence: number
  /** hits per language, for the selftest and reasons */
  hits: Record<PostLang, number>
}

export function detectLang(text: string, hint: PostLang = 'id'): LangGuess {
  const hits: Record<PostLang, number> = { id: 0, jv: 0, su: 0, min: 0, en: 0 }
  for (const w of words(text)) {
    if (SHARED.has(w)) continue
    for (const l of Object.keys(LISTS) as PostLang[]) if (LISTS[l].has(w)) hits[l]++
  }
  const total = hits.id + hits.jv + hits.su + hits.min + hits.en
  if (total === 0) return { lang: hint, confidence: 0.3, hits }
  // a regional language / English needs clear evidence and at least as many hits as Indonesian; the most hits wins
  let best: PostLang = 'id'
  let bestHits = -1
  for (const l of ['jv', 'su', 'min', 'en'] as const) {
    const h = hits[l]
    const clear = h >= 2 || (h >= 1 && hits.id === 0)
    if (clear && h >= hits.id && h > bestHits) {
      best = l
      bestHits = h
    }
  }
  const confidence = Math.min(0.95, Math.round((0.4 + (0.55 * hits[best]) / total) * 100) / 100)
  return { lang: best, confidence, hits }
}

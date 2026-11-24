import type { Lang } from '../../lib/i18n'
import type { Bi } from './strings'

export function briefingLines(leader: string, items: readonly { title: Bi; detail: Bi | null }[], lang: Lang) {
  const intro = lang === 'id' ? `Briefing untuk ${leader}, ${items.length} butir.` : `Briefing for the ${leader}, ${items.length} items.`
  return [intro, ...items.map((item, i) => `${lang === 'id' ? 'Butir' : 'Item'} ${i + 1}. ${item.title[lang]}. ${item.detail ? `${item.detail[lang]}.` : ''}`)]
    .map((text) => ({ speaker: 'ai', text }))
}

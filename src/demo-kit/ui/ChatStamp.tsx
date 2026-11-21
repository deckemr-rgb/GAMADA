/**
 * ChatStamp — the time + delivery ticks of one chat bubble ("07.12 ✓✓"). Its own tiny module so a product that draws
 * its own bubbles (Sapa Warga's citizen phone) shares it with ChatThread without loading the whole chat. Styles:
 * chat.css (.dk-chat-meta / .dk-chat-tick).
 */
import { useI18n } from '../../lib/i18n'

export type ChatStatus = 'sent' | 'delivered' | 'read'
export const STAMP_S = {
  id: { sent: 'terkirim', delivered: 'tersampaikan', read: 'dibaca' },
  en: { sent: 'sent', delivered: 'delivered', read: 'read' },
} as const
/** world minutes → "07.12" (ID) / "07:12" (EN) */
export const stampTime = (m: number, lang: 'id' | 'en'): string => {
  const x = ((Math.floor(m) % 1440) + 1440) % 1440
  return `${String(Math.floor(x / 60)).padStart(2, '0')}${lang === 'id' ? '.' : ':'}${String(x % 60).padStart(2, '0')}`
}

/** renders nothing without a time or a status */
export function ChatStamp({ at, status }: { at?: number; status?: ChatStatus }) {
  const { lang } = useI18n()
  if (at === undefined && !status) return null
  return (
    <span className="dk-chat-meta">
      {at !== undefined && <time>{stampTime(at, lang)}</time>}
      {status && (
        <span className={`dk-chat-tick is-${status}`}>
          <span aria-hidden="true">{status === 'sent' ? '✓' : '✓✓'}</span>
          <span className="dk-sr">{STAMP_S[lang][status]}</span>
        </span>
      )}
    </span>
  )
}

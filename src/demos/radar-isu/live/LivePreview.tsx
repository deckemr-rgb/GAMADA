/**
 * radar-isu/live/LivePreview.tsx — "Buka sumber" of a LIVE row (lazy). Unlike the simulation's SimSourcePreview it
 * shows only what Radar keeps (publisher, time, headline, snippet in the original language, metrics, the matched
 * keyword) and leaves the page only through ONE explicit link, "Buka di situs asli", a real <a target="_blank"
 * rel="noopener noreferrer nofollow"> with an external marker. No embed, no media download: the thumbnail is the
 * Tahap 11 SVG illustration. The presenter can file an erasure request (UU PDP) from here.
 */
import { useEffect, useState } from 'react'
import { Badge, Button, Icon, Modal } from '../../../demo-kit/ui'
import { compact } from '../../../demo-kit/viz/format'
import { PlatformGlyph } from '../../../demo-kit/sources/PlatformGlyph'
import { PostThumb } from '../../../demo-kit/sources/PostThumb'
import { displayPublisher } from '../../../demo-kit/sources/platforms'
import type { SourceRow } from '../../../demo-kit/sources/rows'
import { fillL, useLiveStr } from './strings'
import type { PostWire } from './types'

/** a real http(s) link only (anything else is never rendered as a link) */
export const safeHref = (url: string): string | null => {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

const when = (iso: string | undefined, lang: 'id' | 'en'): string => {
  if (!iso) return '–'
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return '–'
  return `${d.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} WIB`
}

export interface LivePreviewProps {
  row: SourceRow | null
  /** the wire record behind the row (collectedAt, keyword, reach estimate), when it is a post */
  post: PostWire | null
  /** the data badge of the live view ("Data live · diperbarui …" or "Data uji" in mock mode) */
  badge: string
  /** mock mode: the address belongs to a fictional .example outlet (said in the preview) */
  test?: boolean
  onClose: () => void
  /** presenter only: file an erasure request for this url */
  onErase?: (url: string) => Promise<string | null>
}

export default function LivePreview({ row, post, badge, test = false, onClose, onErase }: LivePreviewProps) {
  const { t, lang } = useLiveStr()
  const [erase, setErase] = useState<'idle' | 'busy' | 'done' | string>('idle')
  useEffect(() => setErase('idle'), [row?.id])
  const href = row ? safeHref(row.url) : null
  const pub = row ? displayPublisher(row.publisher, row.publisherKind) : ''
  const e = row?.engagement
  let host = ''
  try {
    host = href ? new URL(href).host : ''
  } catch {
    host = ''
  }
  return (
    <Modal
      open={!!row}
      onClose={onClose}
      title={t.previewTitle}
      description={t.previewLead}
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose} data-testid="lv-preview-back">
          {t.previewBack}
        </Button>
      }
    >
      {row && (
        <div className="dk-ri-lvp" data-testid="lv-preview" data-origin={row.origin}>
          <div className="dk-ri-lvp-top">
            <PlatformGlyph platform={row.platform} />
            <b className="dk-ri-lvp-pub">{pub}</b>
            {host && <code className="dk-ri-lvp-host">{host}</code>}
            <Badge tone="accent">{badge}</Badge>
          </div>
          <div className="dk-ri-lvp-body">
            <PostThumb spec={row.thumbnail} platform={row.platform} width={176} className="dk-ri-lvp-thumb" />
            <div>
              {row.title && <h3 className="dk-ri-lvp-title">{row.title[lang]}</h3>}
              {row.excerpt[lang] && (!row.title || row.title[lang] !== row.excerpt[lang]) && <p className="dk-ri-lvp-text">{row.excerpt[lang]}</p>}
              <p className="dk-ri-lvp-meta dk-num">
                {fillL(t.previewPublished, { t: when(row.publishedAt, lang) })}
                {post ? ` · ${fillL(t.previewCollected, { t: when(post.collectedAt, lang) })}` : ''}
              </p>
              <p className="dk-ri-lvp-meta dk-num">
                {e && (
                  <>
                    {compact(e.views, lang)} {lang === 'id' ? 'tayangan' : 'views'} · {compact(e.likes, lang)} {lang === 'id' ? 'suka' : 'likes'} · {compact(e.comments, lang)} {lang === 'id' ? 'komentar' : 'comments'} ·{' '}
                  </>
                )}
                {row.reach > 0 && `${lang === 'id' ? 'jangkauan' : 'reach'} ${compact(row.reach, lang)}`}
              </p>
              {post?.reachEstimated && <p className="dk-ri-lvp-note">{t.previewEstimated}</p>}
              {post?.matchedKeyword && <p className="dk-ri-lvp-note">{fillL(t.previewKeyword, { k: post.matchedKeyword })}</p>}
              {lang === 'en' && <p className="dk-ri-lvp-note">{t.origLang}</p>}
              {test && <p className="dk-ri-lvp-note" data-testid="lv-preview-test">{t.previewTest}</p>}
              {row.publisherKind === 'warga' && <p className="dk-ri-lvp-note" data-testid="lv-preview-masked">{t.previewMasked}</p>}
            </div>
          </div>
          {href && (
            <a className="dk-ri-lvp-out" href={href} target="_blank" rel="noopener noreferrer nofollow" data-testid="lv-preview-open">
              {t.openOriginal}
              <Icon name="external" size={15} />
              <span className="dk-sr">{t.openOriginalSr}</span>
            </a>
          )}
          {/* kept after a successful erasure (the post is gone from the store, the confirmation stays) */}
          {onErase && (post || erase !== 'idle') && (
            <div className="dk-ri-lvp-erase">
              <p className="dk-ri-lvp-note">{t.eraseNote}</p>
              {erase === 'done' ? (
                <p role="status">{t.erased}</p>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  busy={erase === 'busy'}
                  onClick={() => {
                    setErase('busy')
                    void onErase(post?.url ?? row.url).then((err) => setErase(err ? err : 'done'))
                  }}
                  data-testid="lv-preview-erase"
                >
                  {t.erase}
                </Button>
              )}
              {erase !== 'idle' && erase !== 'busy' && erase !== 'done' && <p role="alert">{fillL(t.eraseFailed, { c: erase })}</p>}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

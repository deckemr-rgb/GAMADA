/**
 * demo-kit/sources/SimSourcePreview.tsx — "Buka sumber" lands here: an in-demo mock-up of the source page on its
 * fictional `.example` address (owner decision Tahap 11 #3), with a SIMULASI / SIMULATION watermark across the page.
 * It never navigates to or fetches any website: there is no link, the address is text in a fake address bar, and
 * "Salin alamat" only copies it. Articles get a masthead layout, social posts a post layout; a citizen handle stays
 * masked. "Kembali" and the close button return focus to the opener.
 */
import { useEffect, useState } from 'react'
import { Badge, Button, Icon, Modal } from '../ui'
import { clockWib, compact } from '../viz/format'
import { PlatformGlyph } from './PlatformGlyph'
import { PostThumb } from './PostThumb'
import { displayPublisher, displayUrl, isSimUrl, urlHasPseudonym } from './platforms'
import { durationText } from './rows'
import { fillStr, metricUnit, useSourceStr } from './strings'
import type { SimSourcePreviewProps } from './types'
import './sources.css'

function splitUrl(url: string): { host: string; path: string } {
  try {
    const u = new URL(url)
    return { host: u.host, path: `${u.pathname}${u.search}` }
  } catch {
    return { host: url, path: '' }
  }
}

const initials = (s: string) =>
  s
    .replace(/^@/, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?'

export function SimSourcePreview({ open, onClose, row, returnFocus }: SimSourcePreviewProps) {
  const { t, lang } = useSourceStr()
  const [copy, setCopy] = useState<'idle' | 'ok' | 'fail'>('idle')
  useEffect(() => setCopy('idle'), [row?.id])
  const onCopy = () => {
    if (!row) return
    try {
      const p = navigator.clipboard?.writeText(displayUrl(row.url, row.publisherKind))
      if (!p) return setCopy('fail')
      p.then(
        () => setCopy('ok'),
        () => setCopy('fail'),
      )
    } catch {
      setCopy('fail')
    }
  }
  // a non-simulated link is never shown as a page here (live sources get their own, official embed later)
  const sim = !!row && (row.origin === 'sim' ? isSimUrl(row.url) || !row.url : false)
  const article = !!row && (row.platform === 'news' || row.platform === 'web')
  const pub = row ? displayPublisher(row.publisher, row.publisherKind) : ''
  const { host, path } = row ? splitUrl(displayUrl(row.url, row.publisherKind)) : { host: '', path: '' }
  const e = row?.engagement
  const dur = row?.thumbnail?.kind === 'video' && row.thumbnail.durationSec ? durationText(row.thumbnail.durationSec) : null
  return (
    <Modal
      open={open && !!row}
      onClose={onClose}
      title={t.previewDialog}
      description={t.previewLead}
      size="lg"
      returnFocus={returnFocus}
      footer={
        <Button variant="secondary" onClick={onClose} data-testid="src-preview-back">
          {t.previewBack}
        </Button>
      }
    >
      {row && (
        <div className="dk-src-prev" data-testid="src-preview" data-url={row.url} data-sim={sim ? 'true' : 'false'}>
          <div className="dk-src-prev-bar">
            <span className="dk-src-prev-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="dk-src-prev-addr-l">{t.previewAddress}</span>
            <span className="dk-src-prev-addr" data-testid="src-preview-url">
              <Icon name="globe" size={14} />
              <code>
                <b>{host}</b>
                {path}
              </code>
            </span>
            <Badge tone="warn">{t.previewDomain}</Badge>
            <Button size="sm" variant="ghost" icon="copy" onClick={onCopy}>
              {copy === 'ok' ? t.copied : copy === 'fail' ? t.copyFail : t.copyLink}
            </Button>
            <span className="dk-sr" aria-live="polite">
              {copy === 'ok' ? t.copied : copy === 'fail' ? t.copyFail : ''}
            </span>
          </div>
          <div className={`dk-src-prev-page${article ? ' is-article' : ' is-post'}`}>
            <div className="dk-src-prev-wm" aria-hidden="true" data-testid="src-preview-watermark">
              <span>{t.simWatermark}</span>
              <span>{t.simWatermark}</span>
              <span>{t.simWatermark}</span>
            </div>
            {article ? (
              <>
                <div className="dk-src-prev-mast">
                  <span className="dk-src-prev-outlet">{pub}</span>
                  <span className="dk-src-prev-flag">
                    {t.previewNotReal} · {t.simBadge}
                  </span>
                </div>
                {row.title && <h3 className="dk-src-prev-title">{row.title[lang]}</h3>}
                <p className="dk-src-prev-by dk-num">
                  {fillStr(t.previewBy, { p: pub })} · <time dateTime={row.publishedAt}>{fillStr(t.previewPublished, { t: clockWib(row.at, lang, true) })}</time>
                </p>
                <PostThumb spec={row.thumbnail} platform={row.platform} width={420} className="dk-src-prev-img" />
                {row.excerpt[lang] && <p className="dk-src-prev-body">{row.excerpt[lang]}</p>}
              </>
            ) : (
              <>
                <div className="dk-src-prev-post">
                  <span className="dk-src-prev-av" aria-hidden="true">
                    {initials(pub)}
                  </span>
                  <span className="dk-src-prev-who">
                    <b>{pub}</b>
                    <span className="dk-src-prev-meta">
                      <PlatformGlyph platform={row.platform} /> · <time dateTime={row.publishedAt}>{clockWib(row.at, lang, true)}</time>
                    </span>
                  </span>
                  <Badge>{t.simBadge}</Badge>
                </div>
                {row.title && <h3 className="dk-src-prev-title is-post">{row.title[lang]}</h3>}
                {row.excerpt[lang] && <p className="dk-src-prev-body">{row.excerpt[lang]}</p>}
                {row.thumbnail && row.thumbnail.kind !== 'text' && <PostThumb spec={row.thumbnail} platform={row.platform} width={420} className="dk-src-prev-img" />}
                {dur && <p className="dk-src-prev-meta dk-num">{fillStr(t.duration, { d: dur })}</p>}
              </>
            )}
            <p className="dk-src-metrics dk-num">
              {e && (
                <>
                  <span>
                    <b>{compact(e.views, lang)}</b> {metricUnit(t, 'views', e.views)}
                  </span>
                  <span>
                    <b>{compact(e.likes, lang)}</b> {metricUnit(t, 'likes', e.likes)}
                  </span>
                  <span>
                    <b>{compact(e.comments, lang)}</b> {metricUnit(t, 'comments', e.comments)}
                  </span>
                  <span>
                    <b>{compact(e.shares, lang)}</b> {metricUnit(t, 'shares', e.shares)}
                  </span>
                </>
              )}
              {row.reach > 0 && <span>{fillStr(t.reachShort, { n: compact(row.reach, lang) })}</span>}
            </p>
            {row.publisherKind === 'warga' && urlHasPseudonym(row.url) && (
              <p className="dk-src-note" data-testid="src-preview-pseudo">
                {t.previewPseudo}
              </p>
            )}
            <p className="dk-src-note">{t.simNote}</p>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default SimSourcePreview

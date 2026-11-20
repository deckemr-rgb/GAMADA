/**
 * demo-kit/sources/PostPreviewCard.tsx — preview card of one post: the illustration thumbnail (video duration for
 * YouTube / TikTok), channel type, publisher (a citizen handle masked), time, headline and text, and its metrics
 * (views, likes, comments, shares, reach), with "Buka sumber" opening the in-demo preview.
 */
import { Badge, Button } from '../ui'
import { clockWib, compact } from '../viz/format'
import { PlatformGlyph } from './PlatformGlyph'
import { PostThumb } from './PostThumb'
import { displayPublisher } from './platforms'
import { durationText } from './rows'
import { fillStr, metricUnit, useSourceStr } from './strings'
import type { PostPreviewCardProps } from './types'
import './sources.css'

export function PostPreviewCard({ row, onOpen, compact: small = false, className }: PostPreviewCardProps) {
  const { t, lang } = useSourceStr()
  const pub = displayPublisher(row.publisher, row.publisherKind)
  const e = row.engagement
  const k = row.thumbnail?.kind ?? 'text'
  const kind = k === 'video' ? t.videoPost : k === 'photo' ? t.photoPost : k === 'article' ? t.articlePost : t.textPost
  const dur = k === 'video' && row.thumbnail?.durationSec ? durationText(row.thumbnail.durationSec) : null
  return (
    <article className={`dk-src-card${small ? ' is-compact' : ''}${className ? ` ${className}` : ''}`} data-id={row.id} data-platform={row.platform} data-testid="src-card" aria-label={`${t.previewTitle}: ${pub}`}>
      <div className="dk-src-card-in">
      <PostThumb spec={row.thumbnail} platform={row.platform} width={small ? 112 : 176} className="dk-src-card-thumb" />
      <div className="dk-src-card-body">
        <div className="dk-src-card-top">
          <PlatformGlyph platform={row.platform} />
          <span className="dk-src-pub">{pub}</span>
          <time className="dk-num" dateTime={row.publishedAt}>
            {clockWib(row.at, lang)}
          </time>
          {row.firstPost && <Badge tone="warn">{t.firstPost}</Badge>}
        </div>
        <p className="dk-src-card-kind">
          {kind}
          {dur ? ` · ${fillStr(t.duration, { d: dur })}` : ''}
        </p>
        {row.title && <h4 className="dk-src-card-title">{row.title[lang]}</h4>}
        {(!row.title || row.title[lang] !== row.excerpt[lang]) && row.excerpt[lang] && <p className="dk-src-text dk-src-card-text">{row.excerpt[lang]}</p>}
        <ul className="dk-src-metrics dk-num" aria-label={t.colEngagement}>
          {e && (
            <>
              <li>
                <b>{compact(e.views, lang)}</b> {metricUnit(t, 'views', e.views)}
              </li>
              <li>
                <b>{compact(e.likes, lang)}</b> {metricUnit(t, 'likes', e.likes)}
              </li>
              <li>
                <b>{compact(e.comments, lang)}</b> {metricUnit(t, 'comments', e.comments)}
              </li>
              <li>
                <b>{compact(e.shares, lang)}</b> {metricUnit(t, 'shares', e.shares)}
              </li>
            </>
          )}
          <li>{fillStr(t.reachShort, { n: compact(row.reach, lang) })}</li>
        </ul>
        {onOpen && row.url && (
          <div>
            <Button size="sm" variant="ghost" icon="eye" onClick={() => onOpen(row)} aria-label={fillStr(t.openSourceOf, { p: pub })} data-testid="src-card-open">
              {t.openSource}
            </Button>
          </div>
        )}
      </div>
      </div>
    </article>
  )
}

export default PostPreviewCard

/**
 * radar-isu/live/LiveView.tsx — the Pantauan Live tab on the collector's data (lazy; opened only by "Lihat data live").
 * It renders the SAME Tahap 11 panels as the simulation (SourceTable, PostPreviewCard, PlatformBreakdown,
 * SpreadTimeline, FactCheckPanel, IssueChoropleth, SourceHealthPanel), fed by the live store through map.ts, plus:
 *  - the narratives to check (live HoaxAlerts, score ≥ 0.6): always "Perlu verifikasi" unless a human reviewed the
 *    story against a matching fact check (invariant 7, re-checked by map.ts);
 *  - the honest state of the sources that are not live (reason + alternative from the server);
 *  - presenter mode (search, review, erasure), only for ?presenter=1 on a collector with a presenter token.
 * "Buka sumber" on a live row opens LivePreview (one explicit external link), never SimSourcePreview.
 * Tour chapter 6 never reaches this view: it is opened by an explicit click only.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Badge, Button, Drawer, Icon, LoadingText } from '../../../demo-kit/ui'
import { clockWib, compact } from '../../../demo-kit/viz/format'
import { useWorld, type WorldState } from '../../../demo-kit/world'
import { nowToMinute } from '../../../demo-kit/world/timemap'
import type { FactCheck, Platform, TimeMap } from '../../../demo-kit/world/types'
import { GlyphSvg } from '../../../demo-kit/sources/glyphs'
import { PLATFORMS, PLATFORM_LABEL, displayPublisher } from '../../../demo-kit/sources/platforms'
import { rowOfFactCheck, rowOfMention, type SourceRow } from '../../../demo-kit/sources/rows'
import { SourceTable } from '../../../demo-kit/sources/SourceTable'
import { PostPreviewCard } from '../../../demo-kit/sources/PostPreviewCard'
import { PlatformBreakdown } from '../../../demo-kit/sources/PlatformBreakdown'
import { SpreadTimeline } from '../../../demo-kit/sources/SpreadTimeline'
import { FactCheckPanel } from '../../../demo-kit/sources/FactCheckPanel'
import { IssueChoropleth } from '../../../demo-kit/sources/IssueChoropleth'
import { SourceHealthPanel } from '../../../demo-kit/sources/SourceHealthPanel'
import { topicName } from '../strings'
import { getRadarUi, presenterToken, subscribeRadarUi } from './probe'
import { erase, isRegionId, liveStore, loadStory, review, search, signIn, signOut, startLive } from './index'
import { breakdownOf, evidenceOf, factCheckToWorld, hoaxLabelOk, hoaxOfStory, isLiveAvailability, kecOf, liveMapOf, postToMention, statusToRow, storyPosts, storyToWorld } from './map'
import LivePreview from './LivePreview'
import { PresenterBar, PresenterSignIn } from './Presenter'
import { AVAIL_LABEL, fillL, useLiveStr } from './strings'
import type { PostWire, RegionId, StoryWire } from './types'
import './live.css'

const selRegion = (s: WorldState) => s.region
const useLive = () => useSyncExternalStore(liveStore.subscribe, liveStore.get, liveStore.get)
const useUi = () => useSyncExternalStore(subscribeRadarUi, getRadarUi, getRadarUi)

/** the presenter asked for presenter mode on this page (?presenter=1) or signed in earlier in this tab */
const presenterWanted = (): boolean => presenterToken() !== null || new URLSearchParams(window.location.search).get('presenter') === '1'

export default function LiveView() {
  const { t, lang } = useLiveStr()
  const region = useWorld(selRegion)
  const st = useLive()
  const ui = useUi()
  const health = ui.health
  const rid = region.id
  const supported = isRegionId(rid) && !!health?.regions.includes(rid)
  const wantPresenter = !!health?.presenter && presenterWanted()

  useEffect(() => {
    if (supported) void startLive(rid as RegionId, wantPresenter)
  }, [rid, supported]) // eslint-disable-line react-hooks/exhaustive-deps

  // "N menit lalu" and the panels' "now" move with the real clock
  const [tick, setTick] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const map = useMemo(() => liveMapOf(st.day), [st.day])
  const mentions = useMemo(
    () =>
      Object.values(st.posts)
        .map((p) => postToMention(p, map))
        .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
    [st.posts, map],
  )
  // never hide a post because the browser clock runs behind the server
  const now = useMemo(() => mentions.reduce((m, x) => Math.max(m, x.at), nowToMinute(map, tick)), [mentions, map, tick])
  const rows = useMemo(() => mentions.map((m) => rowOfMention(m)), [mentions])
  const stories = useMemo(() => Object.values(st.stories).sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)), [st.stories])
  const alerts = useMemo(() => stories.map((s) => hoaxOfStory(s, st.posts, map)).filter((h) => h !== null), [stories, st.posts, map])
  const sourcesWire = useMemo(() => Object.values(st.sources), [st.sources])
  const statuses = useMemo(() => sourcesWire.map((s) => statusToRow(s, map)), [sourcesWire, map])
  const notLive = useMemo(() => sourcesWire.filter((s) => !isLiveAvailability(s.availability)), [sourcesWire])
  const liveRunning = sourcesWire.filter((s) => isLiveAvailability(s.availability) && (s.status === 'ok' || s.status === 'lambat')).length
  const slices = useMemo(() => breakdownOf(mentions, PLATFORMS), [mentions])
  const kec = useMemo(() => kecOf(mentions), [mentions])
  const [pick, setPick] = useState<Platform | 'all'>('all')
  // every panel says what it shows: live data with its update time, or test data in mock mode (spec §7.3 badge rule)
  // the time is the last update the frame badge counts from (newest collected post), else the clock
  const updatedMs = ui.updatedAt ? Date.parse(ui.updatedAt) : Number.NaN
  const badge = dataBadgeOf(st.mode, Number.isFinite(updatedMs) ? nowToMinute(map, updatedMs) : nowToMinute(map, tick), t, lang)

  /* ---------------------------------------------------------------- story drawer + preview */
  const [storyId, setStoryId] = useState<string | null>(null)
  const [storyLoading, setStoryLoading] = useState(false)
  const openStory = useCallback((id: string) => {
    setStoryId(id)
    setStoryLoading(true)
    void loadStory(id).finally(() => setStoryLoading(false))
  }, [])
  const [preview, setPreview] = useState<SourceRow | null>(null)
  const onOpen = useCallback((r: SourceRow) => setPreview(r), [])
  const story = storyId ? (st.stories[storyId] ?? null) : null

  /* ---------------------------------------------------------------- presenter */
  const signedIn = st.presenter.signedIn && presenterToken() !== null
  const regionId = rid as RegionId
  const onSignIn = useCallback((tok: string) => void signIn(tok, regionId), [regionId])
  const onSignOut = useCallback(() => signOut(regionId, !!health?.publicCache), [regionId, health?.publicCache])
  const onSearch = useCallback((kw: string[]) => void search(kw, regionId), [regionId])

  if (!supported) {
    return (
      <div className="dk-ri-lv" data-testid="ri-live-view" data-status="region">
        <p className="dk-ri-lv-note" role="status">
          {fillL(t.regionOff, { r: region.shortName, l: (health?.regions ?? []).join(', ') || '–' })}
        </p>
      </div>
    )
  }

  return (
    <div className="dk-ri-lv" data-testid="ri-live-view" data-status={st.status} data-mode={st.mode}>
      <header className="dk-ri-lv-h">
        <h2 className="dk-ri-h2">{t.title}</h2>
        <p className="dk-ri-lead">{st.mode === 'mock' ? t.leadMock : fillL(t.lead, { r: region.shortName })}</p>
      </header>

      {(st.status === 'needs-token' || (wantPresenter && !signedIn)) && <PresenterSignIn error={st.presenter.error} onSubmit={onSignIn} />}
      {signedIn && st.status !== 'needs-token' && <PresenterBar region={region.shortName} job={st.job} error={st.presenter.error} onSearch={onSearch} onSignOut={onSignOut} />}

      {st.status === 'connecting' ? (
        <LoadingText>{t.connecting}</LoadingText>
      ) : st.status === 'needs-token' ? null : (
        <>
          <p className="dk-ri-lv-sum dk-num" data-testid="lv-summary">
            <Icon name="pulse" size={13} /> {fillL(t.summary, {
              p: mentions.length === 1 ? t.posts1 : fillL(t.postsN, { n: mentions.length }),
              s: stories.length === 1 ? t.stories1 : fillL(t.storiesN, { n: stories.length }),
              l: liveRunning,
              n: sourcesWire.length,
            })}
          </p>

          {alerts.length > 0 && (
            <section className="dk-ri-lv-sec" aria-labelledby="lv-alerts-h">
              <h3 id="lv-alerts-h" className="dk-ri-lv-h3">
                {t.alertsTitle}
              </h3>
              <ul className="dk-ri-lv-list">
                {alerts.map((h) => {
                  const s = st.stories[h.storyId ?? '']
                  const labelled = !!s && hoaxLabelOk(s)
                  return (
                    <li key={h.id} className="dk-ri-lv-alert" data-testid="lv-alert" data-review={labelled ? 'hoaks' : 'perlu-verifikasi'}>
                      <div className="dk-ri-lv-alert-h">
                        <Badge tone={labelled ? 'danger' : 'warn'}>{labelled ? t.reviewedHoax : t.needsCheck}</Badge>
                        <span className="dk-num">{fillL(t.alertScore, { s: Math.round(h.score * 100) })}</span>
                      </div>
                      <p className="dk-ri-lv-claim">
                        “{h.claim[lang]}”<ClaimOrig claim={h.claim} />
                      </p>
                      {h.evidence && <p className="dk-ri-lv-note">{h.evidence[lang]}</p>}
                      <p className="dk-ri-lv-note dk-num">
                        {fillL(t.alertSpread, { n: h.spreadPerHour })} · {h.accounts.map((a, i) => displayPublisher(a, h.sourcePosts?.[i]?.publisherKind)).join(', ')}
                      </p>
                      <Button size="sm" variant="secondary" iconEnd="forward" onClick={() => h.storyId && openStory(h.storyId)} data-testid="lv-alert-open">
                        {t.alertOpen}
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <p className="dk-ri-lv-note">{t.hoaxRule}</p>
            </section>
          )}

          <section className="dk-ri-lv-sec" aria-labelledby="lv-stories-h">
            <h3 id="lv-stories-h" className="dk-ri-lv-h3">
              {t.storiesTitle} <span className="dk-num">({stories.length})</span>
            </h3>
            {stories.length ? (
              <ul className="dk-ri-lv-list">
                {stories.map((s) => (
                  <li key={s.id} data-story={s.id}>
                    <StoryButton s={s} map={map} posts={st.posts} onOpen={openStory} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dk-ri-lv-note">{t.storiesNone}</p>
            )}
          </section>

          <div className="dk-ri-lv-two">
            <PlatformBreakdown slices={slices} onPick={setPick} dataBadge={badge} />
            <div className="dk-ri-lv-health">
              <SourceHealthPanel statuses={statuses} now={now} dataBadge={badge} />
              {notLive.length > 0 && (
                <section className="dk-ri-lv-avail" data-testid="lv-avail" aria-labelledby="lv-avail-h">
                  <h3 id="lv-avail-h" className="dk-ri-lv-h3">
                    {t.availTitle}
                  </h3>
                  <ul className="dk-ri-lv-list">
                    {notLive.map((s) => (
                      <li key={s.adapterId} data-adapter={s.adapterId} data-availability={s.availability}>
                        <b>{s.label[lang]}</b> <Badge>{AVAIL_LABEL[s.availability][lang]}</Badge>
                        {s.reason && <span className="dk-ri-lv-note"> {s.reason[lang]}</span>}
                        {s.alternative && <span className="dk-ri-lv-note"> {fillL(t.alternative, { a: s.alternative[lang] })}</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="dk-ri-lv-note">{t.availNote}</p>
                </section>
              )}
            </div>
          </div>

          <IssueChoropleth regionId={rid} counts={kec.counts} kecamatan={region.kecamatan} unplaced={kec.unplaced} dataBadge={badge} />
          {rows.length ? (
            <SourceTable key={`lv|${pick}`} rows={rows} caption={t.allSources} captionKind="plain" now={now} onOpen={onOpen} initialPlatform={pick} idPrefix="lv-src" dataBadge={badge} />
          ) : (
            <p className="dk-ri-lv-note" data-testid="lv-empty">
              {t.emptyPosts}
            </p>
          )}
          <p className="dk-ri-foot">
            <Icon name="info" size={14} /> {fillL(t.storeNote, { d: health?.retentionDays ?? 30 })} {lang === 'en' ? t.origLang : ''}
          </p>
        </>
      )}

      <Drawer open={!!storyId} onClose={() => setStoryId(null)} title={story ? story.claim[lang].slice(0, 90) : t.storyEyebrow} eyebrow={t.storyEyebrow} width={760} className="dk-ri-srcdrawer dk-ri-lvd">
        {story ? (
          <LiveStoryView s={story} now={now} loading={storyLoading} regionId={rid} kecamatan={region.kecamatan} onOpen={onOpen} presenter={signedIn} badge={badge} />
        ) : (
          <LoadingText>{t.storyLoading}</LoadingText>
        )}
      </Drawer>
      <LivePreview row={preview} post={preview ? (st.posts[preview.id] ?? null) : null} badge={badge} test={st.mode === 'mock'} onClose={() => setPreview(null)} onErase={signedIn ? erase : undefined} />
    </div>
  )
}

/** "Data uji" in mock mode, else "Data live · diperbarui HH.MM" (the newest post or the clock) */
function dataBadgeOf(mode: string | null | undefined, now: number, t: ReturnType<typeof useLiveStr>['t'], lang: 'id' | 'en'): string {
  return mode === 'mock' ? t.testBadge : fillL(t.liveBadge, { t: clockWib(now, lang) })
}

/** EN screen, a claim the server did not translate (mock enrichment copies the headline): say so next to it */
function ClaimOrig({ claim }: { claim: { id: string; en: string } }) {
  const { t, lang } = useLiveStr()
  if (lang !== 'en' || claim.en !== claim.id) return null
  return <span className="dk-ri-lv-orig"> ({t.claimOrig})</span>
}

function StoryButton({ s, map, posts, onOpen }: { s: StoryWire; map: TimeMap; posts: Readonly<Record<string, PostWire>>; onOpen: (id: string) => void }) {
  const { t, lang } = useLiveStr()
  const first = storyToWorld(s, map).firstSeen
  // distinct publishers among the posts this browser holds (a story needs ≥ 2 of them)
  const publishers = new Set(s.sources.map((id) => posts[id]?.publisher ?? id)).size
  return (
    <button type="button" className="dk-ri-lv-story" onClick={() => onOpen(s.id)} aria-label={fillL(t.storyOpen, { c: s.claim[lang] })} data-testid="lv-story-open">
      <span className="dk-ri-lv-story-t">
        {topicName(s.topic, lang)} {hoaxLabelOk(s) ? <Badge tone="danger">{t.reviewedHoax}</Badge> : s.hoaxLikelihood >= 0.6 ? <Badge tone="warn">{t.needsCheck}</Badge> : null}
      </span>
      <span className="dk-ri-lv-story-c">
        “{s.claim[lang]}”<ClaimOrig claim={s.claim} />
      </span>
      <span className="dk-ri-lv-story-m dk-num">
        {s.platformBreakdown.slice(0, 4).map((p) => (
          <span key={p.platform} className="dk-ri-lv-story-p">
            <GlyphSvg platform={p.platform} size={13} /> {PLATFORM_LABEL[p.platform][lang]}
          </span>
        ))}{' '}
        {fillL(t.storyMeta, { n: s.sources.length, p: publishers, t: clockWib(first, lang), r: compact(s.reach, lang) })}
      </span>
      <Icon name="forward" size={14} />
    </button>
  )
}

function LiveStoryView({
  s,
  now,
  loading,
  regionId,
  kecamatan,
  onOpen,
  presenter,
  badge,
}: {
  s: StoryWire
  now: number
  loading: boolean
  regionId: string
  kecamatan: readonly { id: string; name: string }[]
  onOpen: (r: SourceRow) => void
  presenter: boolean
  badge: string
}) {
  const { t, lang } = useLiveStr()
  const st = useLive()
  const map = useMemo(() => liveMapOf(st.day), [st.day])
  const story = useMemo(() => storyToWorld(s, map), [s, map])
  const ms = useMemo(() => storyPosts(s, st.posts, map), [s, st.posts, map])
  const rows = useMemo(() => ms.map((m, i) => rowOfMention(m, i === 0)), [ms])
  const checks = useMemo<FactCheck[]>(() => s.factChecks.map((f) => factCheckToWorld(f, map, s.lastSeenAt)), [s, map])
  const steps = useMemo(() => evidenceOf(story, ms, checks), [story, ms, checks])
  const kec = useMemo(() => kecOf(ms), [ms])
  const labelled = hoaxLabelOk(s)
  const [pick, setPick] = useState<Platform | 'all'>('all')
  const first = rows[0]
  const biggest = rows.reduce<SourceRow | null>((a, r) => (!a || r.reach > a.reach ? r : a), null)
  const openCheck = useCallback((c: FactCheck) => onOpen(rowOfFactCheck(c)), [onOpen])
  const [revErr, setRevErr] = useState<string | null>(null)
  const [revBusy, setRevBusy] = useState(false)
  const matching = s.factChecks.filter((f) => f.verdict === 'salah' || f.verdict === 'menyesatkan')
  return (
    <div className="dk-ri-lv-story-v" data-testid="lv-story" data-story={s.id} data-review={labelled ? 'hoaks' : 'perlu-verifikasi'}>
      <header className="dk-ri-lv-alert-h">
        <h3 className="dk-ri-lv-claim">
          “{s.claim[lang]}”<ClaimOrig claim={s.claim} />
        </h3>
        <Badge tone={labelled ? 'danger' : 'warn'}>{labelled ? t.reviewedHoax : t.needsCheck}</Badge>
      </header>
      <p className="dk-ri-lv-note">
        {fillL(t.alertScore, { s: Math.round(s.hoaxLikelihood * 100) })}
        {s.reasons.length ? `: ${s.reasons.map((r) => r[lang]).join(' · ')}` : ''}
      </p>
      <p className="dk-ri-lv-note">{t.hoaxRule}</p>
      {loading && !ms.length && <LoadingText>{t.storyLoading}</LoadingText>}
      {presenter && !labelled && (
        <div className="dk-ri-lv-review" data-testid="lv-review">
          <h4 className="dk-ri-lv-h3">{t.reviewTitle}</h4>
          {matching.length ? (
            matching.map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant="secondary"
                icon="check"
                busy={revBusy}
                onClick={() => {
                  setRevBusy(true)
                  void review({ storyId: s.id, status: 'ditinjau-humas', factCheckId: f.id }).then((e) => {
                    setRevErr(e)
                    setRevBusy(false)
                  })
                }}
                data-testid="lv-review-mark"
              >
                {fillL(t.reviewWith, { p: f.publisher })}
              </Button>
            ))
          ) : (
            <p className="dk-ri-lv-note">{t.reviewNone}</p>
          )}
          {revErr && <p role="alert">{fillL(t.reviewFailed, { c: revErr })}</p>}
        </div>
      )}
      {first && (
        <div className="dk-ri-lv-cards">
          <div>
            <h4 className="dk-ri-lv-k">{t.firstCard}</h4>
            <PostPreviewCard row={first} onOpen={onOpen} />
          </div>
          {biggest && biggest.id !== first.id && (
            <div>
              <h4 className="dk-ri-lv-k">{t.biggestCard}</h4>
              <PostPreviewCard row={biggest} onOpen={onOpen} />
            </div>
          )}
        </div>
      )}
      <SourceTable key={`${s.id}|${pick}`} rows={rows} caption={s.claim[lang]} now={now} onOpen={onOpen} initialPlatform={pick} idPrefix="lv-story-src" dataBadge={badge} />
      <div className="dk-ri-lv-two">
        <PlatformBreakdown slices={s.platformBreakdown} onPick={setPick} dataBadge={badge} />
        <FactCheckPanel checks={checks} reviewStatus={labelled ? 'ditinjau-humas' : 'perlu-verifikasi'} now={now} onOpen={openCheck} />
      </div>
      <SpreadTimeline buckets={story.timeline} steps={steps} sentiment={story.sentiment} now={now} />
      <IssueChoropleth regionId={regionId} counts={kec.counts} kecamatan={kecamatan} unplaced={kec.unplaced} dataBadge={badge} />
    </div>
  )
}


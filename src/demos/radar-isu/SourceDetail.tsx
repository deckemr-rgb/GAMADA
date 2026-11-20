/**
 * demos/radar-isu/SourceDetail.tsx — the source panels of Radar Isu (Tahap 11, spec §6.2), LAZY: loaded only when the
 * visitor opens a story, a hoax alert's sources, a topic cluster or the source overview, so the Live tab's first load
 * carries none of it. Reads the world, derives the simulated source layer (sources.ts / stories.ts, lane A) and feeds
 * the shared panels of demo-kit/sources:
 *  - overview: platform breakdown + source health + where it spreads (kecamatan) + the stories in circulation + all
 *    sources of the last 24 h;
 *  - story / hoax: "Siapa yang memberitakan" (first post + largest reach cards, the source table), platform breakdown,
 *    spread timeline (claim → spread → evidence → fact check → clarification → recovery), fact checks, kecamatan map;
 *  - topic (inside the topic drawer): the same panels for exactly the mentions the drawer counts.
 * "Buka sumber" opens SimSourcePreview (in-demo page on a fictional .example address), never a real site.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Icon } from '../../demo-kit/ui'
import { clockWib, compact } from '../../demo-kit/viz/format'
import { rows as rowsOf, useWorld, type WorldState } from '../../demo-kit/world'
import type { EvidenceStep, FactCheck, HoaxAlert, Mention, Platform, PlatformSlice, SpreadBucket, StoryPoint } from '../../demo-kit/world/types'
import { GlyphSvg } from '../../demo-kit/sources/glyphs'
import { PLATFORMS, PLATFORM_LABEL, displayPublisher } from '../../demo-kit/sources/platforms'
import { rowOfFactCheck, rowOfMention, type SourceRow } from '../../demo-kit/sources/rows'
import { SourceTable } from '../../demo-kit/sources/SourceTable'
import { PostPreviewCard } from '../../demo-kit/sources/PostPreviewCard'
import { PlatformBreakdown } from '../../demo-kit/sources/PlatformBreakdown'
import { SpreadTimeline } from '../../demo-kit/sources/SpreadTimeline'
import { FactCheckPanel } from '../../demo-kit/sources/FactCheckPanel'
import { IssueChoropleth } from '../../demo-kit/sources/IssueChoropleth'
import { SourceHealthPanel } from '../../demo-kit/sources/SourceHealthPanel'
import { SimSourcePreview } from '../../demo-kit/sources/SimSourcePreview'
import { enrichHoax, enrichMention, enrichedMentions, sourceStatuses, type SourceWorld } from './sources'
import { STORY_MIN_PLATFORMS, STORY_MIN_POSTS, deriveStories, storyById, storyMentions } from './stories'
import { fill, topicName, useStr } from './strings'
import './source-detail.css'

/** what the source drawer shows */
export type SourceView =
  | { kind: 'overview' }
  | { kind: 'story'; id: string }
  | { kind: 'hoax'; id: string }
  /** the topic drawer: exactly the mentions it counts (newest first, as the drawer lists them) */
  | { kind: 'topic'; topic: string; mentions: readonly Mention[] }

export interface SourceDetailProps {
  view: SourceView
  /** world minute (the Live tab's throttled clock) */
  now: number
  /** open another view (a story from the overview / a topic) */
  onView?: (v: SourceView) => void
  /** back to the previous view (shown when given) */
  onBack?: () => void
}

const S = {
  id: {
    overviewTitle: 'Sumber dan sebaran 24 jam',
    overviewLead: 'Semua unggahan yang masuk pantauan 24 jam terakhir: per platform, per kecamatan dan per cerita. Satu cerita adalah satu klaim atau isu beserta semua unggahan yang membawanya.',
    storiesTitle: 'Cerita yang sedang beredar',
    storyMeta: '{n} unggahan · {p} platform · pertama {t} · jangkauan {r}',
    storyOpen: 'Buka cerita: {c}',
    allSources: 'Semua unggahan 24 jam terakhir',
    back: 'Kembali',
    firstCard: 'Unggahan pertama yang terlacak',
    biggestCard: 'Jangkauan terbesar',
    storyNone: 'Cerita ini belum punya unggahan sampai pukul {t} (jam dunia).',
    storyFew: 'Sampai pukul {t} (jam dunia) baru ada {n} unggahan dari {p} platform. Sebuah cerita baru ditampilkan setelah minimal {minN} unggahan dari {minP} platform.',
    rumor: 'Narasi mencurigakan',
    stepClaim: 'Unggahan pertama oleh {o}',
    stepSpread: 'Puncak {n} unggahan per jam',
    hoaxScore: 'Skor kemungkinan hoaks {s}% dari analisis otomatis. Label “hoaks” menunggu cek fakta dan tinjauan Humas.',
    hoaxReviewed: 'Ditinjau Humas: klaim cocok dengan cek fakta dan data pos pantau, klarifikasi resmi sudah terbit.',
    topicRumor: 'Sebagian unggahan topik ini membawa narasi “{c}”.',
    topicRumorOpen: 'Buka cerita narasi',
    topicHead: 'Sumber dalam klaster',
    repHead: 'Cerita topik {t} · judul dengan jangkauan terbesar',
    split: '{a} unggahan menyebarkan klaim (dihitung di kartu peringatan); {b} unggahan pascaklarifikasi (bantahan dan liputan lanjutan) ikut tercatat dalam cerita ini dan diberi tanda di tabel.',
    stories: 'cerita',
  },
  en: {
    overviewTitle: 'Sources and spread, 24 h',
    overviewLead: 'Every post that reached the monitor in the last 24 hours: per platform, per district and per story. A story is one claim or issue with every post that carries it.',
    storiesTitle: 'Stories in circulation',
    storyMeta: '{n} posts · {p} platforms · first {t} · reach {r}',
    storyOpen: 'Open story: {c}',
    allSources: 'Every post of the last 24 hours',
    back: 'Back',
    firstCard: 'Earliest post traced',
    biggestCard: 'Largest reach',
    storyNone: 'This story has no post up to {t} (world time) yet.',
    storyFew: 'Up to {t} (world time) there {n1} from {p} {pl}. A story is shown once it has at least {minN} posts from {minP} platforms.',
    rumor: 'Suspicious narrative',
    stepClaim: 'First post by {o}',
    stepSpread: 'Peak of {n} posts per hour',
    hoaxScore: 'Hoax likelihood score {s}% from automatic analysis. The label “hoax” waits for a fact check and the Comms Office review.',
    hoaxReviewed: 'Reviewed by the Comms Office: the claim matches the fact check and the gauge data; the official clarification is out.',
    topicRumor: 'Some posts of this topic carry the narrative “{c}”.',
    topicRumorOpen: 'Open the narrative’s story',
    topicHead: 'Sources in the cluster',
    repHead: 'Topic story: {t} · the widest-reaching headline',
    split: '{a} posts spread the claim (counted on the alert card); {b} posts after the clarification (rebuttals and follow-up coverage) are also part of this story and marked in the table.',
    stories: 'stories',
  },
} as const

/* ------------------------------------------------------------------ derived panels data (pure) */

function breakdownOf(ms: readonly Mention[]): PlatformSlice[] {
  const by = new Map<Platform, PlatformSlice>()
  for (const m of ms) {
    const p = m.platform ?? 'x'
    const sl = by.get(p) ?? { platform: p, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    sl.count++
    sl.reach += m.reach
    if (m.sentiment === 'negatif') sl.neg++
    else if (m.sentiment === 'positif') sl.pos++
    else sl.neu++
    by.set(p, sl)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform))
}

/** oldest-first mentions → hourly buckets (empty hours included) */
function timelineOf(ms: readonly Mention[]): SpreadBucket[] {
  if (!ms.length) return []
  const h0 = Math.floor(ms[0]!.at / 60) * 60
  const h1 = Math.floor(ms[ms.length - 1]!.at / 60) * 60
  const out: SpreadBucket[] = []
  for (let h = h0; h <= h1; h += 60) out.push({ hour: h, total: 0, byPlatform: {} })
  for (const m of ms) {
    const b = out[Math.floor((Math.floor(m.at / 60) * 60 - h0) / 60)]
    if (!b) continue
    const p = m.platform ?? 'x'
    b.total++
    b.byPlatform[p] = (b.byPlatform[p] ?? 0) + 1
  }
  return out
}

function sentimentOf(ms: readonly Mention[]): StoryPoint[] {
  let w = 0
  let sum = 0
  return ms.map((m) => {
    const k = Math.log10(m.reach + 10)
    w += k
    sum += k * m.score
    return { at: m.at, value: Math.round((sum / w) * 100) }
  })
}

function kecOf(ms: readonly Mention[]): { counts: Record<string, number>; unplaced: number } {
  const counts: Record<string, number> = {}
  let unplaced = 0
  for (const m of ms) {
    if (m.kecamatanId) counts[m.kecamatanId] = (counts[m.kecamatanId] ?? 0) + 1
    else unplaced++
  }
  return { counts, unplaced }
}

/** a topic story without a narrative: the claim (first post) and the spread peak are its steps */
function basicSteps(ms: readonly Mention[], buckets: readonly SpreadBucket[]): EvidenceStep[] {
  const first = ms[0]
  if (!first) return []
  const peak = buckets.reduce<SpreadBucket | null>((a, b) => (!a || b.total > a.total ? b : a), null)
  // citizens' handles stay masked here too (spec §7.3)
  const o = displayPublisher(first.outlet, first.publisherKind)
  const steps: EvidenceStep[] = [{ kind: 'klaim', at: first.at, label: { id: fill(S.id.stepClaim, { o }), en: fill(S.en.stepClaim, { o }) }, url: first.url }]
  if (peak && peak.total > 1) steps.push({ kind: 'sebaran', at: peak.hour, label: { id: fill(S.id.stepSpread, { n: peak.total }), en: fill(S.en.stepSpread, { n: peak.total }) } })
  return steps
}

/** a platform picked in the breakdown filters the source table below it: bring that table into view */
function usePickScroll(pick: Platform | 'all') {
  const ref = useRef<HTMLDivElement>(null)
  // compare with the previous pick (not a "first run" flag: StrictMode runs a mount effect twice)
  const prev = useRef(pick)
  useEffect(() => {
    if (prev.current === pick) return
    prev.current = pick
    ref.current?.scrollIntoView({ block: 'start' })
  }, [pick])
  return ref
}

/* ------------------------------------------------------------------ world slice */

const selSeed = (s: WorldState) => s.seed
const selDay = (s: WorldState) => s.day
const selRegion = (s: WorldState) => s.region
const selMentions = (s: WorldState) => s.mentions
const selHoax = (s: WorldState) => s.hoaxAlerts
const selMeta = (s: WorldState) => s.meta

function useSourceWorld(): SourceWorld {
  const seed = useWorld(selSeed)
  const day = useWorld(selDay)
  const region = useWorld(selRegion)
  const mentions = useWorld(selMentions)
  const hoaxAlerts = useWorld(selHoax)
  const meta = useWorld(selMeta)
  return useMemo(() => ({ seed, day, region, mentions, hoaxAlerts, meta }), [seed, day, region, mentions, hoaxAlerts, meta])
}

/* ------------------------------------------------------------------ the story stack (story / hoax / topic) */

interface StackData {
  key: string
  claim: string
  ms: Mention[]
  rows: SourceRow[]
  slices: PlatformSlice[]
  buckets: SpreadBucket[]
  sentiment: StoryPoint[]
  steps: EvidenceStep[]
  checks: FactCheck[]
  hoax: HoaxAlert | null
  noClaim: boolean
  topic: string
}

function Stack({ d, now, regionId, kecamatan, onOpen, idPrefix }: { d: StackData; now: number; regionId: string; kecamatan: readonly { id: string; name: string }[]; onOpen: (r: SourceRow) => void; idPrefix: string }) {
  const { lang } = useStr()
  const L = S[lang]
  const [pick, setPick] = useState<Platform | 'all'>('all')
  const first = d.rows[0]
  const biggest = d.rows.reduce<SourceRow | null>((a, r) => (!a || r.reach > a.reach ? r : a), null)
  const kec = useMemo(() => kecOf(d.ms), [d.ms])
  const onPick = useCallback((p: Platform) => setPick(p), [])
  const openCheck = useCallback((c: FactCheck) => onOpen(rowOfFactCheck(c)), [onOpen])
  const platforms = d.slices.length
  const tableWrap = usePickScroll(pick)
  return (
    <div className="dk-ri-sd-stack">
      <p className="dk-ri-sd-meta dk-num">
        {fill(L.storyMeta, { n: d.rows.length, p: platforms, t: first ? clockWib(first.at, lang) : '–', r: compact(d.rows.reduce((n, r) => n + r.reach, 0), lang) })}
      </p>
      {first && (
        <div className="dk-ri-sd-cards">
          <div>
            <h4 className="dk-ri-sd-k">{L.firstCard}</h4>
            <PostPreviewCard row={first} onOpen={onOpen} />
          </div>
          {biggest && biggest.id !== first.id && (
            <div>
              <h4 className="dk-ri-sd-k">{L.biggestCard}</h4>
              <PostPreviewCard row={biggest} onOpen={onOpen} />
            </div>
          )}
        </div>
      )}
      <div ref={tableWrap} className="dk-ri-sd-anchor">
        <SourceTable key={`${d.key}|${pick}`} rows={d.rows} caption={d.claim} now={now} onOpen={onOpen} initialPlatform={pick} idPrefix={idPrefix} />
      </div>
      <div className="dk-ri-sd-two">
        <PlatformBreakdown slices={d.slices} onPick={onPick} />
        <FactCheckPanel checks={d.checks} reviewStatus={d.hoax?.reviewStatus ?? 'perlu-verifikasi'} now={now} onOpen={openCheck} noClaim={d.noClaim} />
      </div>
      <SpreadTimeline buckets={d.buckets} steps={d.steps} sentiment={d.sentiment} now={now} />
      <IssueChoropleth regionId={regionId} counts={kec.counts} kecamatan={kecamatan} unplaced={kec.unplaced} />
    </div>
  )
}

/* ------------------------------------------------------------------ the module */

export default function SourceDetail({ view, now, onView, onBack }: SourceDetailProps) {
  const { lang } = useStr()
  const L = S[lang]
  const sw = useSourceWorld()
  const [preview, setPreview] = useState<SourceRow | null>(null)
  const onOpen = useCallback((r: SourceRow) => setPreview(r), [])
  const kecamatan = sw.region.kecamatan
  const regionId = sw.region.id

  // focus follows the view (keyboard / screen reader): the old view's button unmounts, so a new story or topic view
  // focuses its heading, and "Kembali" to the overview returns focus to the story that was opened
  const focusRef = useRef<HTMLHeadingElement>(null)
  const viewKey = view.kind === 'story' ? `s:${view.id}` : view.kind === 'hoax' ? `h:${view.id}` : view.kind === 'topic' ? `t:${view.topic}` : 'ov'
  const prevKey = useRef(viewKey)
  useEffect(() => {
    const prev = prevKey.current
    if (prev === viewKey) return
    prevKey.current = viewKey
    if (viewKey === 'ov' && prev.startsWith('s:')) {
      const btn = document.querySelector<HTMLElement>(`li[data-story="${CSS.escape(prev.slice(2))}"] button`)
      if (btn) return void btn.focus()
    }
    ;(focusRef.current ?? document.querySelector<HTMLElement>('[data-testid="ri-src-back"]'))?.focus()
  }, [viewKey])

  const data = useMemo((): StackData | null | 'none' => {
    if (view.kind === 'overview') return null
    if (view.kind === 'topic') {
      const ms = view.mentions.map((m) => enrichMention(m, sw)).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
      const rows = ms.map((m, i) => rowOfMention(m, i === 0))
      const buckets = timelineOf(ms)
      return {
        key: `topic-${view.topic}`,
        claim: topicName(view.topic, lang),
        ms,
        rows,
        slices: breakdownOf(ms),
        buckets,
        sentiment: sentimentOf(ms),
        steps: basicSteps(ms, buckets),
        checks: [],
        hoax: null,
        noClaim: !ms.some((m) => m.rumor),
        topic: view.topic,
      }
    }
    const raw = view.kind === 'hoax' ? sw.hoaxAlerts.byId[view.id] : undefined
    const storyId = view.kind === 'story' ? view.id : raw ? `ST-${raw.rumor ?? raw.topic}` : ''
    const story = storyId ? storyById(sw, now, storyId) : null
    if (!story) return 'none'
    const hoaxRaw = raw ?? (story.hoaxId ? sw.hoaxAlerts.byId[story.hoaxId] : undefined)
    const hoax = hoaxRaw ? enrichHoax(hoaxRaw, sw) : null
    const ms = storyMentions(sw, story)
    const rows = ms.map((m) => rowOfMention(m, m.id === story.sources[0]))
    return {
      key: story.id,
      claim: story.claim[lang],
      ms,
      rows,
      slices: story.platformBreakdown,
      buckets: story.timeline,
      sentiment: story.sentiment,
      steps: hoax?.evidenceTrail ?? basicSteps(ms, story.timeline),
      checks: hoax?.factChecks ?? [],
      hoax,
      noClaim: !story.rumor && !hoax,
      topic: story.topic,
    }
  }, [view, sw, now, lang])

  // overview data (only while the overview is shown)
  const overview = useMemo(() => {
    if (view.kind !== 'overview') return null
    const ms = rowsOf(enrichedMentions(sw))
      .filter((m) => m.at <= now && m.at > now - 1440)
      .sort((a, b) => a.at - b.at)
    return {
      ms,
      rows: ms.map((m) => rowOfMention(m)),
      slices: breakdownOf(ms),
      statuses: sourceStatuses(sw, now),
      stories: deriveStories(sw, now),
      kec: kecOf(ms),
    }
  }, [view.kind, sw, now])
  const [pick, setPick] = useState<Platform | 'all'>('all')
  const allWrap = usePickScroll(pick)

  // the rumour story a topic belongs to (topic drawer → "Buka cerita narasi")
  const rumorStory = useMemo(() => {
    if (view.kind !== 'topic') return null
    const m = view.mentions.find((x) => x.rumor)
    if (!m) return null
    const id = `ST-${m.rumor}`
    return storyById(sw, now, id)
  }, [view, sw, now])

  const backBtn = onBack ? (
    <Button size="sm" variant="quiet" onClick={onBack} className="dk-ri-sd-back" data-testid="ri-src-back">
      <span aria-hidden="true">←</span> {L.back}
    </Button>
  ) : null

  let body
  if (view.kind === 'overview' && overview) {
    body = (
      <div className="dk-ri-sd" data-testid="ri-src-overview">
        {backBtn}
        <header className="dk-ri-sd-h">
          <h3 ref={focusRef} tabIndex={-1} className="dk-ri-sd-t">
            {L.overviewTitle}
          </h3>
          <Badge>{lang === 'id' ? 'Data simulasi' : 'Simulated data'}</Badge>
        </header>
        <p className="dk-ri-sd-lead">{L.overviewLead}</p>
        <div className="dk-ri-sd-two">
          <PlatformBreakdown slices={overview.slices} onPick={setPick} />
          <SourceHealthPanel statuses={overview.statuses} now={now} />
        </div>
        <section className="dk-ri-sd-stories" aria-labelledby="ri-src-stories-h">
          <h3 id="ri-src-stories-h" className="dk-ri-sd-st">
            {L.storiesTitle} <span className="dk-num">({overview.stories.length})</span>
          </h3>
          <ul className="dk-ri-sd-slist">
            {overview.stories.map((st) => (
              <li key={st.id} data-story={st.id}>
                <button type="button" className="dk-ri-sd-story" onClick={() => onView?.({ kind: 'story', id: st.id })} aria-label={fill(L.storyOpen, { c: st.claim[lang] })} data-testid="ri-src-story-open">
                  <span className="dk-ri-sd-story-t">
                    {st.rumor && <span className="dk-ri-flag">{L.rumor}</span>} {topicName(st.topic, lang)}
                  </span>
                  <span className="dk-ri-sd-story-c">“{st.claim[lang]}”</span>
                  <span className="dk-ri-sd-story-m dk-num">
                    {/* own glyph + the platform name as text (owner decision #1), the top 4 platforms */}
                    {st.platformBreakdown.slice(0, 4).map((p) => (
                      <span key={p.platform} className="dk-ri-sd-story-p">
                        <GlyphSvg platform={p.platform} size={13} /> {PLATFORM_LABEL[p.platform][lang]}
                      </span>
                    ))}{' '}
                    {fill(L.storyMeta, { n: st.sources.length, p: st.platformBreakdown.length, t: clockWib(st.firstSeen, lang), r: compact(st.reach, lang) })}
                  </span>
                  <Icon name="forward" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <IssueChoropleth regionId={regionId} counts={overview.kec.counts} kecamatan={kecamatan} unplaced={overview.kec.unplaced} />
        <div ref={allWrap} className="dk-ri-sd-anchor">
          <SourceTable key={`ov|${pick}`} rows={overview.rows} caption={L.allSources} captionKind="plain" now={now} onOpen={onOpen} initialPlatform={pick} idPrefix="ri-src-all" />
        </div>
      </div>
    )
  } else if (data === 'none' || !data) {
    // posts exist but the story is not corroborated yet (fewer than STORY_MIN_POSTS on STORY_MIN_PLATFORMS)
    const sid = view.kind === 'story' ? view.id : view.kind === 'hoax' ? (() => { const h = sw.hoaxAlerts.byId[view.id]; return h ? `ST-${h.rumor ?? h.topic}` : '' })() : ''
    const few = sid ? rowsOf(enrichedMentions(sw)).filter((m) => m.storyId === sid && m.at <= now) : []
    const t = clockWib(now, lang)
    const np = new Set(few.map((m) => m.platform)).size
    const msg = !few.length
      ? fill(L.storyNone, { t })
      : lang === 'id'
        ? fill(S.id.storyFew, { t, n: few.length, p: np, minN: STORY_MIN_POSTS, minP: STORY_MIN_PLATFORMS })
        : fill(S.en.storyFew, { t, n1: few.length === 1 ? 'is only 1 post' : `are only ${few.length} posts`, p: np, pl: np === 1 ? 'platform' : 'platforms', minN: STORY_MIN_POSTS, minP: STORY_MIN_PLATFORMS })
    body = (
      <div className="dk-ri-sd">
        {backBtn}
        <p className="dk-src-empty" data-testid="ri-src-story-pending">{msg}</p>
      </div>
    )
  } else {
    const h = data.hoax
    const reviewed = h?.reviewStatus === 'ditinjau-humas'
    body = (
      <div className="dk-ri-sd" data-testid={view.kind === 'topic' ? 'ri-src-topic' : 'ri-src-story'} data-story={data.key}>
        {backBtn}
        {view.kind !== 'topic' && (
          <header className="dk-ri-sd-h">
            <div>
              {/* a topic story is named by its widest-reaching headline (not its first post): say so */}
              {data.noClaim && view.kind === 'story' && <p className="dk-ri-sd-k">{fill(L.repHead, { t: topicName(data.topic, lang) })}</p>}
              <h3 ref={focusRef} tabIndex={-1} className="dk-ri-sd-t">
                “{data.claim}”
              </h3>
            </div>
            <span className="dk-ri-sd-badges">
              {(h || data.ms.some((m) => m.rumor)) && <Badge tone={reviewed ? 'accent' : 'warn'}>{reviewed ? (lang === 'id' ? 'Ditinjau Humas' : 'Reviewed by the Comms Office') : lang === 'id' ? 'Perlu verifikasi' : 'Needs verification'}</Badge>}
              <Badge>{lang === 'id' ? 'Data simulasi' : 'Simulated data'}</Badge>
            </span>
          </header>
        )}
        {view.kind === 'topic' && (
          <h3 ref={focusRef} tabIndex={-1} className="dk-ri-sd-st">
            {L.topicHead}
          </h3>
        )}
        {h && <p className="dk-ri-sd-lead">{reviewed ? L.hoaxReviewed : fill(L.hoaxScore, { s: Math.round(h.score * 100) })}</p>}
        {data.rows.some((r) => r.followUp) && (
          <p className="dk-ri-sd-lead" data-testid="ri-src-split">
            {fill(L.split, { a: data.rows.filter((r) => !r.followUp).length, b: data.rows.filter((r) => r.followUp).length })}
          </p>
        )}
        {rumorStory && (
          <p className="dk-ri-sd-lead dk-ri-sd-rumor">
            <Icon name="alert" size={14} /> {fill(L.topicRumor, { c: rumorStory.claim[lang] })}{' '}
            <Button size="sm" variant="ghost" iconEnd="forward" onClick={() => onView?.({ kind: 'story', id: rumorStory.id })}>
              {L.topicRumorOpen}
            </Button>
          </p>
        )}
        <Stack d={data} now={now} regionId={regionId} kecamatan={kecamatan} onOpen={onOpen} idPrefix={view.kind === 'topic' ? 'ri-src-topic' : 'ri-src'} />
      </div>
    )
  }

  return (
    <>
      {body}
      <SimSourcePreview open={!!preview} onClose={() => setPreview(null)} row={preview} />
    </>
  )
}

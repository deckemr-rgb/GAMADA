/**
 * demos/radar-isu/ctx.ts — the compact world summary the AI reads (≈ 4–6 KB JSON): the simulated scenario answers
 * from it (ctx.world) and Live sends the same object to the proxy, so both modes see exactly what is on screen.
 * Every post carries its (fictional, `.example`) url and platform so a quote can link back to its source; citizen
 * handles are masked here already (spec §7.3), so neither the AI nor its answer ever sees a raw citizen handle.
 * Lazy: loaded with the chat surfaces, so the source layer it reads (sources.ts, stories.ts) is not first-load.
 */
import { rows, type Bi, type FactVerdict, type Platform, type ReviewStatus, type WorldState } from '../../demo-kit/world'
import { displayPublisher } from '../../demo-kit/sources/platforms'
import { getDeepResult, getAssessTarget, hoaxPhase, negIssues, radarKpis, riverAlert, sapaFlood, sentimentIndex, summarizeSources } from './model'
import { enrichHoax, enrichMention, enrichedMentions, sourceStatuses } from './sources'
import { deriveStories } from './stories'
import { TOPIC } from './strings'

export interface RadarCtx {
  product: 'radar-isu'
  note: string
  region: string
  regionShort: string
  /** world minute + "HH:MM" */
  nowMin: number
  now: string
  kpis: {
    mentions24h: number
    prev24h: number
    sentimentIndex: number
    negativeTopics: number
    reach24h: number
  }
  topics: {
    topic: string
    label: Bi
    count: number
    reach: number
    score: number
  }[]
  /** topics with negative mentions in 24 h, most negative mentions first (the ecosystem's "isu negatif") */
  negIssues: {
    topic: string
    label: Bi
    /** negative mentions */
    count: number
    /** all mentions of the topic */
    total: number
    reach: number
    score: number
  }[]
  sentimentTrend: { at: string; value: number }[]
  hoax: null | {
    id: string
    status: 'aktif' | 'diklarifikasi'
    claim: Bi
    score: number
    spreadPerHour: number
    accounts: string[]
    evidence: Bi | null
    posts: number
    detectedAt: string
    firstPostAt: string | null
    clarification: { at: string; tone: string; channels: string[] } | null
    /** Story id of the narrative (`?focus=` target) */
    storyId: string
    /** 'perlu-verifikasi' until a human reviewed it (clarification approved); only then may an answer say "hoaks" */
    reviewStatus: ReviewStatus
    /** the earliest post ("Unggahan pertama"); publisher masked when it is a citizen */
    firstPost: { platform: Platform; publisher: string; url: string; at: string } | null
    /** posts per platform so far */
    platforms: Partial<Record<Platform, number>>
    /** fact checks published up to now (fictional organisations, simulated; the links are in the alert card) */
    factChecks: { publisher: string; verdict: FactVerdict; at: string }[]
  }
  burst: { posts: number; threshold: number } | null
  dam: {
    name: string
    level: number
    normal: number
    siaga: number
    awas: number
    updatedAt: string
  } | null
  /** the newest posts (quotes are copied from here, with their link): kept short so the Live context stays ≤ 6 KB */
  latest: {
    /** publisher as shown (citizen handles masked) */
    outlet: string
    platform: Platform
    /** fictional link (`.example`), opened in-demo only */
    url: string
    text: Bi
    sentiment: string
    topic: string
    at: string
  }[]
  outlets: { outlet: string; count: number }[]
  /** the two top topic stories of the last 24 h (the rumour is `hoax`): claim (Indonesian original), posts, top 3 platforms, kecamatan */
  stories: { id: string; claim: string; posts: number; platforms: Platform[]; kecamatan: string[] }[]
  /** health of the collection sources (simulated): watched, ok, slow, down, posts that entered the monitor today */
  sources: { watched: number; ok: number; slow: number; down: number; collectedToday: number }
  floodAlert: { level: number; kecamatan: string[] } | null
  complaintClusters: number
  /** Sapa Warga flood reports in the kecamatan the rumour names (local flooding, not the dam) */
  sapa: {
    count: number
    kecamatan: string
    desa: string
    since: string
    /** flood reports region-wide in 24 h */
    regionCount: number
    /** what the reports say: evacuation requests, a seeping village embankment, water inside homes */
    evac: number
    dike: number
    inHomes: number
  } | null
  /** a river gauge at or above its alert level (Siaga Wilayah status SIAGA / AWAS) */
  river: { name: string; level: number; siaga: number; status: 'siaga' | 'awas'; at: string } | null
  /** the stream card the visitor asked the analyst to assess (its own label and score, so both agree) */
  assessTarget: { text: Bi; sentiment: string; score: number; topic: string; topicLabel: Bi; outlet: string; platform: Platform } | null
  deep: {
    keywords: string[]
    days: number
    lead: {
      keyword: string
      total: number
      momentum: number
      negative: number
    } | null
  } | null
}

const pad = (n: number) => String(n).padStart(2, '0')
export const hm = (min: number): string => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

export function radarCtx(s: WorldState, now: number): RadarCtx {
  const k = radarKpis(s.mentions, now)
  const by = new Map<string, { n: number; reach: number; sum: number }>()
  const outlets = new Map<string, number>()
  const em = enrichedMentions(s)
  const shown = new Map<string, string>()
  for (const m of rows(em)) {
    if (m.at > now || m.at <= now - 1440) continue
    const g = by.get(m.topic) ?? { n: 0, reach: 0, sum: 0 }
    g.n++
    g.reach += m.reach
    g.sum += m.score
    by.set(m.topic, g)
    outlets.set(m.outlet, (outlets.get(m.outlet) ?? 0) + 1)
    if (!shown.has(m.outlet)) shown.set(m.outlet, displayPublisher(m.outlet, m.publisherKind))
  }
  const topics = [...by.entries()]
    .map(([topic, g]) => ({
      topic,
      label: TOPIC[topic] ?? { id: topic, en: topic },
      count: g.n,
      reach: g.reach,
      score: Math.round((g.sum / g.n) * 100) / 100,
    }))
    .sort((a, b) => b.count - a.count || b.reach - a.reach)
    .slice(0, 8)
  const neg = negIssues(s.mentions, now)
    .slice(0, 3)
    .map((n) => {
      const g = by.get(n.topic)
      return {
        topic: n.topic,
        label: TOPIC[n.topic] ?? { id: n.topic, en: n.topic },
        count: n.count,
        total: g?.n ?? n.count,
        reach: n.reach,
        score: g ? Math.round((g.sum / g.n) * 100) / 100 : -1,
      }
    })
  const series = sentimentIndex(s.mentions, now)
  const trend = series.filter((_, i) => i % 8 === 0 || i === series.length - 1).map((p) => ({ at: hm(p.at), value: p.value }))
  const ph = hoaxPhase(s, now)
  const g = s.gauges.byId[s.meta.facts.hoax.gaugeId]
  const alert = rows(s.alerts).find((a) => a.status === 'aktif' && a.kind === 'banjir')
  const deep = getDeepResult()
  const lead = deep ? [...deep.keywords].sort((a, b) => b.total - a.total)[0] : undefined
  const latest = rows(em)
    .filter((m) => m.at <= now)
    .sort((a, b) => b.at - a.at)
    .slice(0, 4)
    .map((m) => ({
      outlet: displayPublisher(m.outlet, m.publisherKind),
      platform: m.platform ?? 'x',
      url: m.url ?? '',
      text: m.text,
      sentiment: m.sentiment,
      topic: m.topic,
      at: hm(m.at),
    }))
  return {
    product: 'radar-isu',
    note: 'Semua media, akun, dan angka adalah SIMULASI (fiktif); nama tempat nyata.',
    region: s.region.name,
    regionShort: s.region.shortName,
    nowMin: now,
    now: hm(now),
    kpis: {
      mentions24h: k.count,
      prev24h: k.prev,
      sentimentIndex: k.sentiment,
      negativeTopics: k.negTopics,
      reach24h: k.reach,
    },
    topics,
    negIssues: neg,
    sentimentTrend: trend,
    hoax:
      ph.kind === 'active' || ph.kind === 'clarified'
        ? (() => {
            const h = enrichHoax(ph.alert, s)
            const seen = (h.sourcePosts ?? []).filter((p) => p.at <= now)
            const first = seen.find((p) => p.firstPost) ?? seen[0]
            const per = new Map<Platform, number>()
            for (const p of seen) per.set(p.platform, (per.get(p.platform) ?? 0) + 1)
            return {
              id: ph.alert.id,
              status: ph.alert.status,
              claim: ph.alert.claim,
              score: ph.alert.score,
              spreadPerHour: ph.alert.spreadPerHour,
              // the accounts that spread a rumour are citizens: masked like on screen
              accounts: ph.alert.accounts.map((a) => displayPublisher(a, 'warga')),
              evidence: ph.alert.evidence,
              posts: ph.posts.length,
              detectedAt: hm(ph.alert.at),
              firstPostAt: ph.posts[0] ? hm(ph.posts[0].at) : null,
              clarification: ph.alert.clarification
                ? {
                    at: hm(ph.alert.clarification.at),
                    tone: ph.alert.clarification.tone,
                    channels: ph.alert.clarification.channels,
                  }
                : null,
              storyId: h.storyId ?? `ST-${ph.alert.rumor ?? ph.alert.topic}`,
              reviewStatus: h.reviewStatus ?? 'perlu-verifikasi',
              firstPost: first ? { platform: first.platform, publisher: displayPublisher(first.publisher, first.publisherKind), url: first.url, at: hm(first.at) } : null,
              platforms: Object.fromEntries([...per.entries()].sort((a, b) => b[1] - a[1])),
              factChecks: (h.factChecks ?? []).filter((c) => c.at <= now).map((c) => ({ publisher: c.publisher, verdict: c.verdict, at: hm(c.at) })),
            }
          })()
        : null,
    burst: ph.kind === 'burst' ? { posts: ph.posts.length, threshold: 6 } : null,
    dam: g
      ? {
          name: g.name,
          level: g.level,
          normal: g.normal,
          siaga: g.siaga,
          awas: g.awas,
          updatedAt: hm(g.updatedAt),
        }
      : null,
    latest,
    outlets: [...outlets.entries()]
      .map(([outlet, count]) => ({ outlet: shown.get(outlet) ?? outlet, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    // the rumour story is `hoax` already: the top topic stories only
    stories: deriveStories(s, now)
      .filter((st) => !st.rumor)
      .slice(0, 2)
      .map((st) => ({
        id: st.id,
        claim: st.claim.id,
        posts: st.sources.length,
        platforms: st.platformBreakdown.slice(0, 3).map((p) => p.platform),
        kecamatan: st.kecamatanIds.slice(0, 2).map((id) => s.region.kecamatan.find((x) => x.id === id)?.name ?? id),
      })),
    sources: (() => {
      const sum = summarizeSources(sourceStatuses(s, now))
      return { watched: sum.sources, ok: sum.ok, slow: sum.slow, down: sum.down, collectedToday: sum.collected }
    })(),
    floodAlert: alert
      ? {
          level: alert.level,
          kecamatan: alert.kecamatanIds.map((id) => s.region.kecamatan.find((x) => x.id === id)?.name ?? id),
        }
      : null,
    complaintClusters: rows(s.clusters).filter((c) => c.category === 'banjir').length,
    sapa: (() => {
      const f = sapaFlood(s, now)
      return f ? { count: f.count, kecamatan: f.kecamatan, desa: f.desa, since: hm(f.since), regionCount: f.regionCount, evac: f.evac, dike: f.dike, inHomes: f.inHomes } : null
    })(),
    river: (() => {
      const r = riverAlert(s, now)
      return r ? { name: r.name, level: r.level, siaga: r.siaga, status: r.status, at: hm(r.updatedAt) } : null
    })(),
    assessTarget: (() => {
      const raw = getAssessTarget()
      if (!raw) return null
      const m = enrichMention(raw, s)
      return { text: m.text, sentiment: m.sentiment, score: m.score, topic: m.topic, topicLabel: TOPIC[m.topic] ?? { id: m.topic, en: m.topic }, outlet: displayPublisher(m.outlet, m.publisherKind), platform: m.platform ?? 'x' }
    })(),
    deep: deep
      ? {
          keywords: deep.input.keywords,
          days: deep.input.days,
          lead: lead
            ? {
                keyword: lead.keyword,
                total: lead.total,
                momentum: lead.momentum,
                negative: lead.sentiment.neg,
              }
            : null,
        }
      : null,
  }
}

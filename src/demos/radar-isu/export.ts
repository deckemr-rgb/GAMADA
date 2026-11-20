/**
 * demos/radar-isu/export.ts — "Ekspor XLSX / JSON" (spec P4 cek lulus), loaded only when a visitor exports.
 * No dependency: a minimal SpreadsheetML (.xlsx) writer = a store-only ZIP (CRC-32, no compression) holding the
 * workbook, a two-style stylesheet (bold header) and one sheet per table with inline strings. Same data in JSON.
 * Everything is simulated (fictional outlets / accounts) and says so in the metadata.
 *
 * Tahap 11: every story and hoax alert carries its source list (platform, publisher, time, reach, first post and the
 * fictional `.example` URL), its platform breakdown and, for a hoax, the fact checks and the evidence trail. Sources
 * are listed in the order of the on-screen table (`sortRows`, newest first). Ordinary citizens' handles are masked
 * as on screen (spec §7.3).
 */
import { rows, type Platform, type WorldState } from '../../demo-kit/world'
import { PLATFORM_LABEL, displayPublisher, maskHandle } from '../../demo-kit/sources/platforms'
import { rowOfHoaxPost, rowOfMention, sortRows, type SourceRow } from '../../demo-kit/sources/rows'
import { STEP_LABEL, VERDICT_LABEL } from '../../demo-kit/sources/strings'
import { clarAuditOf, getDeepResult, hoaxPhase, radarKpis, riverAlert, sapaFlood, sentimentIndex } from './model'
import { enrichHoax, enrichedMentions } from './sources'
import { deriveStories, storyMentions } from './stories'
import { TOPIC } from './strings'

type L = 'id' | 'en'
type Cell = string | number | null
interface Sheet {
  name: string
  header: string[]
  rows: Cell[][]
  widths?: number[]
}

const hm = (min: number, lang: L) => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440
  const day = Math.floor(min / 1440)
  const s = `${String(Math.floor(m / 60)).padStart(2, '0')}${lang === 'id' ? '.' : ':'}${String(m % 60).padStart(2, '0')}`
  return day < 0 ? `${s} (${day}d)` : s
}

/** one source as exported (the same fields as a row of "Siapa yang memberitakan") */
function sourceOut(r: SourceRow, lang: L) {
  return {
    id: r.mentionId ?? r.id,
    platform: r.platform,
    platformName: PLATFORM_LABEL[r.platform][lang],
    publisher: displayPublisher(r.publisher, r.publisherKind),
    publisherKind: r.publisherKind ?? null,
    time: hm(r.at, lang),
    publishedAt: r.publishedAt ?? null,
    title: r.title ? r.title[lang] : null,
    excerpt: r.excerpt[lang],
    reach: r.reach,
    engagement: r.engagement ?? null,
    firstPost: !!r.firstPost,
    // a story post after the clarification (rebuttal / follow-up coverage), not a spreader of the claim
    afterClarification: !!r.followUp,
    url: r.url,
    origin: r.origin,
  }
}
export type SourceOut = ReturnType<typeof sourceOut>

/* ------------------------------------------------------------------ the export data */

export function buildExport(s: WorldState, now: number, lang: L) {
  const k = radarKpis(s.mentions, now)
  const series = sentimentIndex(s.mentions, now)
  const enriched = enrichedMentions(s)
  const kecName = (id: string | undefined) => (id ? (s.region.kecamatan.find((x) => x.id === id)?.name ?? id) : null)
  const ments = rows(enriched)
    .filter((m) => m.at <= now && m.at > now - 1440)
    .sort((a, b) => b.at - a.at)
  const by = new Map<string, { n: number; reach: number; sum: number }>()
  for (const m of ments) {
    const g = by.get(m.topic) ?? { n: 0, reach: 0, sum: 0 }
    g.n++
    g.reach += m.reach
    g.sum += m.score
    by.set(m.topic, g)
  }
  const topics = [...by.entries()]
    .map(([topic, g]) => ({
      topic,
      label: TOPIC[topic]?.[lang] ?? topic,
      mentions: g.n,
      reach: g.reach,
      score: Math.round((g.sum / g.n) * 100) / 100,
    }))
    .sort((a, b) => b.mentions - a.mentions)
  const ph = hoaxPhase(s, now)
  // the second and third evidence rows of the hoax card (Sapa Warga reports, the river gauge), as on screen
  const sw = sapaFlood(s, now)
  const rv = riverAlert(s, now)
  const evidenceSapa = sw
    ? lang === 'id'
      ? `Sapa Warga: ${sw.count} laporan banjir di Kec. ${sw.kecamatan} sejak ${hm(sw.since, lang)} (${sw.evac} permintaan evakuasi, ${sw.dike ? 'tanggul desa rembes' : 'tanpa laporan tanggul'}); ${sw.regionCount} laporan banjir 24 jam di seluruh daerah. Bukan dari bendungan.`
      : `Sapa Warga: ${sw.count} flood reports in ${sw.kecamatan} since ${hm(sw.since, lang)} (${sw.evac} evacuation request${sw.evac === 1 ? '' : 's'}, ${sw.dike ? 'a village embankment seeping' : 'no embankment report'}); ${sw.regionCount} flood reports region-wide in 24 h. Not from the dam.`
    : null
  const evidenceRiver = rv ? `${rv.name}: ${rv.level} m (${lang === 'id' ? 'batas siaga' : 'alert level'} ${rv.siaga} m) · ${rv.status.toUpperCase()} · ${hm(rv.updatedAt, lang)}` : null
  const hoaxes = rows(s.hoaxAlerts).map((h) => {
    const eh = enrichHoax(h, s)
    const srcRows = (eh.sourcePosts ?? []).filter((p) => p.at <= now).map((p, i) => rowOfHoaxPost(h.id, p, i, p.mentionId ? enriched.byId[p.mentionId] : undefined))
    const platforms = new Map<Platform, number>()
    for (const r of srcRows) platforms.set(r.platform, (platforms.get(r.platform) ?? 0) + 1)
    return {
      id: h.id,
      storyId: eh.storyId ?? null,
      detectedAt: hm(h.at, lang),
      claim: h.claim[lang],
      score: h.score,
      spreadPerHour: h.spreadPerHour,
      // the first spreaders are ordinary citizens' accounts in the story: masked as on screen
      accounts: h.accounts.map(maskHandle),
      // the world writes the gauge numbers with a decimal comma in both languages; English uses a point
      evidence: h.evidence ? (lang === 'en' ? h.evidence.en.replace(/(\d),(\d)/g, '$1.$2') : h.evidence.id) : null,
      evidenceSapa,
      evidenceRiver,
      status: h.status,
      /** 'perlu-verifikasi' until a person at the Comms Office reviewed it (only then may it be called a hoax) */
      reviewStatus: eh.reviewStatus ?? 'perlu-verifikasi',
      posts: ph.kind !== 'idle' && 'alert' in ph && ph.alert.id === h.id ? ph.posts.length : null,
      sources: sortRows(srcRows, 'newest').map((r) => sourceOut(r, lang)),
      platformBreakdown: [...platforms.entries()].map(([p, n]) => ({ platform: p, platformName: PLATFORM_LABEL[p][lang], posts: n })).sort((a, b) => b.posts - a.posts),
      factChecks: (eh.factChecks ?? [])
        .filter((c) => c.at <= now)
        .map((c) => ({
          id: c.id,
          publisher: c.publisher,
          verdict: c.verdict,
          verdictLabel: VERDICT_LABEL[c.verdict][lang],
          time: hm(c.at, lang),
          title: c.title ? c.title[lang] : null,
          url: c.url,
          origin: c.origin ?? 'sim',
        })),
      evidenceTrail: (eh.evidenceTrail ?? [])
        .filter((e) => e.at <= now)
        .map((e) => ({ step: e.kind, stepLabel: STEP_LABEL[e.kind][lang], time: hm(e.at, lang), label: e.label[lang], url: e.url ?? null })),
      clarification: h.clarification
        ? {
            at: hm(h.clarification.at, lang),
            tone: h.clarification.tone,
            channels: h.clarification.channels,
            // approval trail (who drafted / approved, draft version)
            draftedBy: clarAuditOf(h.id).draftedBy[lang],
            approvedBy: clarAuditOf(h.id).approvedBy[lang],
            draftedAt: hm(clarAuditOf(h.id).draftedAt ?? h.clarification.at, lang),
            approvedAt: hm(clarAuditOf(h.id).approvedAt ?? h.clarification.at, lang),
            // the Comms Office path: the Head of the Communications Office is a simulated approver in this demo
            approvalSimulated: clarAuditOf(h.id).simulated !== false,
            draftVersion: clarAuditOf(h.id).version,
          }
        : null,
    }
  })
  const stories = deriveStories(s, now).map((st) => ({
    id: st.id,
    claim: st.claim[lang],
    topic: TOPIC[st.topic]?.[lang] ?? st.topic,
    hoaxId: st.hoaxId ?? null,
    firstSeen: hm(st.firstSeen, lang),
    firstSeenAt: st.firstSeenAt ?? null,
    lastSeen: hm(st.lastSeen, lang),
    posts: st.sources.length,
    reach: st.reach,
    platformBreakdown: st.platformBreakdown.map((x) => ({ platform: x.platform, platformName: PLATFORM_LABEL[x.platform][lang], posts: x.count, reach: x.reach, negative: x.neg, neutral: x.neu, positive: x.pos })),
    spreadPerHour: st.timeline.map((b) => ({ hour: hm(b.hour, lang), posts: b.total, byPlatform: b.byPlatform })),
    kecamatan: st.kecamatanIds.map((id) => ({ id, name: kecName(id), posts: st.kecamatanCounts[id] ?? 0 })),
    // storyMentions is oldest first: the first one is the first post
    sources: sortRows(
      storyMentions(s, st).map((m, i) => rowOfMention(m, i === 0)),
      'newest',
    ).map((r) => sourceOut(r, lang)),
  }))
  const deep = getDeepResult()
  return {
    meta: {
      product: 'Radar Isu (GAMADA demo)',
      region: s.region.name,
      day: s.day,
      worldTime: hm(now, lang),
      seed: s.seed,
      lang,
      note:
        lang === 'id'
          ? 'Data simulasi untuk demo GAMADA. Semua media, akun, lembaga cek fakta, dan angka fiktif; nama tempat nyata. Nama platform hanya menunjukkan jenis kanal. Tautan sumber memakai domain fiktif .example dan hanya dibuka di dalam demo.'
          : 'Simulated data for the GAMADA demo. Every outlet, account, fact-check organisation and number is fictional; place names are real. Platform names only describe the channel type. Source links use fictional .example domains and open inside the demo only.',
    },
    summary: {
      mentions24h: k.count,
      mentionsPrev24h: k.prev,
      sentimentIndex: k.sentiment,
      negativeTopics: k.negTopics,
      reach24h: k.reach,
    },
    topics,
    sentimentSeries: series.map((p) => ({
      at: hm(p.at, lang),
      index: p.value,
    })),
    stories,
    hoaxes,
    mentions: ments.map((m) => ({
      id: m.id,
      time: hm(m.at, lang),
      publishedAt: m.publishedAt ?? null,
      platform: m.platform ?? null,
      platformName: m.platform ? PLATFORM_LABEL[m.platform][lang] : null,
      outlet: displayPublisher(m.outlet, m.publisherKind),
      publisherKind: m.publisherKind ?? null,
      kind: m.kind,
      author: m.publisherKind === 'warga' ? maskHandle(m.author) : m.author,
      title: m.title ? m.title[lang] : null,
      text: m.text[lang],
      sentiment: m.sentiment,
      score: m.score,
      topic: TOPIC[m.topic]?.[lang] ?? m.topic,
      reach: m.reach,
      engagement: m.engagement ?? null,
      storyId: m.storyId ?? null,
      kecamatan: kecName(m.kecamatanId),
      hoax: m.hoaxId ?? (m.rumor ? 'rumor' : null),
      url: m.url ?? null,
    })),
    deepAnalysis: deep
      ? {
          keywords: deep.input.keywords,
          periodDays: deep.input.days,
          sourceLang: deep.input.lang,
          dates: deep.dates,
          perKeyword: deep.keywords.map((x) => ({
            keyword: x.keyword,
            total: x.total,
            momentumPct: x.momentum,
            reach: x.reach,
            sentiment: x.sentiment,
            sentimentByLang: x.byLang,
            daily: x.daily,
          })),
          sources: deep.sources.map((x) => ({
            source: x.label[lang],
            platform: x.id === 'aduan' ? null : x.id,
            posts: x.count,
            excludedFromTotal: !!x.excluded,
          })),
          platforms: deep.platforms.map((x) => ({ platform: x.platform, platformName: PLATFORM_LABEL[x.platform][lang], posts: x.count, reach: x.reach, negative: x.neg, neutral: x.neu, positive: x.pos })),
          matchedMonitoredPosts: deep.matched,
          topics: deep.topics.map((x) => ({
            keyword: x.keyword,
            topic: x.label[lang],
            share: x.share,
          })),
          media: deep.media.map((m) => ({
            outlet: displayPublisher(m.outlet, m.publisherKind),
            platform: m.platform,
            platformName: PLATFORM_LABEL[m.platform][lang],
            posts: m.count,
            lean: m.lean,
            sampleUrl: m.sample.url,
          })),
          quotes: deep.quotes.map((q) => ({
            keyword: q.keyword,
            text: q.text[lang],
            url: q.url,
            platform: q.platform,
            platformName: PLATFORM_LABEL[q.platform][lang],
            publisher: displayPublisher(q.publisher, q.publisherKind),
            sentiment: q.sentiment,
            reach: q.reach,
            time: hm(q.at, lang),
          })),
          keywordsWithoutQuote: deep.unquoted,
          surveyQuestions: deep.survey.map((q) => q[lang]),
          insight: deep.insight[lang],
        }
      : null,
  }
}

export type RadarExport = ReturnType<typeof buildExport>

function sheets(x: RadarExport, lang: L): Sheet[] {
  const id = lang === 'id'
  const yes = id ? 'ya' : 'yes'
  const out: Sheet[] = [
    {
      name: id ? 'Ringkasan' : 'Summary',
      header: [id ? 'Butir' : 'Item', id ? 'Nilai' : 'Value'],
      widths: [34, 70],
      rows: [
        [id ? 'Produk' : 'Product', x.meta.product],
        [id ? 'Wilayah' : 'Region', x.meta.region],
        [id ? 'Tanggal' : 'Date', x.meta.day],
        [id ? 'Jam dunia' : 'World time', x.meta.worldTime],
        ['Seed', x.meta.seed],
        [id ? 'Catatan' : 'Note', x.meta.note],
        [id ? 'Mention 24 jam' : 'Mentions, 24 h', x.summary.mentions24h],
        [id ? 'Mention 24 jam sebelumnya' : 'Mentions, previous 24 h', x.summary.mentionsPrev24h],
        [id ? 'Indeks sentimen (−100…100)' : 'Sentiment index (−100…100)', x.summary.sentimentIndex],
        [id ? 'Isu negatif (topik dengan mention negatif)' : 'Negative issues (topics with negative mentions)', x.summary.negativeTopics],
        [id ? 'Perkiraan jangkauan' : 'Estimated reach', x.summary.reach24h],
        [id ? 'Cerita (24 jam)' : 'Stories (24 h)', x.stories.length],
      ],
    },
    {
      name: 'Mention',
      header: [
        'ID',
        id ? 'Jam' : 'Time',
        'Platform',
        'Outlet',
        id ? 'Jenis' : 'Kind',
        id ? 'Akun' : 'Account',
        id ? 'Teks' : 'Text',
        id ? 'Sentimen' : 'Sentiment',
        id ? 'Skor' : 'Score',
        id ? 'Topik' : 'Topic',
        id ? 'Jangkauan' : 'Reach',
        id ? 'Cerita' : 'Story',
        id ? 'Hoaks' : 'Hoax',
        'URL',
      ],
      widths: [10, 9, 11, 22, 9, 20, 70, 11, 8, 18, 11, 18, 10, 60],
      rows: x.mentions.map((m) => [m.id, m.time, m.platformName, m.outlet, m.kind, m.author, m.text, m.sentiment, m.score, m.topic, m.reach, m.storyId, m.hoax, m.url]),
    },
    {
      name: id ? 'Sumber' : 'Sources',
      header: [
        id ? 'Jenis' : 'Type',
        'ID',
        id ? 'Klaim / cerita' : 'Claim / story',
        'Platform',
        id ? 'Penerbit atau akun' : 'Publisher or account',
        id ? 'Jam' : 'Time',
        id ? 'Jangkauan' : 'Reach',
        id ? 'Unggahan pertama' : 'First post',
        'URL',
      ],
      widths: [12, 22, 44, 11, 24, 9, 11, 10, 70],
      rows: [
        ...x.hoaxes.flatMap((h) => h.sources.map((r): Cell[] => [id ? 'Peringatan' : 'Alert', h.id, h.claim, r.platformName, r.publisher, r.time, r.reach, r.firstPost ? yes : null, r.url])),
        ...x.stories.flatMap((st) => st.sources.map((r): Cell[] => [id ? 'Cerita' : 'Story', st.id, st.claim, r.platformName, r.publisher, r.time, r.reach, r.firstPost ? yes : null, r.url])),
      ],
    },
    {
      name: id ? 'Platform per cerita' : 'Platforms per story',
      header: [id ? 'Cerita' : 'Story', 'Platform', id ? 'Unggahan' : 'Posts', id ? 'Jangkauan' : 'Reach', id ? 'Negatif' : 'Negative', id ? 'Netral' : 'Neutral', id ? 'Positif' : 'Positive'],
      widths: [22, 12, 10, 12, 10, 10, 10],
      rows: x.stories.flatMap((st) => st.platformBreakdown.map((p): Cell[] => [st.id, p.platformName, p.posts, p.reach, p.negative, p.neutral, p.positive])),
    },
    {
      name: id ? 'Topik' : 'Topics',
      header: [id ? 'Topik' : 'Topic', 'Mention', id ? 'Jangkauan' : 'Reach', id ? 'Skor sentimen' : 'Sentiment score'],
      widths: [24, 10, 12, 16],
      rows: x.topics.map((t) => [t.label, t.mentions, t.reach, t.score]),
    },
    {
      name: id ? 'Sentimen' : 'Sentiment',
      header: [id ? 'Jam' : 'Time', id ? 'Indeks' : 'Index'],
      widths: [14, 10],
      rows: x.sentimentSeries.map((p) => [p.at, p.index]),
    },
    {
      name: id ? 'Hoaks' : 'Hoaxes',
      header: [
        'ID',
        id ? 'Terdeteksi' : 'Detected',
        id ? 'Klaim' : 'Claim',
        id ? 'Skor' : 'Score',
        id ? 'Sebaran/jam' : 'Spread/h',
        id ? 'Akun awal (fiktif, disamarkan)' : 'First accounts (fictional, masked)',
        id ? 'Bukti' : 'Evidence',
        'Status',
        id ? 'Status tinjauan' : 'Review status',
        id ? 'Klarifikasi' : 'Clarification',
      ],
      widths: [10, 11, 44, 8, 12, 40, 70, 13, 16, 40],
      rows: x.hoaxes.map((h) => [
        h.id,
        h.detectedAt,
        h.claim,
        h.score,
        h.spreadPerHour,
        h.accounts.join(', '),
        h.evidence,
        h.status,
        h.reviewStatus,
        h.clarification ? `${h.clarification.at} · ${h.clarification.tone} · ${h.clarification.channels.join(', ')} · ${clarAuditOf(h.id).approvedBy[lang]}` : null,
      ]),
    },
    {
      name: id ? 'Cek fakta' : 'Fact checks',
      header: [id ? 'Hoaks' : 'Hoax', id ? 'Lembaga (fiktif)' : 'Organisation (fictional)', id ? 'Vonis' : 'Verdict', id ? 'Jam' : 'Time', id ? 'Judul' : 'Title', 'URL'],
      widths: [10, 22, 14, 9, 50, 70],
      rows: x.hoaxes.flatMap((h) => h.factChecks.map((c): Cell[] => [h.id, c.publisher, c.verdictLabel, c.time, c.title, c.url])),
    },
    {
      name: id ? 'Jejak bukti' : 'Evidence trail',
      header: [id ? 'Hoaks' : 'Hoax', id ? 'Jam' : 'Time', id ? 'Langkah' : 'Step', id ? 'Keterangan' : 'Detail', 'URL'],
      widths: [10, 9, 18, 60, 70],
      rows: x.hoaxes.flatMap((h) => h.evidenceTrail.map((e): Cell[] => [h.id, e.time, e.stepLabel, e.label, e.url])),
    },
  ]
  const d = x.deepAnalysis
  if (d) {
    out.push({
      name: id ? 'Analisis volume' : 'Analysis volume',
      header: [id ? 'Tanggal' : 'Date', ...d.perKeyword.map((k) => k.keyword)],
      widths: [12, ...d.perKeyword.map(() => 16)],
      rows: d.dates.map((date, i) => [date, ...d.perKeyword.map((k) => k.daily[i] ?? null)]),
    })
    out.push({
      name: id ? 'Analisis sentimen' : 'Analysis sentiment',
      header: [
        id ? 'Kata kunci' : 'Keyword',
        'Total',
        id ? 'Momentum %' : 'Momentum %',
        id ? 'Jangkauan' : 'Reach',
        id ? 'Positif' : 'Positive',
        id ? 'Netral' : 'Neutral',
        id ? 'Negatif' : 'Negative',
        'ID +',
        'ID −',
        'EN +',
        'EN −',
      ],
      widths: [20, 10, 12, 12, 10, 10, 10, 8, 8, 8, 8],
      rows: d.perKeyword.map((k) => [
        k.keyword,
        k.total,
        k.momentumPct,
        k.reach,
        k.sentiment.pos,
        k.sentiment.neu,
        k.sentiment.neg,
        k.sentimentByLang.id.pos,
        k.sentimentByLang.id.neg,
        k.sentimentByLang.en.pos,
        k.sentimentByLang.en.neg,
      ]),
    })
    out.push({
      name: id ? 'Analisis platform' : 'Analysis platforms',
      header: [id ? 'Sumber' : 'Source', id ? 'Unggahan' : 'Posts', id ? 'Jangkauan' : 'Reach', id ? 'Negatif' : 'Negative', id ? 'Netral' : 'Neutral', id ? 'Positif' : 'Positive', id ? 'Catatan' : 'Note'],
      widths: [28, 10, 12, 10, 10, 10, 24],
      rows: [
        ...d.platforms.map((p): Cell[] => [p.platformName, p.posts, p.reach, p.negative, p.neutral, p.positive, null]),
        ...d.sources.filter((s) => s.excludedFromTotal).map((s): Cell[] => [s.source, s.posts, null, null, null, null, id ? 'di luar total' : 'not in the total']),
      ],
    })
    out.push({
      name: id ? 'Analisis topik & kutipan' : 'Analysis topics & quotes',
      header: [id ? 'Jenis' : 'Type', id ? 'Kata kunci' : 'Keyword', id ? 'Isi' : 'Content', id ? 'Nilai' : 'Value', 'Platform', 'URL'],
      widths: [16, 18, 80, 12, 12, 70],
      rows: [
        ...d.topics.map((t): Cell[] => [id ? 'Topik' : 'Topic', t.keyword, t.topic, t.share, null, null]),
        ...d.quotes.map((q): Cell[] => [id ? 'Kutipan' : 'Quote', q.keyword, `${q.text} (${q.publisher})`, q.reach, q.platformName, q.url]),
        ...d.media.map((m): Cell[] => [id ? 'Media & akun' : 'Media & accounts', '', `${m.outlet} · ${m.lean}`, m.posts, m.platformName, m.sampleUrl]),
        ...d.surveyQuestions.map((q): Cell[] => [id ? 'Pertanyaan survei' : 'Survey question', '', q, null, null, null]),
        [id ? 'Temuan' : 'Finding', '', d.insight, null, null, null],
      ],
    })
  }
  return out
}

/* ------------------------------------------------------------------ SpreadsheetML */

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
function colName(i: number): string {
  let s = ''
  let n = i + 1
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}
function cell(v: Cell, ref: string, style: number): string {
  const s = style ? ` s="${style}"` : ''
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`
  return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`
}
function sheetXml(sh: Sheet): string {
  const all: Cell[][] = [sh.header, ...sh.rows]
  const body = all.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => cell(v, `${colName(ci)}${ri + 1}`, ri === 0 ? 1 : 0)).join('')}</row>`).join('')
  const cols = sh.widths?.length ? `<cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${body}</sheetData></worksheet>`
}
const safeName = (n: string, used: Set<string>) => {
  let s = n.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31)
  let i = 2
  while (used.has(s.toLowerCase())) s = `${s.slice(0, 28)} ${i++}`
  used.add(s.toLowerCase())
  return s
}

export function xlsxFiles(list: Sheet[]): { name: string; data: string }[] {
  const used = new Set<string>()
  const names = list.map((s) => safeName(s.name, used))
  return [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${list.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: 'xl/workbook.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${list.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: 'xl/styles.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    },
    ...list.map((sh, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: sheetXml(sh),
    })),
  ]
}

/* ------------------------------------------------------------------ store-only ZIP */

let CRC: Uint32Array | null = null
function crc32(b: Uint8Array): number {
  if (!CRC) {
    CRC = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      CRC[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zipStore(files: { name: string; data: string }[], date = new Date(2026, 10, 17, 9, 0, 0)): Uint8Array {
  const enc = new TextEncoder()
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  const parts: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const f of files) {
    const name = enc.encode(f.name)
    const data = enc.encode(f.data)
    const crc = crc32(data)
    const lh = new DataView(new ArrayBuffer(30))
    lh.setUint32(0, 0x04034b50, true)
    lh.setUint16(4, 20, true)
    lh.setUint16(6, 0x0800, true)
    lh.setUint16(8, 0, true)
    lh.setUint16(10, dosTime, true)
    lh.setUint16(12, dosDate, true)
    lh.setUint32(14, crc, true)
    lh.setUint32(18, data.length, true)
    lh.setUint32(22, data.length, true)
    lh.setUint16(26, name.length, true)
    lh.setUint16(28, 0, true)
    parts.push(new Uint8Array(lh.buffer), name, data)
    const ch = new DataView(new ArrayBuffer(46))
    ch.setUint32(0, 0x02014b50, true)
    ch.setUint16(4, 20, true)
    ch.setUint16(6, 20, true)
    ch.setUint16(8, 0x0800, true)
    ch.setUint16(10, 0, true)
    ch.setUint16(12, dosTime, true)
    ch.setUint16(14, dosDate, true)
    ch.setUint32(16, crc, true)
    ch.setUint32(20, data.length, true)
    ch.setUint32(24, data.length, true)
    ch.setUint16(28, name.length, true)
    ch.setUint32(42, offset, true)
    central.push(new Uint8Array(ch.buffer), name)
    offset += 30 + name.length + data.length
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, cdSize, true)
  end.setUint32(16, offset, true)
  const all = [...parts, ...central, new Uint8Array(end.buffer)]
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0))
  let p = 0
  for (const a of all) {
    out.set(a, p)
    p += a.length
  }
  return out
}

/* ------------------------------------------------------------------ downloads */

function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}
const baseName = (s: WorldState, now: number) => `radar-isu_${s.regionId}_${s.day}_${String(Math.floor(now / 60)).padStart(2, '0')}${String(now % 60).padStart(2, '0')}`

/** download the workbook; returns the file name */
export function downloadXlsx(s: WorldState, now: number, lang: L): string {
  const data = buildExport(s, now, lang)
  const bytes = zipStore(xlsxFiles(sheets(data, lang)))
  const name = `${baseName(s, now)}.xlsx`
  save(
    new Blob([bytes as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    name,
  )
  return name
}

/** download the same data as JSON; returns the file name */
export function downloadJson(s: WorldState, now: number, lang: L): string {
  const name = `${baseName(s, now)}.json`
  save(
    new Blob([JSON.stringify(buildExport(s, now, lang), null, 2)], {
      type: 'application/json',
    }),
    name,
  )
  return name
}

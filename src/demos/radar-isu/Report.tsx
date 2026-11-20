/**
 * demos/radar-isu/Report.tsx — "Laporan" (spec P4): the daily public-opinion report, assembled from the live world
 * (KPIs, 24 h sentiment, top topics, hoax + clarification, the last Deep Analysis) in a printable PaperFrame.
 * Print / PDF, XLSX and JSON exports tick the "Ekspor laporan" mission. Labelled as a simulated demo document.
 * Tahap 11: the hoax section lists its source posts (platform, publisher, time, reach, fictional `.example` address;
 * the order of the on-screen table, `sortRows` newest first), the platform mix and the fact checks; a new section lists
 * the top stories with their sources. Addresses are printed as text, never as links (they are opened in-demo only).
 */
import { useMemo, useRef, useState } from 'react'
import { Button, Icon } from '../../demo-kit/ui'
import { PaperFrame, printPaper } from '../../demo-kit/frames'
import { LineChart } from '../../demo-kit/viz'
import { clockWib, compact, dateWib } from '../../demo-kit/viz/format'
import { useShell } from '../../demo-kit/shell'
import { clock, isoDay, rows, useWorld, world, type WorldState } from '../../demo-kit/world'
import { useI18n } from '../../lib/i18n'
import type { PlatformSlice } from '../../demo-kit/world/types'
import { PLATFORM_LABEL, displayPublisher } from '../../demo-kit/sources/platforms'
import { rowOfHoaxPost, rowOfMention, sortRows, type SourceRow } from '../../demo-kit/sources/rows'
import { VERDICT_LABEL } from '../../demo-kit/sources/strings'
import { clarAuditOf, hoaxPhase, negIssues, radarKpis, recoveryOf, sentSummary, sentimentIndex, signedIdx, useDeepResult, useNow } from './model'
import { enrichHoax, enrichedMentions } from './sources'
import { deriveStories, storyMentions } from './stories'
import { CHANNEL_LABEL, TOPIC, type Channel } from './strings'
import './deep-sources.css'

const S = {
  id: {
    bar: 'Laporan harian otomatis',
    print: 'Cetak / PDF',
    xlsx: 'Unduh XLSX',
    json: 'Unduh JSON',
    done: 'Berkas {f} terunduh.',
    printed: 'Dialog cetak dibuka.',
    kicker: 'Laporan Harian Opini Publik',
    title: 'Radar Isu · {r}',
    meta: '{d} · disusun otomatis pukul {t}',
    to: 'Untuk: Kepala Daerah · Kepala Diskominfo',
    sim: 'SIMULASI',
    s1: '1. Ringkasan eksekutif',
    s2: '2. Sentimen 24 jam',
    s3: '3. Topik teratas',
    s4: '4. Peringatan hoaks & tindak lanjut',
    s5: '5. Cerita teratas & sumbernya',
    s6: '6. Analisis mendalam terakhir',
    s7: '7. Rekomendasi',
    k1: 'Mention 24 jam',
    k2: 'Indeks sentimen',
    k3: 'Isu negatif',
    k4: 'Jangkauan',
    sum: 'Dalam 24 jam terakhir tercatat {n} mention (sebelumnya {p}) dengan indeks sentimen {v}. Topik terbesar adalah {top}; isu negatif terbesar {neg}.',
    sumNoNeg: 'tidak ada',
    hoaxNone: 'Tidak ada hoaks yang terdeteksi hari ini.',
    hoaxOn: 'Klaim “{c}” terdeteksi pukul {t} (skor kemungkinan hoaks {s}%, {n} unggahan). Bukti pembanding: {e} Status: perlu verifikasi, BELUM ditinjau dan diklarifikasi Humas.',
    hoaxDone:
      'Hoaks “{c}” terdeteksi pukul {t} (skor {s}%, {n} unggahan hoaks asli; gelembung “Isu bendungan” juga menghitung mention klarifikasi dan bantahan) dan diklarifikasi pukul {ct} dengan nada {tone} melalui {ch}. {move} Jejak persetujuan: disusun {by} pukul {dt}, disetujui {ap} pukul {at}{sim}, draf v{v}.',
    approvedSim: ' (persetujuan disimulasikan)',
    moveUp: 'Indeks sentimen naik {d} poin dalam 30 menit setelah klarifikasi, dari {a} menjadi {b}.',
    moveDown: 'Indeks sentimen turun {d} poin dalam 30 menit setelah klarifikasi, dari {a} menjadi {b}.',
    moveFlat: 'Indeks sentimen masih {a}; pemulihan dipantau 30 menit setelah terbit.',
    th: ['Topik', 'Mention', 'Jangkauan', 'Sentimen'],
    deepNone: 'Belum ada analisis mendalam hari ini. Jalankan dari tab Analisis Mendalam.',
    deepRow: '“{k}”: {n} unggahan dalam {d} hari, momentum {m}%, {neg}% negatif.',
    deepPlat: 'Sumber per platform: {p}.',
    deepQuotes: 'Kutipan kunci dan sumbernya',
    srcTitle: 'Sumber unggahan ({n})',
    srcTh: ['Platform', 'Penerbit atau akun', 'Jam', 'Jangkauan', 'Alamat (fiktif)'],
    first: 'unggahan pertama',
    followUp: 'pascaklarifikasi',
    storySplit: '{a} unggahan menyebarkan klaim (bagian 4); {b} unggahan pascaklarifikasi (bantahan dan liputan lanjutan) ikut dihitung dalam cerita ini.',
    platLine: 'Per platform: {p}.',
    fcTitle: 'Cek fakta (lembaga fiktif)',
    fcNone: 'Belum ada cek fakta yang cocok; status tetap perlu verifikasi.',
    fcRow: '{p}: {v} · {t}',
    review: { 'perlu-verifikasi': 'Status tinjauan: perlu verifikasi.', 'ditinjau-humas': 'Status tinjauan: ditinjau Humas.' } as Record<string, string>,
    storyRow: '{c}: {n} unggahan sejak {t}, jangkauan {r}.',
    storyMore: '{k} sumber terbaru dari {n}; daftar lengkap ada di ekspor XLSX dan JSON.',
    storyNone: 'Belum ada cerita dalam 24 jam terakhir.',
    urlNote: 'Alamat sumber memakai domain fiktif .example dan hanya dibuka di dalam demo.',
    recs: {
      hoaxOn: 'Terbitkan klarifikasi resmi atas klaim bendungan jebol dalam 30 menit dan sebarkan ke grup WA RT/RW.',
      hoaxDone: 'Pertahankan klarifikasi di kanal resmi 24 jam ke depan dan pantau unggahan ulang narasi lama.',
      neg: 'Siapkan informasi resmi untuk isu “{t}” dan koordinasikan dengan OPD terkait.',
      deep: 'Gunakan pertanyaan survei dari analisis mendalam untuk survei cepat warga pekan ini.',
      base: 'Lanjutkan pemantauan rutin; laporan berikutnya disusun otomatis besok pukul 07.00.',
    },
    tone: {
      tegas: 'tegas',
      menenangkan: 'menenangkan',
      informatif: 'informatif',
    } as Record<string, string>,
    sentTitle: 'Indeks sentimen 24 jam',
    sentUnit: '−100…100',
    foot: 'Dokumen demo GAMADA · semua media, akun, dan angka adalah data simulasi · bukan dokumen resmi',
  },
  en: {
    bar: 'Automatic daily report',
    print: 'Print / PDF',
    xlsx: 'Download XLSX',
    json: 'Download JSON',
    done: '{f} downloaded.',
    printed: 'Print dialog opened.',
    kicker: 'Daily Public Opinion Report',
    title: 'Radar Isu · {r}',
    meta: '{d} · assembled automatically at {t}',
    to: 'For: Regional Head · Head of the Comms Office',
    sim: 'SIMULATED',
    s1: '1. Executive summary',
    s2: '2. Sentiment, 24 h',
    s3: '3. Top topics',
    s4: '4. Hoax alerts & follow-up',
    s5: '5. Top stories & their sources',
    s6: '6. Latest deep analysis',
    s7: '7. Recommendations',
    k1: 'Mentions, 24 h',
    k2: 'Sentiment index',
    k3: 'Negative issues',
    k4: 'Reach',
    sum: 'In the last 24 hours there were {n} mentions (previously {p}) with a sentiment index of {v}. The biggest topic is {top}; the biggest negative issue is {neg}.',
    sumNoNeg: 'none',
    hoaxNone: 'No hoax was detected today.',
    hoaxOn: 'The claim “{c}” was detected at {t} (hoax likelihood {s}%, {n} posts). Counter-evidence: {e} Status: needs verification, NOT yet reviewed or clarified by the Comms Office.',
    hoaxDone:
      'The “{c}” hoax was detected at {t} (score {s}%, {n} original hoax posts; the “Dam rumour” bubble also counts the clarification and rebuttal mentions) and clarified at {ct} in a {tone} tone via {ch}. {move} Approval trail: drafted by the {by} at {dt}, approved by the {ap} at {at}{sim}, draft v{v}.',
    approvedSim: ' (simulated approval)',
    moveUp: 'The sentiment index rose {d} points in the 30 minutes after the clarification, from {a} to {b}.',
    moveDown: 'The sentiment index fell {d} points in the 30 minutes after the clarification, from {a} to {b}.',
    moveFlat: 'The sentiment index is still {a}; recovery is watched for 30 minutes after publishing.',
    th: ['Topic', 'Mentions', 'Reach', 'Sentiment'],
    deepNone: 'No deep analysis today yet. Run one from the Deep Analysis tab.',
    deepRow: '“{k}”: {n} posts over {d} days, {m}% momentum, {neg}% negative.',
    deepPlat: 'Sources by platform: {p}.',
    deepQuotes: 'Key quotes and their sources',
    srcTitle: 'Source posts ({n})',
    srcTh: ['Platform', 'Publisher or account', 'Time', 'Reach', 'Address (fictional)'],
    first: 'first post',
    followUp: 'after clarification',
    storySplit: '{a} posts spread the claim (section 4); {b} posts after the clarification (rebuttals and follow-up coverage) are also counted in this story.',
    platLine: 'By platform: {p}.',
    fcTitle: 'Fact checks (fictional organisations)',
    fcNone: 'No matching fact check yet; the status stays “needs verification”.',
    fcRow: '{p}: {v} · {t}',
    review: { 'perlu-verifikasi': 'Review status: needs verification.', 'ditinjau-humas': 'Review status: reviewed by the Comms Office.' } as Record<string, string>,
    storyRow: '{c}: {n} posts since {t}, reach {r}.',
    storyMore: 'The {k} newest of {n} sources; the full list is in the XLSX and JSON export.',
    storyNone: 'No story in the last 24 hours yet.',
    urlNote: 'Source addresses use fictional .example domains and open inside the demo only.',
    recs: {
      hoaxOn: 'Publish an official clarification of the dam-burst claim within 30 minutes and push it to neighbourhood WhatsApp groups.',
      hoaxDone: 'Keep the clarification on the official channels for the next 24 hours and watch for reposts of the old narrative.',
      neg: 'Prepare official information on “{t}” and coordinate with the agency in charge.',
      deep: 'Use the survey questions from the deep analysis for a quick citizen poll this week.',
      base: 'Keep routine monitoring; the next report is assembled automatically tomorrow at 07:00.',
    },
    tone: {
      tegas: 'firm',
      menenangkan: 'reassuring',
      informatif: 'informative',
    } as Record<string, string>,
    sentTitle: 'Sentiment index, 24 h',
    sentUnit: '−100…100',
    foot: 'GAMADA demo document · every outlet, account and number is simulated data · not an official document',
  },
}
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))
const sg = signedIdx

const selMentions = (s: WorldState) => s.mentions
const selHoax = (s: WorldState) => s.hoaxAlerts
const selMeta = (s: WorldState) => s.meta
const selHead = (s: WorldState) => ({
  day: s.day,
  region: s.region.name,
  seed: s.seed,
})
const eqHead = (a: ReturnType<typeof selHead>, b: ReturnType<typeof selHead>) => a.day === b.day && a.region === b.region && a.seed === b.seed
const selRegion = (s: WorldState) => s.region

type Strings = (typeof S)['id']
/** sources shown per story / alert in the printed report (the export carries all of them) */
const SRC_SHOWN = 6
const platformText = (slices: readonly PlatformSlice[], lang: 'id' | 'en') => slices.map((x) => `${PLATFORM_LABEL[x.platform][lang]} ${x.count}`).join(' · ')

/** a source table of the paper: the address is printed as text (opened in-demo only, never a link) */
/** a source's time: the clock on the report's day, else the date too (a post of the previous day) */
const whenText = (at: number, now: number, day: string, lang: 'id' | 'en') => {
  const d = Math.floor(at / 1440)
  return d === Math.floor(now / 1440) ? clockWib(at, lang) : `${dateWib(isoDay(day, d), lang, 'dayMonth')} ${clockWib(at, lang)}`
}

function SrcTable({ rows: list, t, lang, testId, now, day }: { rows: readonly SourceRow[]; t: Strings; lang: 'id' | 'en'; testId: string; now: number; day: string }) {
  return (
    <div className="dk-ri-doc-scroll">
      <table className="dk-ri-doc-table dk-ri-doc-src" data-testid={testId}>
        <thead>
          <tr>
            {t.srcTh.map((h, i) => (
              <th key={h} className={i === 2 || i === 3 ? 'is-num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id} className={r.firstPost ? 'is-first' : undefined} data-platform={r.platform} data-url={r.url}>
              <td>{PLATFORM_LABEL[r.platform][lang]}</td>
              <td>
                {displayPublisher(r.publisher, r.publisherKind)}
                {r.firstPost && <span className="dk-ri-doc-small"> · {t.first}</span>}
                {r.followUp && <span className="dk-ri-doc-small"> · {t.followUp}</span>}
              </td>
              <td className="is-num dk-num">{whenText(r.at, now, day, lang)}</td>
              <td className="is-num dk-num">{compact(r.reach, lang)}</td>
              <td>
                <code className="dk-ri-doc-url">{r.url}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Report() {
  const { lang } = useI18n()
  const t = S[lang]
  const shell = useShell()
  const now = useNow()
  const mentions = useWorld(selMentions)
  const hoaxAlerts = useWorld(selHoax)
  const meta = useWorld(selMeta)
  const head = useWorld(selHead, eqHead)
  const region = useWorld(selRegion)
  const deep = useDeepResult()
  const paper = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState('')

  const k = radarKpis(mentions, now)
  const series = sentimentIndex(mentions, now)
  const ph = useMemo(() => hoaxPhase({ mentions, hoaxAlerts, meta }, now), [mentions, hoaxAlerts, meta, now])
  const topics = useMemo(() => {
    const by = new Map<string, { n: number; reach: number; sum: number }>()
    for (const m of rows(mentions)) {
      if (m.at > now || m.at <= now - 1440) continue
      const g = by.get(m.topic) ?? { n: 0, reach: 0, sum: 0 }
      g.n++
      g.reach += m.reach
      g.sum += m.score
      by.set(m.topic, g)
    }
    return [...by.entries()]
      .map(([topic, g]) => ({
        topic,
        n: g.n,
        reach: g.reach,
        score: g.sum / g.n,
      }))
      .sort((a, b) => b.n - a.n)
  }, [mentions, now])
  const name = (topic: string) => TOPIC[topic]?.[lang] ?? topic
  const neg = negIssues(mentions, now)[0]

  // sources (Tahap 11): the hoax alert's source posts + fact checks, and the top stories with their sources
  const sw = useMemo(() => ({ seed: head.seed, day: head.day, region, mentions, hoaxAlerts, meta }), [head.seed, head.day, region, mentions, hoaxAlerts, meta])
  const hoaxSrc = useMemo(() => {
    if (ph.kind !== 'active' && ph.kind !== 'clarified') return null
    const eh = enrichHoax(ph.alert, sw)
    const em = enrichedMentions(sw)
    const list = (eh.sourcePosts ?? []).filter((p) => p.at <= now).map((p, i) => rowOfHoaxPost(ph.alert.id, p, i, p.mentionId ? em.byId[p.mentionId] : undefined))
    const by = new Map<string, PlatformSlice>()
    for (const r of list) {
      const x = by.get(r.platform) ?? { platform: r.platform, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
      x.count++
      x.reach += r.reach
      by.set(r.platform, x)
    }
    return {
      rows: sortRows(list, 'newest'),
      slices: [...by.values()].sort((a, b) => b.count - a.count),
      checks: (eh.factChecks ?? []).filter((c) => c.at <= now),
      review: eh.reviewStatus ?? 'perlu-verifikasi',
    }
  }, [ph, sw, now])
  const stories = useMemo(
    () =>
      deriveStories(sw, now)
        .slice(0, 4)
        .map((st) => ({ st, rows: sortRows(storyMentions(sw, st).map((m, i) => rowOfMention(m, i === 0)), 'newest') })),
    [sw, now],
  )

  const hoaxText = (() => {
    if (ph.kind !== 'active' && ph.kind !== 'clarified') return t.hoaxNone
    const a = ph.alert
    const base = {
      c: a.claim[lang],
      t: clockWib(a.at, lang),
      s: Math.round(a.score * 100),
      n: ph.posts.length,
      e: a.evidence?.[lang] ?? '',
    }
    if (ph.kind === 'active' || !a.clarification) return fill(t.hoaxOn, base)
    const rc = recoveryOf(mentions, now, a.clarification.at)
    const d = rc.after - rc.before
    const au = clarAuditOf(a.id)
    return fill(t.hoaxDone, {
      ...base,
      move: fill(d > 0 ? t.moveUp : d < 0 ? t.moveDown : t.moveFlat, { d: Math.abs(d), a: sg(rc.before), b: sg(rc.after) }),
      by: au.draftedBy[lang],
      ap: au.approvedBy[lang],
      dt: clockWib(au.draftedAt ?? a.clarification.at, lang),
      at: clockWib(au.approvedAt ?? a.clarification.at, lang),
      sim: au.simulated === false ? '' : t.approvedSim,
      v: au.version,
      ct: clockWib(a.clarification.at, lang),
      tone: t.tone[a.clarification.tone] ?? a.clarification.tone,
      ch: a.clarification.channels.map((c) => CHANNEL_LABEL[c as Channel]?.[lang] ?? c).join(', '),
      a: sg(rc.before),
      b: sg(rc.after),
    })
  })()

  const recs = [
    ph.kind === 'active' ? t.recs.hoaxOn : ph.kind === 'clarified' ? t.recs.hoaxDone : null,
    neg ? fill(t.recs.neg, { t: name(neg.topic) }) : null,
    deep ? t.recs.deep : null,
    t.recs.base,
  ].filter((x): x is string => !!x)

  const exportAs = async (kind: 'xlsx' | 'json') => {
    const m = await import('./export')
    const f = kind === 'xlsx' ? m.downloadXlsx(world.get(), clock.get().minutes, lang) : m.downloadJson(world.get(), clock.get().minutes, lang)
    shell.markMission('ekspor')
    setMsg(fill(t.done, { f }))
  }

  return (
    <div className="dk-ri-report">
      <div className="dk-ri-report-bar">
        <span className="dk-ri-k">
          <Icon name="doc" size={14} /> {t.bar}
        </span>
        <div className="dk-ri-report-act">
          <Button
            variant="primary"
            icon="print"
            onClick={() => {
              shell.markMission('ekspor')
              setMsg(t.printed)
              const el = paper.current?.querySelector('.dk-paper')
              if (el) printPaper(el)
            }}
            data-testid="ri-print"
          >
            {t.print}
          </Button>
          <Button variant="secondary" icon="download" onClick={() => void exportAs('xlsx')} data-testid="ri-rep-xlsx">
            {t.xlsx}
          </Button>
          <Button variant="secondary" icon="download" onClick={() => void exportAs('json')} data-testid="ri-rep-json">
            {t.json}
          </Button>
        </div>
        <span className="dk-ri-note" aria-live="polite">
          {msg}
        </span>
      </div>

      <div ref={paper}>
        <PaperFrame label={t.kicker} size="auto" className="dk-ri-paper">
          <header className="dk-ri-doc-h">
            <div>
              <p className="dk-ri-doc-kicker">{t.kicker}</p>
              <h2 className="dk-ri-doc-title">{fill(t.title, { r: head.region })}</h2>
              <p className="dk-ri-doc-meta">
                {fill(t.meta, {
                  d: dateWib(head.day, lang, 'long'),
                  t: clockWib(now, lang),
                })}
              </p>
              <p className="dk-ri-doc-meta">{t.to}</p>
            </div>
            <span className="dk-ri-doc-stamp">{t.sim}</span>
          </header>

          <section>
            <h3>{t.s1}</h3>
            <p>
              {fill(t.sum, {
                n: k.count,
                p: k.prev,
                v: sg(k.sentiment),
                top: topics[0] ? name(topics[0].topic) : '–',
                neg: neg ? name(neg.topic) : t.sumNoNeg,
              })}
            </p>
            <dl className="dk-ri-doc-kpis">
              <div>
                <dt>{t.k1}</dt>
                <dd className="dk-num">{k.count}</dd>
              </div>
              <div>
                <dt>{t.k2}</dt>
                <dd className="dk-num">{sg(k.sentiment)}</dd>
              </div>
              <div>
                <dt>{t.k3}</dt>
                <dd className="dk-num">{k.negTopics}</dd>
              </div>
              <div>
                <dt>{t.k4}</dt>
                <dd className="dk-num">{compact(k.reach, lang)}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3>{t.s2}</h3>
            <LineChart
              title={t.sentTitle}
              unit={t.sentUnit}
              seed={head.seed}
              x={series.map((p) => p.at)}
              xFormat={(x) => clockWib(Number(x), lang)}
              series={[
                {
                  id: 's',
                  label: t.sentTitle,
                  values: series.map((p) => p.value),
                },
              ]}
              yDomain={[-100, 100]}
              summary={sentSummary(series, lang, t.sentTitle)}
              height={170}
              format={(v) => sg(Math.round(v))}
            />
          </section>

          <section>
            <h3>{t.s3}</h3>
            <table className="dk-ri-doc-table">
              <thead>
                <tr>
                  {t.th.map((h, i) => (
                    <th key={h} className={i ? 'is-num' : undefined}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topics.slice(0, 6).map((x) => (
                  <tr key={x.topic}>
                    <td>{name(x.topic)}</td>
                    <td className="is-num dk-num">{x.n}</td>
                    <td className="is-num dk-num">{compact(x.reach, lang)}</td>
                    <td className="is-num dk-num">{sg(Math.round(x.score * 100))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section data-testid="ri-rep-hoax">
            <h3>{t.s4}</h3>
            <p>{hoaxText}</p>
            {hoaxSrc && (
              <>
                <p>
                  {t.review[hoaxSrc.review]} {fill(t.platLine, { p: platformText(hoaxSrc.slices, lang) })}
                </p>
                <p className="dk-ri-doc-sub">{fill(t.srcTitle, { n: hoaxSrc.rows.length })}</p>
                <SrcTable rows={hoaxSrc.rows} t={t} lang={lang} testId="ri-rep-hoax-src" now={now} day={head.day} />
                <p className="dk-ri-doc-sub">{t.fcTitle}</p>
                {hoaxSrc.checks.length ? (
                  <ul data-testid="ri-rep-fc">
                    {hoaxSrc.checks.map((c) => (
                      <li key={c.id} data-verdict={c.verdict}>
                        {fill(t.fcRow, { p: c.publisher, v: VERDICT_LABEL[c.verdict][lang], t: clockWib(c.at, lang) })} · <code className="dk-ri-doc-url">{c.url}</code>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{t.fcNone}</p>
                )}
              </>
            )}
          </section>

          <section data-testid="ri-rep-stories">
            <h3>{t.s5}</h3>
            {stories.length ? (
              stories.map(({ st, rows: list }) => (
                <div key={st.id} data-story={st.id}>
                  <p className="dk-ri-doc-sub">
                    {fill(t.storyRow, { c: st.claim[lang].replace(/[.!?…]+$/, ''), n: st.sources.length, t: clockWib(st.firstSeen, lang), r: compact(st.reach, lang) })}
                  </p>
                  <p className="dk-ri-doc-small">{fill(t.platLine, { p: platformText(st.platformBreakdown, lang) })}</p>
                  {list.some((r) => r.followUp) && (
                    <p className="dk-ri-doc-small" data-testid="ri-rep-story-split">
                      {fill(t.storySplit, { a: list.filter((r) => !r.followUp).length, b: list.filter((r) => r.followUp).length })}
                    </p>
                  )}
                  <SrcTable rows={list.slice(0, SRC_SHOWN)} t={t} lang={lang} testId="ri-rep-story-src" now={now} day={head.day} />
                  {list.length > SRC_SHOWN && <p className="dk-ri-doc-small">{fill(t.storyMore, { k: SRC_SHOWN, n: list.length })}</p>}
                </div>
              ))
            ) : (
              <p>{t.storyNone}</p>
            )}
            <p className="dk-ri-doc-small">{t.urlNote}</p>
          </section>

          <section>
            <h3>{t.s6}</h3>
            {deep ? (
              <ul>
                {deep.keywords.map((x) => (
                  <li key={x.keyword}>
                    {fill(t.deepRow, {
                      k: x.keyword,
                      n: x.total.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB'),
                      d: deep.input.days,
                      m: `${x.momentum > 0 ? '+' : ''}${x.momentum}`,
                      neg: Math.round(x.sentiment.neg * 100),
                    })}
                  </li>
                ))}
                <li>{fill(t.deepPlat, { p: platformText(deep.platforms, lang) })}</li>
              </ul>
            ) : (
              <p>{t.deepNone}</p>
            )}
            {deep && deep.quotes.length > 0 && (
              <>
                <p className="dk-ri-doc-sub">{t.deepQuotes}</p>
                <ul data-testid="ri-rep-quotes">
                  {deep.quotes.map((q) => (
                    <li key={`${q.keyword}|${q.mentionId}`} data-url={q.url}>
                      “{q.text[lang]}” · {displayPublisher(q.publisher, q.publisherKind)} ({PLATFORM_LABEL[q.platform][lang]}) · <code className="dk-ri-doc-url">{q.url}</code>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section>
            <h3>{t.s7}</h3>
            <ol>
              {recs.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </section>

          <footer className="dk-ri-doc-foot">{t.foot}</footer>
        </PaperFrame>
      </div>
    </div>
  )
}

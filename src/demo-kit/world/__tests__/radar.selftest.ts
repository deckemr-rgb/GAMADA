/**
 * Radar Isu source-layer self-tests (run from world.selftest.ts; also standalone:
 *   npx tsx src/demo-kit/world/__tests__/radar.selftest.ts).
 * Checks the data invariants of docs/build/tahap11-contract.md §4 on the mini fixture and on ALL THREE real packs
 * (Bojonegoro, Bandung, Padang), whatever REGION the world self-test runs on: determinism, ids and core fields
 * untouched, kind ⇔ platform, `.example` links only, real-time mapping, story totals, the hoax's source posts / fact
 * checks / evidence trail / review state, no stored-world mutation, kecamatan from the pack only, the
 * `ST-<rumor>` story, every story corroborated (≥ 3 posts on ≥ 2 platforms), no real outlet or fact-check
 * organisation, citizen handles masked in the AI context, and the source health rows.
 */
import { RegionPack } from '../../region/types'
import { MINI_PACK } from '../__fixtures__/mini-pack'
import { generateWorld } from '../seed'
import { createEvent, processEvents } from '../engine'
import { hoaxBurst } from '../satu-daerah'
import { HOAX_SCENARIO } from '../scenario-texts'
import { rows } from '../util'
import { isoToMinute, minuteToIso, timeMapOf } from '../timemap'
import type { AnyFollowUp, EventSource, Mention, WorldEvent, WorldState } from '../types'
import type { Seq } from '../ids'
import { PLATFORMS, SIM_FACT_CHECKERS, isSimUrl, kindOfPlatform, slugOf } from '../../sources/platforms'

type Ok = (cond: unknown, msg: string) => void

/** real Indonesian outlets, platforms' own sites and fact-check organisations: none may appear in the simulation */
const REAL_NAMES =
  /kompas|detik|tribun|tempo\b|cnn|cnbc|liputan6|okezone|sindonews|antara(news)?\b|republika|jawapos|kumparan|tirto|suara\.com|idntimes|merdeka\.com|viva\.co|beritasatu|metrotv|tvone|pikiran-?rakyat|ayobandung|prfm|harianhaluan|padangekspres|radarbojonegoro|blokbojonegoro|mafindo|turnbackhoax|cekfakta|kominfo|komdigi|tiktok\.com|youtube\.com|instagram\.com|facebook\.com|twitter\.com|x\.com|threads\.net|reddit\.com|kaskus|go\.id/i

/** the stored-world shape of a mention: no Tahap 11 field is ever written into the world */
const ENRICHED_KEYS = ['url', 'platform', 'title', 'thumbnail', 'lang', 'engagement', 'publishedAt', 'collectedAt', 'origin', 'publisherKind', 'matchedKeyword', 'storyId', 'kecamatanId'] as const

function run(state: WorldState, seq: Seq, type: AnyFollowUp['type'], payload: unknown, source: EventSource, at: number): WorldState {
  const e = createEvent(state, seq, type, payload as never, source, at)
  return processEvents(state, seq, [e as WorldEvent], (err) => console.error(err)).state
}

/** a world with the 10.00 rumour burst (each post at its own minute) and, optionally, the clarification */
function scenarioWorld(pack: RegionPack, seed: number, clarify: boolean): { s: WorldState; clarAt: number } {
  let s = generateWorld(pack, seed)
  const seq: Seq = { ...s.meta.seq }
  for (const p of hoaxBurst(s, 600)) s = run(s, seq, 'mention.created', p, 'radar-isu', p.at ?? 600)
  const h = rows(s.hoaxAlerts)[0]
  const clarAt = 640
  if (clarify && h) s = run(s, seq, 'clarification.published', { hoaxId: h.id, tone: 'menenangkan', channels: ['web', 'instagram', 'wa'] }, 'radar-isu', clarAt)
  return { s, clarAt }
}

/** the enrichment fields that must be identical for the same seed + region + mention id */
const fingerprint = (m: Mention) => JSON.stringify([m.id, m.url, m.platform, m.engagement, m.title, m.thumbnail, m.kecamatanId, m.storyId, m.publisherKind, m.lang, m.publishedAt, m.collectedAt, m.matchedKeyword])

export async function runRadarSourcesSelftest(ok: Ok, section: (n: string) => void, extraPacks: { label: string; pack: RegionPack }[] = []): Promise<void> {
  // loaded here, not at the top: the radar modules pull the world barrel (store, extensions), whose import-time
  // registrations must not leak into the world self-test sections that run before this one
  const { FACT_CHECK_DELAY_MIN, enrichHoax, enrichMention, enrichedMentions, isStoryId, sourceStatuses, storyIdForFocus } = await import('../../../demos/radar-isu/sources')
  const { STORY_MIN_PLATFORMS, STORY_MIN_POSTS, deriveStories, storyById, storyMentions, storyOfHoax } = await import('../../../demos/radar-isu/stories')
  const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { existsSync(p: URL): boolean; readFileSync(p: URL, enc: 'utf8'): string }
  const packs: { label: string; pack: RegionPack; real: boolean }[] = [{ label: 'mini fixture', pack: MINI_PACK, real: false }]
  for (const id of ['bojonegoro', 'bandung', 'padang']) {
    const url = new URL(`../../region/packs/${id}/pack.json`, import.meta.url)
    if (!fs.existsSync(url)) continue
    const parsed = RegionPack.safeParse(JSON.parse(fs.readFileSync(url, 'utf8')))
    if (parsed.success) packs.push({ label: `${id} pack.json`, pack: parsed.data, real: true })
  }
  for (const p of extraPacks) if (!packs.some((x) => x.pack.id === p.pack.id)) packs.push({ ...p, real: true })
  ok(packs.filter((p) => p.real).length >= 3 || packs.length >= 2, `radar sources: packs under test (${packs.map((p) => p.label).join(', ')})`)

  /* time map round trip */
  section('radar sources — time map')
  const map = timeMapOf({ day: '2026-11-17' })
  ok(minuteToIso(600, map) === '2026-11-17T10:00:00+07:00', `minute 600 → ${minuteToIso(600, map)}`)
  ok(minuteToIso(-90, map) === '2026-11-16T22:30:00+07:00', `minute −90 → previous day 22:30 (${minuteToIso(-90, map)})`)
  ok([0, 437, 1439, -1500, 2880].every((x) => isoToMinute(minuteToIso(x, map), map) === x), 'isoToMinute ∘ minuteToIso = identity')
  ok(isoToMinute('2026-11-17T03:00:00Z', map) === 600, 'a UTC time maps to the same world minute')

  for (const { label, pack, real } of packs) {
    section(`radar sources — ${label}`)
    const before = generateWorld(pack, 2026)
    const json0 = JSON.stringify(before)

    /* 1 · determinism: same seed + region + id ⇒ same enrichment; any processing order; another seed differs */
    const a = rows(enrichedMentions(before)).map(fingerprint)
    const twin = generateWorld(pack, 2026)
    const reversed = [...rows(twin.mentions)].reverse().map((m) => enrichMention(m, twin))
    ok(JSON.stringify(a) === JSON.stringify(reversed.reverse().map(fingerprint)), 'deterministic: same seed ⇒ same url/platform/engagement/… in any order')
    const other = rows(enrichedMentions(generateWorld(pack, 2027)))
    ok(other.some((m, i) => fingerprint(m) !== a[i]), 'another seed ⇒ other enrichment')

    /* 2 + 9 · ids, core fields, no mutation */
    const em = enrichedMentions(before)
    ok(JSON.stringify(em.ids) === JSON.stringify(before.mentions.ids), 'enrichedMentions keeps ids and order')
    ok(enrichedMentions(before) === em, 'enrichedMentions is memoised per table')
    const core = (m: Mention) => JSON.stringify([m.id, m.at, m.text, m.sentiment, m.score, m.topic, m.reach, m.rumor, m.hoaxId, m.outlet])
    ok(rows(em).every((m) => core(m) === core(before.mentions.byId[m.id]!)), 'core fields (id, at, text, sentiment, score, topic, reach, rumor, hoaxId, outlet) untouched')
    ok(JSON.stringify(before) === json0, 'the stored world is not mutated by enrichment')
    ok(rows(before.mentions).every((m) => ENRICHED_KEYS.every((k) => !(k in m))), 'stored mentions carry no enrichment field (version-8 core shape)')

    /* the scenario world: burst + clarification */
    const pre = scenarioWorld(pack, 2026, false).s
    const { s, clarAt } = scenarioWorld(pack, 2026, true)
    const rumor = s.meta.facts.hoax.rumor || HOAX_SCENARIO.rumor
    const ms = rows(enrichedMentions(s))

    /* 3 · kind ⇔ platform; 4 · .example links; 5 · real-time mapping */
    ok(ms.every((m) => m.platform && kindOfPlatform(m.platform) === m.kind && m.kind === s.mentions.byId[m.id]!.kind), 'kindOfPlatform(platform) === kind (stored kind unchanged)')
    ok(ms.every((m) => !!m.url && isSimUrl(m.url)), 'every mention url is under .example')
    const tm = timeMapOf(s)
    ok(ms.every((m) => m.publishedAt === minuteToIso(m.at, tm)), 'publishedAt = minuteToIso(at)')
    ok(ms.every((m) => isoToMinute(m.collectedAt!, tm) >= isoToMinute(m.publishedAt!, tm)), 'collectedAt ≥ publishedAt')
    ok(ms.every((m) => isoToMinute(m.collectedAt!, tm) - m.at <= 15), 'collection lag within the poll interval (≤ 15 min)')
    ok(ms.every((m) => m.origin === 'sim'), "origin 'sim' everywhere")
    ok(new Set(ms.map((m) => m.platform)).size >= 7, `platform variety (${new Set(ms.map((m) => m.platform)).size} of ${PLATFORMS.length})`)

    /* engagement, thumbnails, titles */
    ok(ms.every((m) => { const e = m.engagement!; return [e.views, e.likes, e.comments, e.shares].every((v) => Number.isInteger(v) && v >= 0) && e.views >= 1 && e.likes <= e.views }), 'engagement: integers, likes ≤ views')
    ok(ms.every((m) => (m.platform === 'tiktok' || m.platform === 'youtube') === (m.thumbnail?.kind === 'video' && (m.thumbnail.durationSec ?? 0) > 0)), 'video thumbnails (with a duration) exactly on TikTok / YouTube')
    ok(ms.every((m) => (m.platform === 'news' || m.platform === 'web' || m.platform === 'youtube') === !!m.title), 'titles on articles and videos only')
    const cutTitle = ms.find((m) => m.title && /(?:^|\s)(?:kec|kab|kel|jl|no|rp|dr)\.$/i.test(m.title.id))
    ok(!cutTitle, `no title is cut after an abbreviation such as "Kec." (${cutTitle?.title?.id ?? 'none'})`)
    ok(deriveStories(s, 720).flatMap((x) => [x.claim.id, x.claim.en]).every((c) =>!/(?:^|\s)(?:kec|kab|jl|no|rp)\.$/i.test(c)), 'no story claim is cut after an abbreviation')
    ok(ms.every((m) => m.thumbnail && m.thumbnail.hue >= 0 && m.thumbnail.hue < 360), 'thumbnail hue in 0..359')
    ok(ms.every((m) => !!m.matchedKeyword), 'every post has a matched keyword')

    /* 10 · kecamatan from the pack only */
    const kecIds = new Set(s.region.kecamatan.map((k) => k.id))
    ok(ms.every((m) => !m.kecamatanId || kecIds.has(m.kecamatanId)), 'kecamatanId is a pack kecamatan')
    const cov = ms.filter((m) => m.kecamatanId).length / ms.length
    ok(!real || cov >= 0.7, `kecamatan coverage ${(cov * 100).toFixed(0)} %`)
    ok(ms.filter((m) => m.rumor === rumor).every((m) => !!m.kecamatanId), 'every rumour post is placed')

    /* 11 · the rumour story, 6 · story totals, every story corroborated */
    const stories = deriveStories(s, 720)
    const st = stories.find((x) => x.id === `ST-${rumor}`)
    ok(!!st && stories[0] === st, `ST-${rumor} exists after 10:00 and comes first (${st?.sources.length} posts)`)
    ok(!deriveStories(pre, 590).some((x) => x.id === `ST-${rumor}`), 'no rumour story before the burst')
    ok(stories.length >= 3, `stories in the 24 h window (${stories.length})`)
    for (const x of stories) {
      const sm = storyMentions(s, x)
      const tag = `story ${x.id}`
      ok(isStoryId(x.id), `${tag}: id shape`)
      ok(x.sources.length >= STORY_MIN_POSTS && new Set(sm.map((m) => m.platform)).size >= STORY_MIN_PLATFORMS, `${tag}: ≥ ${STORY_MIN_POSTS} sources on ≥ ${STORY_MIN_PLATFORMS} platforms (${x.sources.length}, ${x.platformBreakdown.length})`)
      ok(sm.length === x.sources.length && sm.every((m) => isSimUrl(m.url ?? '')), `${tag}: every source resolves, with a .example url`)
      ok(x.timeline.reduce((n, b) => n + b.total, 0) === x.sources.length, `${tag}: sum(timeline.total) = sources`)
      ok(x.platformBreakdown.reduce((n, p) => n + p.count, 0) === x.sources.length, `${tag}: sum(platformBreakdown.count) = sources`)
      ok(x.timeline.every((b) => Object.values(b.byPlatform).reduce((n, v) => n + (v ?? 0), 0) === b.total), `${tag}: per-platform hour buckets add up`)
      ok(x.timeline.every((b, i) => b.hour % 60 === 0 && (i === 0 || b.hour === x.timeline[i - 1]!.hour + 60)), `${tag}: contiguous hour buckets`)
      ok(sm.every((m, i) => i === 0 || sm[i - 1]!.at <= m.at) && x.firstSeen === sm[0]!.at, `${tag}: sources oldest first, sources[0] = first post`)
      ok(Object.values(x.kecamatanCounts).reduce((n, v) => n + v, 0) === sm.filter((m) => m.kecamatanId).length, `${tag}: kecamatan counts add up`)
      ok(x.sentiment.length === x.sources.length && x.sentiment.every((p) => p.value >= -100 && p.value <= 100), `${tag}: sentiment line in −100…100`)
    }
    ok(JSON.stringify(deriveStories(scenarioWorld(pack, 2026, true).s, 720)) === JSON.stringify(stories), 'stories are deterministic')
    ok(storyById(s, 720, `ST-${rumor}`) === st, 'storyById finds the rumour story')
    // the rule holds at EVERY minute of the burst, not only at 12.00 (a rumour is no exception)
    const bad: string[] = []
    for (const t of [...Array.from({ length: 61 }, (_, i) => 600 + i), 690, 720, 900, 1200, 1439]) {
      for (const x of deriveStories(s, t)) {
        const plats = new Set(storyMentions(s, x).map((m) => m.platform)).size
        if (x.sources.length < STORY_MIN_POSTS || plats < STORY_MIN_PLATFORMS) bad.push(`${t}:${x.id}(${x.sources.length}/${plats})`)
      }
    }
    ok(bad.length === 0, `every story corroborated at every minute 10.00–11.00 and later (${bad.slice(0, 4).join(' ') || 'none bad'})`)
    ok(!!deriveStories(s, 621).find((x) => x.id === `ST-${rumor}`), 'the rumour story exists once the hoax alert is raised')

    /* recovery: the story's sentiment rises after the clarification */
    if (st) {
      const low = Math.min(...st.sentiment.filter((p) => p.at < clarAt).map((p) => p.value))
      const last = st.sentiment[st.sentiment.length - 1]!.value
      ok(last >= low + 20, `story sentiment recovers after the clarification (${low} → ${last})`)
    }

    /* 7 + 8 · the hoax: source posts, fact checks, evidence trail, review state */
    const h0 = rows(pre.hoaxAlerts)[0]
    const h1 = rows(s.hoaxAlerts)[0]
    ok(!!h0 && !!h1, 'the burst raised a hoax alert')
    if (h0 && h1) {
      const e0 = enrichHoax(h0, pre)
      const e1 = enrichHoax(h1, s)
      ok(e0.reviewStatus === 'perlu-verifikasi' && e1.reviewStatus === 'ditinjau-humas', "reviewStatus: 'perlu-verifikasi' before, 'ditinjau-humas' after the clarification")
      for (const [e, w, tag] of [[e0, pre, 'active'], [e1, s, 'clarified']] as const) {
        const sp = e.sourcePosts ?? []
        ok(sp.length >= 6, `${tag}: hoax has source posts (${sp.length})`)
        ok(sp.every((p, i) => i === 0 || sp[i - 1]!.at <= p.at), `${tag}: source posts oldest first`)
        ok(sp.filter((p) => p.firstPost).length === 1 && sp[0]!.firstPost, `${tag}: exactly one first post, the earliest`)
        ok(sp.every((p) => isSimUrl(p.url) && p.publisherKind === 'warga'), `${tag}: source posts on .example, spread by (masked) citizens`)
        ok(new Set(sp.map((p) => p.platform)).size >= 3, `${tag}: the rumour spreads over ≥ 3 platforms`)
        const story = storyOfHoax(w, 720, e)
        ok(!!story && story.sources[0] === sp[0]!.mentionId && story.id === e.storyId, `${tag}: first post = sources[0] of the hoax's story`)
        const fc = e.factChecks ?? []
        ok(fc.length === FACT_CHECK_DELAY_MIN.length && fc.every((c, i) => c.at === e.at + FACT_CHECK_DELAY_MIN[i]!), `${tag}: fact checks at detection + ${FACT_CHECK_DELAY_MIN.join(' / ')} min`)
        ok(fc.every((c) => SIM_FACT_CHECKERS.includes(c.publisher) && isSimUrl(c.url) && c.origin === 'sim'), `${tag}: fact checks by fictional organisations on .example`)
        ok(fc.every((c) => c.verdict === 'salah' || c.verdict === 'menyesatkan'), `${tag}: the dam claim is rated false / misleading (gauge data behind it)`)
        const tr = e.evidenceTrail ?? []
        ok(tr.every((x, i) => i === 0 || tr[i - 1]!.at <= x.at), `${tag}: evidence trail in time order`)
        const kinds = tr.map((x) => x.kind)
        ok(['klaim', 'sebaran', 'bukti', 'cek-fakta'].every((k) => kinds.includes(k as never)), `${tag}: trail has claim, spread, evidence, fact check`)
        ok(tr.every((x) => !x.url || isSimUrl(x.url)), `${tag}: trail links on .example`)
        ok(tr.every((x) => x.label.id.trim() && x.label.en.trim() && !/undefined|NaN/.test(x.label.id + x.label.en)), `${tag}: trail labels in ID and EN, no undefined / NaN`)
      }
      const k1 = (e1.evidenceTrail ?? []).map((x) => x.kind)
      ok(k1.includes('klarifikasi') && k1.includes('pemulihan') && !(e0.evidenceTrail ?? []).some((x) => x.kind === 'klarifikasi'), 'clarification + recovery steps only after the clarification')
      ok(enrichHoax(h1, s) === e1, 'enrichHoax is memoised')
      ok(JSON.stringify(rows(s.hoaxAlerts)[0]) === JSON.stringify(h1) && !('sourcePosts' in h1), 'the stored hoax alert is not mutated')

      /* ?focus= → story */
      ok(storyIdForFocus(s, h1.id) === `ST-${rumor}`, '?focus=<hoax id> → its story')
      const m0 = ms.find((m) => !m.rumor && !m.hoaxId)!
      ok(storyIdForFocus(s, m0.id) === m0.storyId, '?focus=<mention id> → its story')
      ok(storyIdForFocus(s, `ST-${rumor}`) === `ST-${rumor}` && storyIdForFocus(s, 'TMA-0001') === null, '?focus=ST-… passes, unknown ids → null')
    }

    /* 14 · no real outlet / organisation / platform domain, anywhere */
    const names = [...ms.flatMap((m) => [m.outlet, m.author, m.url ?? '']), ...rows(s.hoaxAlerts).flatMap((h) => { const e = enrichHoax(h, s); return [...(e.factChecks ?? []).flatMap((c) => [c.publisher, c.url]), ...(e.sourcePosts ?? []).map((p) => p.url)] })]
    const real0 = names.filter((n) => REAL_NAMES.test(n))
    ok(real0.length === 0, `no real outlet / fact checker / platform domain (${real0.slice(0, 3).join(', ')})`)

    /* 15 · masking: rumour accounts are citizens; the AI context never carries a raw citizen handle */
    ok(ms.filter((m) => m.rumor === rumor).every((m) => m.publisherKind === 'warga'), "rumour posts: publisherKind 'warga' (masked on screen)")
    // §7.3 "di-hash sejak dikumpulkan": a citizen post link never carries the handle, only a stable pseudonym
    const citizen = ms.filter((m) => m.publisherKind === 'warga')
    const leaked = citizen.filter((m) => slugOf(m.outlet).length > 2 && (m.url ?? '').includes(`/@${slugOf(m.outlet)}/`))
    ok(citizen.length > 0 && leaked.length === 0, `citizen post links are pseudonymised (${leaked.slice(0, 2).map((m) => m.url).join(', ')})`)
    const token = new Map<string, string>()
    let stable = true
    for (const m of citizen) {
      const seg = (m.url ?? '').match(/\/@([^/]+)\//)?.[1]
      if (!seg) continue
      if (token.has(m.outlet) && token.get(m.outlet) !== seg) stable = false
      token.set(m.outlet, seg)
    }
    ok(stable && new Set(token.values()).size === token.size, 'one citizen account ⇒ one stable pseudonym, distinct per account')
    // the AI context reads the radar's UI strings (lib/i18n → Vite's import.meta.env): checked when that loads in node
    const ctxMod = await import('../../../demos/radar-isu/ctx').catch((err: unknown) => {
      if (!/BASE_URL|import\.meta/.test(String(err))) throw err
      return null
    })
    if (ctxMod) {
      const ctx = ctxMod.radarCtx(s, 720)
      const cj = JSON.stringify(ctx)
      const rawCitizens = [...new Set(ms.filter((m) => m.publisherKind === 'warga').map((m) => m.outlet))].filter((h) => cj.includes(`"${h}"`))
      ok(rawCitizens.length === 0, `AI context: citizen handles masked (${rawCitizens.join(', ')})`)
      ok(ctx.latest.every((m) => isSimUrl(m.url) && PLATFORMS.includes(m.platform)), 'AI context: latest posts carry url + platform')
      ok(!!ctx.hoax && ctx.hoax.reviewStatus === 'ditinjau-humas' && !!ctx.hoax.firstPost && isSimUrl(ctx.hoax.firstPost.url) && ctx.hoax.factChecks.length === 2, 'AI context: hoax review state, first post, fact checks')
      ok(ctx.stories[0]?.id === `ST-${rumor}` && ctx.sources.watched === PLATFORMS.length + 1, 'AI context: stories + source health')
    } else if (label === packs[0]!.label) console.log('  (AI context checks need the Vite env; covered by the radar e2e)')

    /* 16 · source health */
    const now = 720
    const ss = sourceStatuses(s, now)
    ok(ss.length === PLATFORMS.length + 1 && new Set(ss.map((x) => x.id)).size === ss.length, `source health: ${ss.length} rows (9 platforms + fact check), unique ids`)
    const today = ms.filter((m) => m.at >= 0 && m.at <= now).length
    ok(ss.filter((x) => x.platform !== 'cek-fakta').reduce((n, x) => n + x.count, 0) === today, `source health: platform counts = posts that entered today (${today})`)
    ok(ss.find((x) => x.platform === 'cek-fakta')!.count === 2, 'source health: 2 fact checks published by 12:00')
    ok(ss.every((x) => x.origin === 'sim' && (x.lastUpdatedMin ?? Infinity) <= now && x.lastUpdated === minuteToIso(x.lastUpdatedMin!, tm) && ['ok', 'lambat', 'gangguan', 'mati'].includes(x.status)), 'source health: sim rows, last update ≤ now, valid status')
    ok(ss.every((x) => (x.status === 'gangguan') === !!x.error), 'source health: an outage carries its reason')
    ok(JSON.stringify(sourceStatuses(s, now)) === JSON.stringify(ss), 'source health is deterministic')
    let outages9to12 = 0
    for (let t = 540; t < 720; t += 15) outages9to12 += sourceStatuses(s, t).filter((x) => x.status === 'gangguan').length
    ok(outages9to12 === 0, 'no simulated outage during the 09–12 scenario window')
  }
}

// standalone run
const proc = (globalThis as unknown as { process?: { argv?: string[]; exit(c: number): never } }).process
if (proc?.argv?.[1] && /radar\.selftest\.ts$/.test(proc.argv[1].replace(/\\/g, '/'))) {
  let pass = 0
  let fail = 0
  await runRadarSourcesSelftest(
    (c, m) => {
      if (c) pass++
      else {
        fail++
        console.error('  ✗', m)
      }
    },
    (n) => console.log(`\n▸ ${n}`),
  )
  console.log(`\n${fail ? '✗' : '✓'} ${pass} passed, ${fail} failed`)
  proc.exit(fail ? 1 : 0)
}

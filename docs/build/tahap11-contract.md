# Tahap 11: lane contract (shared foundation)

This contract is binding for the three parallel lanes A, B and C of Tahap 11. The plan is `docs/build/tahap11-plan.md`. The spec sections are §6, §7.3, §11 and §12 of `docs/PROMPT-VSCODE-TAHAP9-16.md`. The kit summary is the "Tahap 11" section of `src/demo-kit/CONTRACTS.md`.

Contract base: HEAD `f12a451` plus the uncommitted contract files listed in §1. Self-checks at handover: `npx tsc -b` clean, world selftest 2392/0, `node tools/gate-t10.mjs` PASS, control-byte grep empty.

## 1. What the contract step created (FROZEN unless noted)

| File | Content | Status |
|---|---|---|
| `src/demo-kit/world/types.ts` | `Platform`, `DataOrigin`, `IsoTime`, `PostLang`, `PublisherKind`, `Engagement`, `ThumbSpec`; optional fields on `Mention` and `HoaxAlert`; `HoaxSourcePost`, `FactVerdict`, `FactCheck`, `EvidenceStepKind`, `EvidenceStep`, `ReviewStatus`, `PlatformSlice`, `SpreadBucket`, `StoryPoint`, `Story`, `SourceQuote`, `SourceHealth`, `SourceStatus`, `TimeMap` | FROZEN. A change goes through the orchestrator. |
| `src/demo-kit/world/util.ts` | `WORLD.version` 7 → 8 | FROZEN |
| `src/demo-kit/world/timemap.ts` | `WIB_OFFSET_MIN`, `timeMapOf`, `offsetText`, `minuteToIso`, `isoToMinute`, `nowToMinute`. Not in the world barrel. | FROZEN |
| `src/demo-kit/sources/platforms.ts` | `PLATFORMS`, `isPlatform`, `kindOfPlatform`, `VIDEO_PLATFORMS`, `isVideoPlatform`, `PLATFORM_LABEL`, `platformName`, `SIM_TLD`, `slugOf`, `slugCut`, `outletHost`, `platformHost`, `factCheckHost`, `isSimUrl`, `simPostUrl`, `SIM_FACT_CHECKERS`, `maskHandle`, `displayPublisher` | Owned by B. Add-only: never rename, remove or change the meaning of an export. |
| `src/demo-kit/sources/rows.ts` | `SourceRow`, `SourceSort`, `platformOfKind`, `rowOfMention`, `rowOfHoaxPost`, `rowOfFactCheck`, `sortRows`, `platformsOf`, `kindAgrees`, `durationText` | Owned by B. Add-only. |
| `src/demo-kit/sources/types.ts` | Prop interfaces of every panel (§3) | Owned by B. Add-only: optional props only. |
| `src/demo-kit/sources/index.ts` | Barrel: types, pure helpers, `load*()`, `Lazy*`, `prefetchSourcePanels()` | Owned by B. Add-only. |
| `src/demo-kit/sources/{PlatformGlyph,PostThumb,SourceTable,PostPreviewCard,PlatformBreakdown,SpreadTimeline,FactCheckPanel,IssueChoropleth,SourceHealthPanel,SimSourcePreview}.tsx`, `strings.ts`, `sources.css` | Working stubs. They typecheck and render a usable panel. | Owned by B, free to rework. |
| `src/demos/radar-isu/sources.ts` | Simulated source layer (§4) | Owned by A. Signatures frozen; bodies free. |
| `src/demos/radar-isu/stories.ts` | Story derivation (§4) | Owned by A. Signatures frozen; bodies free. |
| `src/demos/radar-isu/source-ids.ts` | Added by lane A: the light first-load part (`storyIdOf`, `isStoryId`, `storyIdForFocus`, `platformOf`); re-exported by `sources.ts`. Citizen post links carry a pseudonym `@warga-xxxxxx`, never the handle. | Lane A |
| `src/demo-kit/CONTRACTS.md` | "Tahap 11" section | The orchestrator updates it at integration. Lanes report their changes in their summaries. |

None of the new modules is imported by any demo yet, so the bundle is unchanged until a lane wires them in.

## 2. File ownership

A lane edits ONLY its own files. To change a file outside its list, the lane asks the orchestrator. It never edits that file "just a little".

### Lane A: data, AI schema, proxy
- `src/demos/radar-isu/{stories,sources,model,ctx,live-feed,scenario}.ts`
- `server/ai-proxy/**`: `src/schemas.ts`, `src/mock.ts`, `prompts/radar-isu.ts`, `test/selftest.ts`
- `src/demo-kit/ai/**` (`live.ts` schema mirror)
- `vite.config.ts` (the `/api/radar` proxy entry for T12, next to `/api/ai`)
- `src/demo-kit/world/__tests__/**` (extend the world selftest: enrichment invariants §5 on the 3 packs)

Tasks:
- Refine the generators.
- Update `model.ts`: replace `scannedToday()` with a selector that feeds `SourceHealthPanel` (`sourceStatuses`), or keep the export and mark it deprecated until B removes its last caller. A and B agree on the order through the orchestrator.
- `ctx.ts`: `radarCtx()` carries `url` and `platform` per mention and hoax post.
- AI quotes become `SourceQuote {text, url, platform, publisher}`. Change all 4 places in one go: `server/ai-proxy/src/schemas.ts` `analysis.quotes`, `src/demo-kit/ai/live.ts` `analysis.quotes`, `server/ai-proxy/src/mock.ts`, and `server/ai-proxy/prompts/radar-isu.ts`. Then `scenario.ts` (the simulated answer), then the selftest parity.

### Lane B: shared source UI and the Live screen
- `src/demo-kit/sources/**`
- `src/demos/radar-isu/{Live,HoaxCard,Stream,index}.tsx`
- `src/demos/radar-isu/radar-isu.css`
- `src/demos/radar-isu/strings.ts` (new keys for the panels; Deep and Report keep their own strings)
- `src/demos/radar-isu/mini.tsx` (only if the mini preview has to show platforms)

Tasks:
- Wire the panels into Live and HoaxCard on interaction: Story detail, hoax "Lihat sumber", the platform breakdown, the spread timeline, fact checks, the choropleth and source health. Do this with `load*()` and `Lazy*`, never with static imports.
- Replace the `streamScan` line with the source-health entry point.
- `?focus=` accepts `ST-…` (`isStoryId` from `sources.ts`).
- Show platform glyphs in the Stream.
- Mask citizen handles everywhere a publisher or account is shown, including `HoaxAlert.accounts` on the hoax card: rumour posts have `publisherKind: 'warga'`.

### Lane C: analysis, report, export, Pantau Merek, tests
- `src/demos/radar-isu/{Deep,deep-model,Report,export}.ts(x)`
- `src/demos/radar-isu/copy.ts` (product copy, if the wording about sources and exports changes)
- `src/demos/pantau-merek/**`
- `src/demo-kit/world/up/labels.ts`: the `BRAND_CHANNEL` entry only. instagram, x and tiktok become channel types shown with `PlatformGlyph` and the platform name; marketplace and ulasan-peta keep their generic labels.
- `tests/**`: new `tests/e2e/tahap11/`. Update `tahap2/radar-isu.spec.ts` and `tahap3/pantau-merek.spec.ts` without weakening them.

Tasks:
- Deep: linked quotes (`SourceQuote`), sources split per platform (not 3 ratio buckets), and the template quotes removed.
- Report and PDF/XLSX/JSON exports list sources with their URL. Use `sortRows` so the order matches the table.
- Pantau Merek uses `SourceTable`, `PlatformGlyph` and `SimSourcePreview` through `load*()`.

### Nobody edits (ask the orchestrator)
- `src/demo-kit/world/**` except A's `__tests__/**` and C's `BRAND_CHANNEL`. That includes `types.ts`, `util.ts`, `timemap.ts`, `seed.ts`, `natural-gen.ts`, `reactions.ts`, reducers, `texts.ts` and `scenario-texts.ts`.
- `src/demos/radar-isu/{Assistant,Clarify}.tsx` and `clarify-text.ts`.
- `src/demo-kit/tour/**`: tour chapter 6 hooks must keep working, and B keeps every `data-tour` / hook attribute in Live.
- `src/index.css`, `src-art/`, `tools/gate-t10.mjs`, `tools/budget.mjs`, `package.json`, and the other demos.

## 3. Interfaces

### World types (excerpt; full text in `src/demo-kit/world/types.ts`)
```ts
type Platform = 'web'|'news'|'youtube'|'tiktok'|'instagram'|'threads'|'x'|'facebook'|'forum'
type DataOrigin = 'sim'|'live';  type IsoTime = string;  type PostLang = 'id'|'jv'|'su'|'min'|'en'
type PublisherKind = 'media'|'resmi'|'terverifikasi'|'komunitas'|'warga'
interface Engagement { likes; comments; shares; views: number }
interface ThumbSpec { kind: 'video'|'photo'|'article'|'text'; motif: 'banjir'|'bendungan'|'jalan'|'kerumunan'|'dokumen'|'pasar'|'peta'|'umum'; hue: number; seed: number; durationSec?: number }
interface Mention { …existing…; url?; platform?; title?: Bi; thumbnail?: ThumbSpec; lang?: PostLang; engagement?: Engagement;
  publishedAt?: IsoTime; collectedAt?: IsoTime; origin?: DataOrigin; publisherKind?: PublisherKind; matchedKeyword?: string; storyId?: string; kecamatanId?: string }
interface HoaxSourcePost { mentionId?; url; platform: Platform; at: Minutes; publishedAt?; reach; publisher; publisherKind?; firstPost?: boolean }
type FactVerdict = 'salah'|'menyesatkan'|'sebagian-benar'|'benar'|'belum-terbukti'
interface FactCheck { id; publisher; url; verdict: FactVerdict; at: Minutes; title?: Bi; origin?: DataOrigin }
type EvidenceStepKind = 'klaim'|'sebaran'|'bukti'|'cek-fakta'|'klarifikasi'|'pemulihan'
interface EvidenceStep { kind: EvidenceStepKind; at: Minutes; label: Bi; ref?: EntityRef; url?: string }
type ReviewStatus = 'perlu-verifikasi'|'ditinjau-humas'
interface HoaxAlert { …existing…; sourcePosts?; factChecks?; evidenceTrail?; reviewStatus?; storyId? }
interface PlatformSlice { platform; count; reach; neg; neu; pos }
interface SpreadBucket { hour: Minutes; total: number; byPlatform: Partial<Record<Platform, number>> }
interface StoryPoint { at: Minutes; value: number }   // −100…100
interface Story { id; claim: Bi; topic; rumor?; hoaxId?; sources: string[]; firstSeen: Minutes; firstSeenAt?: IsoTime; lastSeen: Minutes;
  platformBreakdown: PlatformSlice[]; timeline: SpreadBucket[]; kecamatanIds: string[]; kecamatanCounts: Record<string, number>;
  sentiment: StoryPoint[]; reach: number; origin: DataOrigin }
interface SourceQuote { text: string; url: string; platform: Platform; publisher: string }
type SourceHealth = 'ok'|'lambat'|'gangguan'|'mati'
interface SourceStatus { id; platform: Platform|'cek-fakta'; label: Bi; status: SourceHealth; latencyMs; count; lastUpdated: IsoTime; lastUpdatedMin?: Minutes; origin: DataOrigin; error?: Bi; quotaLeft?: number|null }
interface TimeMap { day: string; offsetMin: number; origin: DataOrigin }
```

### Radar data API (lane A; signatures frozen)
```ts
// src/demos/radar-isu/sources.ts
type SourceWorld = Pick<WorldState, 'seed'|'day'|'region'|'mentions'|'hoaxAlerts'|'meta'>
storyIdOf(m: Mention, hoaxAlerts?: Table<HoaxAlert>): string        // 'ST-<rumor>' | 'ST-<topic>'
isStoryId(id: string): boolean
platformOf(m: Mention, seed: number): Platform
enrichMention(m: Mention, s: Pick<WorldState,'seed'|'day'|'region'|'hoaxAlerts'>): Mention
enrichedMentions(s: Pick<WorldState,'seed'|'day'|'region'|'mentions'|'hoaxAlerts'>): Table<Mention>   // same ids/order, memoised
FACT_CHECK_DELAY_MIN: readonly [18, 41]
enrichHoax(h: HoaxAlert, s: SourceWorld): HoaxAlert
sourceStatuses(s: SourceWorld, now: Minutes): SourceStatus[]       // 9 platforms + 'cek-fakta'
// src/demos/radar-isu/stories.ts
STORY_WINDOW_H = 24; STORY_MIN_POSTS = 3; STORY_MIN_PLATFORMS = 2   // 3 posts on 2 platforms (owner rule), topics AND rumours (final fix)
deriveStories(s: SourceWorld, now: Minutes, hours?: number): Story[]   // rumour stories first, then by post count
storyById(s, now, id, hours?): Story | null
storyOfHoax(s, now, h: HoaxAlert): Story | null
storyMentions(s, story): Mention[]                                       // enriched, oldest first
```

### Panel props (lane B; `src/demo-kit/sources/types.ts`)
```ts
PlatformGlyph      { platform: Platform|'cek-fakta'; size?; withLabel?; className? }
SourceTable        { rows: readonly SourceRow[]; caption: string; now: Minutes; onOpen(row); initialPlatform?; initialSort?: 'newest'|'biggest'; limit?; idPrefix?; className? }
PostPreviewCard    { row: SourceRow; onOpen?(row); compact?; className? }
PostThumb          { spec?: ThumbSpec; platform: Platform; width?; className? }      // (props in PostThumb.tsx)
PlatformBreakdown  { slices: readonly PlatformSlice[]; title?; onPick?(p); className? }
SpreadTimeline     { buckets: readonly SpreadBucket[]; steps?: readonly EvidenceStep[]; sentiment?: readonly StoryPoint[]; now; className? }
FactCheckPanel     { checks: readonly FactCheck[]; reviewStatus: ReviewStatus; now; onOpen(c: FactCheck); className? }
IssueChoropleth    { regionId: string; counts: Record<string, number>; kecamatan: {id,name}[]; onSelect?(id); className? }
SourceHealthPanel  { statuses: readonly SourceStatus[]; now; className? }
SimSourcePreview   { open: boolean; onClose(); row: SourceRow | null; returnFocus? }
SourceRow          { id; platform; publisher; publisherKind?; title: Bi|null; excerpt: Bi; at; publishedAt?; url; reach; engagement?; thumbnail?; sentiment?; firstPost?; origin; mentionId? }
```
Components are default and named exports. The entry points are `loadSourceTable()` … `loadPostThumb()`, `LazySourceTable` … `LazyPostThumb`, and `prefetchSourcePanels()`.

## 4. Data invariants (A guarantees them; the A selftest and C's e2e check them)
1. Determinism: the same seed, region and mention id always give the same url, platform, engagement, title, thumbnail, kecamatanId and storyId. There is no `Math.random`, no `Date.now`, and no dependence on processing order.
2. `enrichedMentions(s).ids` equals `s.mentions.ids`. Enrichment never changes `id`, `at`, `text`, `sentiment`, `score`, `topic`, `reach`, `rumor` or `hoaxId`.
3. `kindOfPlatform(m.platform) === m.kind` for every enriched mention (`kindAgrees`).
4. Every sim URL satisfies `isSimUrl(url)`: the host ends in `.example`. The sim never produces a real domain.
5. `publishedAt === minuteToIso(at, timeMapOf(s))` and `collectedAt >= publishedAt`.
6. Story totals: `sum(timeline.total) === sources.length` and `sum(platformBreakdown.count) === sources.length`. `sources` is oldest first, and `sources[0]` is the first post.
7. `enrichHoax(h).sourcePosts` is oldest first, exactly one has `firstPost: true`, and it is `sources[0]` of the hoax's story.
8. `reviewStatus === 'ditinjau-humas'` if and only if `h.status === 'diklarifikasi'` in the sim (a human published the clarification).
9. The world is never mutated. Enriched copies are memoised by object identity, so the world store and IndexedDB stay version-8 core shape.
10. `kecamatanId` comes only from a kecamatan named in the text, or from the flood kecamatan for the scenario rumour. It is never invented. Measured coverage: Bojonegoro 99 %, Bandung 81 %, Padang 84 %.
11. Story ids are stable: `ST-waduk-jebol` exists after 10:00 in all 3 packs (measured 13 posts after the burst plus clarification).

## 5. Honesty and ethics rules (spec §6.2, §7.3; owner decisions 1–5)
- Platform names (YouTube, TikTok, …) appear only as channel types, next to an own glyph. There are no brand logos or brand colours.
- Every outlet, account and fact-check organisation is fictional and labelled simulation. Never write fake news in the name of a real outlet or account. Never use a real fact-check organisation's name or domain (Mafindo / turnbackhoax, cekfakta.com, Kominfo / Komdigi, …). Use `SIM_FACT_CHECKERS`.
- Links use the reserved `.example` TLD only. "Buka sumber" opens `SimSourcePreview`, an in-demo dialog with a SIMULASI / SIMULATION watermark. There is never an `<a href>` to a sim URL, no `window.open`, and no fetch.
- Thumbnails are SVG illustrations from `ThumbSpec`. There are no photos and no downloaded third-party media.
- Citizen handles (`publisherKind: 'warga'`) are masked on screen with `displayPublisher` or `maskHandle`. Media, official, verified and community accounts may appear in full.
- The AI never rules "hoaks". The label "hoaks" needs `reviewStatus === 'ditinjau-humas'` plus a fact check or official comparison data. Otherwise show "perlu verifikasi" with the score and the reason.
- Every source panel carries the "Data simulasi" badge (`origin: 'sim'`). When rows are `origin: 'live'`, it shows "Data live · diperbarui …".
- Every visible string exists in ID and EN. There are no dead buttons. No internal stage wording may reach visitors (`gate-t10`).

## 6. Size and runtime rules
- radar-isu first load must stay ≤ 175 KB gzip (now 165.2 ID / 166.8 EN). `tools/budget.mjs` measures the default tab after networkidle + 3 s, so every new panel must load on interaction.
- `sources.ts` and `stories.ts` add a few KB. Load them from the code path that opens a panel, unless B and A measure that a static import from `Live.tsx` stays within budget. The integrator decides on the measured number.
- Meja Pimpinan is at 170.5, so world core additions must stay tiny. `timemap.ts` is outside the barrel, and the new types have no runtime cost.
- Motion: only timing and easing from `src/lib/motion.ts`, only transform and opacity, no backdrop-filter, one RAF via `gsap.ticker`, and cleanup on unmount.
- Base path: no new root-absolute raw hrefs; use `src/lib/base.ts`.
- Tests and builds run strictly one at a time. Only the integrator runs `npm run build`. Private dev servers use their own port (not 5173 or 4173) and are stopped when done.

## 7. Handover checks each lane runs before it reports
`npx tsc -b`; for A, `npx tsx src/demo-kit/world/__tests__/world.selftest.ts` and the ai-proxy selftest; `node tools/gate-t10.mjs`; and `grep -rlP '[\x00-\x08\x0B\x0C\x0E-\x1F]' src server/ai-proxy/src server/ai-proxy/prompts tests tools`, which must print nothing.

# Tahap 12: lane contract (Radar Isu Live)

Binding for the four parallel lanes A–D of Tahap 12. The plan is `docs/build/tahap12-plan.md`. The spec sections are §7.1–7.4, §11 and §12 of `docs/PROMPT-VSCODE-TAHAP9-16.md`. Source decisions with dates and URLs: `docs/build/tahap12-sumber.md`. The Tahap 11 base: `docs/build/tahap11-contract.md` and the "Tahap 11" section of `src/demo-kit/CONTRACTS.md`.

Contract base: HEAD `4c44c56` plus the files in §1. Self-checks at handover: proxy `npx tsc --noEmit` clean, web `npx tsc -b` clean.

## 1. What the contract step created (FROZEN; changes go through the orchestrator)

| File | Content |
|---|---|
| `server/ai-proxy/src/collect/types.ts` | Every shared shape: unions mirrored from the world, `RegionId`, `RadarMode`, `SourceAvailability`, `AdapterId`, `AdapterRequirement`, `SearchQuery`, `QueryTerm`, `FetchLike`, `AdapterContext`, `AdapterErrorCode`, `AdapterErrorInfo`, `AdapterStatus`, `AdapterBase`, `PostAdapter`, `FactCheckAdapter`, `SourceAdapter`, `NormalizedPost`, `NormalizedFactCheck`, `Stance`, `FactCheckMatch`, `EnrichmentResult`, the wire types (`PostWire`, `FactCheckWire`, `StoryWire`, `SourceStatusWire`, `RadarHealth`, `SearchRequest`, `SearchAccepted`, `RadarSnapshot`, `StoryDetail`, `SourcesHealth`, `ReviewRequest`, `EraseRequest`), the SSE events (`RadarEventName`, `RadarEventMap` and payloads), `RadarErrorCode`, `RadarErrorBody`, `LedgerKey`, `CostState`. Types only. |
| `src/demos/radar-isu/live/types.ts` | Browser mirror of every wire type and event payload, same names and fields. The world unions are imported from `src/demo-kit/world/types.ts`, so drift fails `tsc -b`. Bridges: `HealthRow`, `LiveMention`, `LiveStory`, plus type-level asserts. Types only, 0 bytes at runtime. |
| `docs/build/tahap12-sumber.md` | Final source decision table (ID). |
| this file | The contract. |

Rule for wire changes: edit both type files in the same change, bump `RadarWireVersion` in both, and lane A's selftest checks that both files declare the same version and the same `AdapterId` list (text comparison).

## 2. Architecture

```
server/ai-proxy/src/node.ts ──(only entry that imports collect/)──► collect/index.ts  mountRadar(app, env)
                                                                       ├─ store.ts      node:sqlite (RADAR_DB_PATH)
                                                                       ├─ scheduler.ts  polls live adapters per region
                                                                       ├─ routes.ts     /api/radar/* (Hono)
                                                                       ├─ sse.ts        event writer, ping, job fan-out
                                                                       ├─ presenter.ts  token check, failed-token limit
                                                                       ├─ cost.ts       $/day, Brave $/month, enrich tokens/day
                                                                       ├─ canon.ts dedupe.ts simhash.ts  URL + near-dup
                                                                       ├─ retention.ts  30 d purge, transient purge, erase list
                                                                       ├─ health.ts     AdapterStatus → SourceStatusWire, RadarHealth
                                                                       ├─ adapters/**   (lane B) one file per AdapterId
                                                                       ├─ enrich/**     (lane C) claim, sentiment, lang, cluster, factmatch, story
                                                                       └─ query/**      (lane C) query builder, region data
server/ai-proxy/src/{vercel,netlify,worker}.ts ──► app.ts fallback: /api/radar/health = {radar:false, mode:'off', reason:'serverless'}
browser: radar-isu first load ──(cheap probe, after paint)──► GET /api/radar/health
         └─ on interaction: import('./live/index') ──► snapshot + SSE stream ──► live store (parallel to the world store)
```

Why Node/Docker only (decision #18): the collector needs a scheduler, a long-lived SSE connection and a file database. Serverless platforms have none of the three. `node:sqlite` is built into Node 22.23 (SQLite 3.51.3, checked 21 Nov 2026). It prints an ExperimentalWarning and needs no npm install.

## 3. File ownership

A lane edits ONLY its own files. Anything else: ask the orchestrator. Nobody edits the two frozen type files.

### Lane A: collector core, routes, wiring
- `server/ai-proxy/src/collect/{index,store,dedupe,canon,simhash,scheduler,cost,routes,sse,presenter,retention,health}.ts`
- Wiring: `server/ai-proxy/src/{node,app,config,vercel,netlify,worker}.ts`, `server/ai-proxy/docker-compose.yml`, `server/ai-proxy/Dockerfile` (create `/data` owned by `node` before `USER node`), `server/ai-proxy/.env.example`, `server/ai-proxy/README.md` (a "Radar Isu Live" section), `server/ai-proxy/package.json` (script entries only, no dependencies).
- Tests: `server/ai-proxy/test/collect.selftest.ts` (in-memory `:memory:` DB, fixture adapters, frozen clock).
- Root `package.json`: script entries only (`radar:test` = the three proxy selftests; extend `ai:test` to run them). Never dependencies.

### Lane B: adapters and fixtures
- `server/ai-proxy/src/collect/adapters/**`: one file per `AdapterId` (`gdelt, rss, factcheck-rss, factcheck-google, youtube, brave, reddit, threads, instagram, facebook, x, tiktok, apify, google-news`), plus `index.ts` (`createAdapters(env): SourceAdapter[]`), `errors.ts` (`class AdapterError extends Error implements AdapterErrorInfo`), `feeds.ts` (the RSS feed list of `tahap12-sumber.md` with `region`, `publisher`, `aiOptOut`, `snippet: boolean`), `xml.ts` (a small RSS/Atom parser, no dependency), `mock.ts` (`fixtureFetch(dir)` for mock mode and tests, and `MOCK_CATALOG`: one fictional `.example` twin per real feed with the same region, scope, tier and flags; mock mode and the tests pass it as `createAdapters(env, { catalog })`, live mode uses `LIVE_CATALOG` from `feeds.ts`).
- `server/ai-proxy/test/fixtures/**` (SYNTHETIC replicas of each source's wire format, not recordings: same XML namespaces, element order, CDATA / HTML-in-description, entity encoding, date formats and JSON shapes, but every headline, teaser, link and image is invented and belongs to a fictional `.example` outlet of `MOCK_CATALOG`; officials by title only; no publisher content is redistributed, since the repo may become public; < 5 MB total; fake citizen handles listed in `test/fixtures/handles.json` so lane A's selftest can scan every table for them) and `server/ai-proxy/test/adapters.selftest.ts` (a contract test per adapter).
- `tools/radar-netcheck.mjs`: OPT-IN real network check of the keyless sources only (GDELT, every RSS feed, both fact-check feeds). It is never run by CI or `ai:test`. It prints a table (status, items, latency, robots ok), treats GDELT 429 as "terbatas" (not a failure), and spaces GDELT calls ≥ 6 s.

### Lane C: enrichment and query builder
- `server/ai-proxy/src/collect/enrich/**`: `index.ts` (`createEnricher(cfg, ledger)`, a batch queue), `schema.ts` (zod schemas of `EnrichmentResult`), `mock.ts` (deterministic heuristics), `lang.ts` (id / jv / su / min / en stopword scoring), `cluster.ts` (storyKey), `factmatch.ts`, `story.ts` (pure `buildStory(posts, factChecks, review): StoryWire`).
- `server/ai-proxy/src/collect/query/**`: `index.ts` (`buildQuery`, `watchList`, `kecamatanOf`), `regions.gen.ts` (GENERATED, committed).
- `tools/radar-regions.mjs`: reads `src/demo-kit/region/packs/*/pack.json` (JSON, never browser code) and writes `query/regions.gen.ts` deterministically: per region the name, short name, kecamatan `{id, name}`, river names, landmark names, market names and OPD short names.
- `server/ai-proxy/prompts/radar-enrich.ts` and `server/ai-proxy/test/enrich.selftest.ts`.

### Lane D: client, product page, e2e
- `src/demos/radar-isu/live/**` (new; everything except `types.ts` is lazy): `probe.ts` (the only first-load piece, ≤ 1 KB gzip), `index.ts`, `client.ts` (fetch + SSE reader), `store.ts`, `map.ts` (wire → world shapes), `Presenter.tsx`, `LiveBadge`/notice components, `strings.ts`, CSS.
- Minimal hooks in `src/demos/radar-isu/{index,Live,Stream,HoaxCard,model,strings,copy}.ts(x)`: keep every `data-tour` hook and the Tahap 11 behaviour.
- "Keamanan & Data" section: add an OPTIONAL `security?: { title: Bi; points: readonly CopyCard[] }` to `src/demos/copy-types.ts`, render it in `src/routes/produk/Sections.tsx` only when present, and fill it in `src/demos/radar-isu/copy.ts`. Other products are unchanged.
- `vite.config.ts`: the existing `/api/radar` dev proxy entry, made SSE-safe if needed (no buffering). Do not touch the build groups.
- `tests/e2e/tahap12/**`, including `mock-collector.ts`: a Playwright `page.route` stub that serves health, snapshot, stream (SSE text body), stories, sources/health, search and review from typed fixtures, with switches for "one source fails", "all fail", "no collector".

### Nobody edits (ask the orchestrator)
`src/demo-kit/world/**` (Tahap 11 types stay frozen), `src/demo-kit/sources/**` (render live rows through the existing props), `src/demo-kit/tour/**`, `src/index.css`, `src-art/`, `tools/gate-t10.mjs`, `tools/budget.mjs`, `playwright.config.ts`, the other demos, `server/ai-proxy/src/{claude,budget,kv,schemas,mock,products,ratelimit,log}.ts` (lane C uses `createClient` from `claude.ts` as it is).

## 4. Interfaces

### 4.1 Adapter (lane B implements, lane A calls)
Types in `collect/types.ts`: a `PostAdapter` has `search(q, ctx) → NormalizedPost[]`, a `FactCheckAdapter` has `lookup(q, ctx) → NormalizedFactCheck[]`. Both have `status() → AdapterStatus`, `requires`, `availabilityWhenReady`, `pollEveryMs`, `minIntervalMs`, `typicalMs`, `costUsd` + `costUnit`, and `storage`.

Rules:
- Availability is computed from env, never guessed. Every `requires.env` set and `approvalEnv` = '1' → `availabilityWhenReady`. Otherwise `belum-live` with `reason` (ID/EN) naming the missing item, e.g. "Menunggu Meta App Review untuk threads_keyword_search". Fixed states: `google-news` = `mati`, `tiktok` = `tidak-tersedia`, `x` without `X_ENABLED=1` = `mati`, `apify` without `APIFY_OWNER_APPROVED=1` = `mati`.
- An adapter that is not ready never touches the network. Calling `search` on it throws `AdapterError('not-configured' | 'not-approved')`.
- Every network call goes through `ctx.fetch`, which sets the User-Agent. Keys go in a header where the API allows it (Brave `X-Subscription-Token`, X `Authorization`), otherwise as `key=`. Keys never appear in logs, errors, `source_runs.error_msg` or the wire. Lane A redacts `key=` and `token=` in any logged URL.
- Before a paid call: `if (!ctx.reserve(usd)) throw new AdapterError('budget', …)`.
- Fail honestly: HTTP 429 → `rate-limited` with `retryAfterMs`; quota exhausted → `quota`; 401/403 → `blocked` (never retried with tricks); parse failure → `parse`. An empty result is `[]`, not an error.
- Poll intervals (`pollEveryMs`): rss 5 min, gdelt 15 min, factcheck-rss 30 min, factcheck-google 30 min, youtube 30 min (100 search calls/day: 48 for the schedule, the rest for the presenter), brave 60 min, threads / instagram / facebook / reddit / x 15 min.
- `typicalMs`: rss 600, gdelt 15000, factcheck-rss 1500, factcheck-google 800, youtube 700, brave 900, social 1200.
- Costs: brave $0.005 per call; x $0.005 per item; apify $0.0017 per item; the rest $0.

Normalisation rules every adapter follows:
- `id` / `url`: the adapter sets `url` to the platform's own permalink and `id = 'LV-' + base36 FNV-1a(url)` with its local helper (`adapters/util.ts`). It does NOT import lane A's `canon.ts`, so the lanes compile independently. Lane A's store is authoritative: on insert it runs `canonicalUrl()` (strip `utm_*`, `fbclid`, `gclid`, fragments, AMP variants, `www.`, trailing slash; force https) and recomputes `id` from the canonical url. A citizen post (`publisherKind: 'warga'`) must use the handle-free permalink form: X `https://x.com/i/status/<id>`, Instagram `https://www.instagram.com/p/<code>/`, Threads `https://www.threads.net/t/<code>`, Reddit `https://www.reddit.com/comments/<id>/`, YouTube `https://www.youtube.com/watch?v=<id>`. When no handle-free form exists, the post is DROPPED.
- `publisher` / `publisherKind`: news outlets from `feeds.ts` or the GDELT domain → `media`. Social accounts are `warga` unless on the per-region allowlist of official / media accounts (`adapters/accounts.ts`, empty by default; adding an entry needs evidence that the account is official), or the platform marks them verified → `terverifikasi`. A `warga` publisher is `ctx.pseudonym(platform, handle)`. The raw handle is never returned.
- `title` ≤ 200 chars and `snippet` ≤ 280 chars, both HTML-stripped and entity-decoded. `@handles` in text are replaced by `maskHandle` form (`@wa***88`), except allowlisted accounts. `snippet` comes from `<description>` / caption, never `content:encoded`. It is `''` when the feed has `snippet: false` (Antara).
- `lang`: the feed / API hint, else 'id'. Lane C refines it.
- `thumbnail`: a `ThumbSpec` derived deterministically from the url hash (kind from the platform, motif from title keywords, else 'umum'). `officialThumbUrl` only for YouTube (`i.ytimg.com`).
- `reach`: views when given (`reachEstimated: false`); otherwise a publisher tier (national media 50 000, regional media 8 000, local 2 000, social: likes + comments + shares × 10, minimum 50) with `reachEstimated: true`.
- `aiOptOut`: true for feeds whose robots.txt disallows AI agents (Antara, Tempo, Republika as of 21 Nov 2026).
- Fact-check verdict mapping (`factcheck-rss` title prefix, `factcheck-google` `textualRating`): SALAH, HOAKS, HOAX, FITNAH, PENIPUAN, KELIRU, FALSE → `salah`; DISINFORMASI, MISINFORMASI, MENYESATKAN, MISLEADING, SATIRE → `menyesatkan`; SEBAGIAN BENAR, PARTLY → `sebagian-benar`; BENAR, FAKTA, TRUE → `benar`; anything else → `belum-terbukti`. `ratingText` keeps the organisation's label.

### 4.2 NormalizedPost → Tahap 11 Mention (lane D `live/map.ts`)

| Mention field | From PostWire |
|---|---|
| `id` | `id` ('LV-…') |
| `at` | `isoToMinute(publishedAt, liveMap)` (`src/demo-kit/world/timemap.ts`) |
| `outlet`, `author` | `publisher` (already safe to show) |
| `kind` | `kind` (equals `kindOfPlatform(platform)`) |
| `text` | `{ id: snippet \|\| title \|\| '', en: same }`: original language, not translated. The EN UI labels it "original language". |
| `title` | `title ? { id: title, en: title } : undefined` |
| `sentiment`, `score`, `topic` | enrichment, or `'netral'`, `0`, `'umum'` until enriched |
| `reach`, `engagement`, `lang`, `thumbnail`, `url`, `platform`, `publishedAt`, `collectedAt`, `publisherKind`, `matchedKeyword`, `storyId`, `kecamatanId` | same field (`null` → `undefined`) |
| `origin` | `'live'` |
| `hoaxId`, `rumor` | unset (live HoaxAlerts are built from stories, below) |

StoryWire → Story: `firstSeen`/`lastSeen` = `isoToMinute(…)`; `timeline[].hour` = `isoToMinute(hourAt)`; `sentiment[].at` likewise; the rest is the same, with `origin: 'live'`. A live HoaxAlert for `HoaxCard` exists when `story.hoaxLikelihood ≥ 0.6`: `{ id: 'HX-' + story.id.slice(3), at: firstSeen, claim, score: hoaxLikelihood, spreadPerHour: last timeline bucket total, accounts: first 3 publishers, evidence: reasons[0] ?? null, topic, status: 'aktif', clarification: null, sourcePosts, factChecks (with `at` from `publishedAt ?? collectedAt`), evidenceTrail, reviewStatus, storyId }`.

Time mapping: `liveMap = { day: hello.timeMap.day, offsetMin: 420, origin: 'live' }` and `now = nowToMinute(liveMap)`. Posts from earlier days get negative minutes; that is allowed. The live store is separate from the world store: live records never enter the world tables, IndexedDB or the tour. Tour chapter 6 always runs on Simulasi.

### 4.3 SQLite schema (lane A, `store.ts`, `PRAGMA journal_mode=WAL`, `user_version = 1`)

```sql
CREATE TABLE posts (
  id TEXT PRIMARY KEY,                 -- 'LV-…'
  adapter_id TEXT NOT NULL, platform TEXT NOT NULL, kind TEXT NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  region TEXT NOT NULL, matched_keyword TEXT NOT NULL,
  publisher TEXT NOT NULL, publisher_kind TEXT NOT NULL,
  author_hash TEXT,                    -- full HMAC hex of the handle (grouping only; never the handle)
  title TEXT, snippet TEXT NOT NULL, lang TEXT NOT NULL,
  published_at INTEGER NOT NULL, collected_at INTEGER NOT NULL,   -- epoch ms
  engagement_json TEXT, reach INTEGER NOT NULL, reach_estimated INTEGER NOT NULL,
  thumb_json TEXT NOT NULL, official_thumb_url TEXT, duration_sec INTEGER,
  simhash TEXT NOT NULL,               -- 16 hex chars (64-bit)
  sh0 INTEGER NOT NULL, sh1 INTEGER NOT NULL, sh2 INTEGER NOT NULL, sh3 INTEGER NOT NULL,  -- 16-bit bands
  dup_of TEXT,                         -- near-duplicate from ANOTHER publisher (kept as spread)
  story_id TEXT, enrichment_json TEXT, enriched_at INTEGER,
  ai_opt_out INTEGER NOT NULL, transient INTEGER NOT NULL, expires_at INTEGER,
  public_ok INTEGER NOT NULL DEFAULT 0 -- passed the §7.3 public gate (§6)
);
CREATE INDEX posts_region_pub ON posts(region, published_at DESC);
CREATE INDEX posts_story ON posts(story_id);
CREATE INDEX posts_collected ON posts(collected_at);
CREATE INDEX posts_sh0 ON posts(sh0); CREATE INDEX posts_sh1 ON posts(sh1);
CREATE INDEX posts_sh2 ON posts(sh2); CREATE INDEX posts_sh3 ON posts(sh3);
CREATE INDEX posts_unenriched ON posts(enriched_at) WHERE enriched_at IS NULL;

CREATE TABLE stories (
  id TEXT PRIMARY KEY,                 -- 'ST-live-…'
  region TEXT NOT NULL, story_json TEXT NOT NULL,   -- StoryWire minus factChecks / review (rebuilt by enrich/story.ts)
  post_count INTEGER NOT NULL, hoax_likelihood REAL NOT NULL,
  first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX stories_region_last ON stories(region, last_seen DESC);

CREATE TABLE factchecks (
  id TEXT PRIMARY KEY, adapter_id TEXT NOT NULL, publisher TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, claim_text TEXT,
  verdict TEXT NOT NULL, rating_text TEXT NOT NULL, lang TEXT NOT NULL,
  published_at INTEGER, collected_at INTEGER NOT NULL
);
CREATE INDEX factchecks_collected ON factchecks(collected_at);
CREATE TABLE story_factchecks (
  story_id TEXT NOT NULL, factcheck_id TEXT NOT NULL, similarity REAL NOT NULL,
  PRIMARY KEY (story_id, factcheck_id)
);
CREATE TABLE reviews (                 -- human review audit (the only path to hoaxLabel)
  id INTEGER PRIMARY KEY, story_id TEXT NOT NULL, status TEXT NOT NULL,
  factcheck_id TEXT, note TEXT, at INTEGER NOT NULL
);
CREATE INDEX reviews_story ON reviews(story_id, at DESC);

CREATE TABLE jobs (
  id TEXT PRIMARY KEY, region TEXT NOT NULL, keywords_json TEXT NOT NULL, platforms_json TEXT NOT NULL,
  since INTEGER NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL   -- running | done | failed
);
CREATE TABLE source_runs (
  id INTEGER PRIMARY KEY, adapter_id TEXT NOT NULL, job_id TEXT, region TEXT,
  started_at INTEGER NOT NULL, latency_ms INTEGER, ok INTEGER NOT NULL, count INTEGER NOT NULL,
  http_status INTEGER, error_code TEXT, error_msg TEXT, cost_usd REAL NOT NULL DEFAULT 0
);
CREATE INDEX source_runs_adapter ON source_runs(adapter_id, started_at DESC);
CREATE TABLE cost_ledger (
  day TEXT NOT NULL, key TEXT NOT NULL,          -- WIB 'YYYY-MM-DD'; LedgerKey
  calls INTEGER NOT NULL, units INTEGER NOT NULL, usd REAL NOT NULL, tokens INTEGER NOT NULL,
  PRIMARY KEY (day, key)
);
CREATE TABLE erased (url_hash TEXT PRIMARY KEY, at INTEGER NOT NULL);  -- never collect again
```

Dedupe (lane A): (1) skip when `url_hash` is in `erased`; (2) `INSERT … ON CONFLICT(canonical_url) DO UPDATE` engagement and reach only; (3) near-duplicate: simhash over normalised `title + snippet` (lowercase, no punctuation, word 3-shingles, FNV-1a 64). Candidates share one 16-bit band within 72 h in the same region; Hamming ≤ 3 counts as a duplicate. Same publisher → drop. Another publisher → store with `dup_of`. Retention: delete posts (and their joins) with `collected_at < now − RADAR_RETENTION_DAYS`, transient posts after `expires_at` (collected + 1 h), stories without posts, factchecks, source_runs and jobs older than the retention, and cost_ledger older than 90 days. It runs at boot and hourly.

### 4.4 HTTP (lane A). Envelope for every non-2xx answer: `RadarErrorBody`

| Route | Auth | Answer |
|---|---|---|
| `GET /api/radar/health` | none | `RadarHealth`. Serverless: `{ radar:false, mode:'off', version:1, presenter:false, publicCache:false, regions:[], sources:{total:0,live:0}, lastCollectedAt:null, retentionDays:30, serverTime, reason:'serverless' }`. Node with radar disabled: the same with `reason:'disabled'`. |
| `GET /api/radar/sources/health` | none | `SourcesHealth` (all 14 adapters, honest states) |
| `GET /api/radar/snapshot?region=` | presenter token, or none when `publicCache` | `RadarSnapshot`. Without a token: only `public_ok` posts and their stories. 403 `unauthorized` when neither applies. |
| `GET /api/radar/stream?region=` | same as snapshot | SSE: `hello`, then new `post` / `story` / `factcheck` / `source_status` as the scheduler stores them. Public: public_ok only. |
| `POST /api/radar/search` | presenter | body `SearchRequest`: 1–10 keywords of 2–60 chars, `since` ≤ 7 days back, `platforms ⊆ Platform`. → 202 `SearchAccepted`. 400 `invalid_request` (with `issues`), 401 `unauthorized`, 409 `job_busy` (one running job per token), 429 `rate_limited` (6 searches per 10 min), 429 `budget_exhausted` (every paid adapter capped AND no free live adapter), 503 `radar_off`. |
| `GET /api/radar/stream?jobId=` | presenter | SSE of that job: `hello`, then results as each adapter answers (target: first `post` ≤ 60 s), a `source_status` per adapter after its call, `done` when every adapter finished or after 120 s (`reason:'timeout'`). 404 `not_found` for an unknown or expired job (job lifetime 10 min). |
| `GET /api/radar/stories/:id` | as snapshot | `StoryDetail`; 404 `not_found` |
| `POST /api/radar/review` | presenter | body `ReviewRequest` → 200 `{ story: StoryWire }`. `ditinjau-humas` requires a `factCheckId` already matched to the story (400 otherwise). Writes `reviews`. |
| `POST /api/radar/erase` | presenter | body `EraseRequest` → 200 `{ erased: number }`. Deletes the post(s) with that canonical url and records `erased`. |

CORS for `/api/radar/*`: the same allow-list as `/api/ai/*`, methods GET/POST/OPTIONS, headers `Content-Type, Authorization, X-Request-Id`. Foreign-origin POSTs are refused as for `/api/ai/*`. `Cache-Control: no-store`. SSE also sets `X-Accel-Buffering: no`.

SSE format: `event: <RadarEventName>\ndata: <JSON payload of RadarEventMap[name]>\n\n`, a `: ping` comment every 15 s, at most 20 concurrent public streams (above that, 429 `rate_limited`). Errors after the stream opened arrive as an `error` event and the stream closes. The client reads the stream with `fetch` + `ReadableStream` (the presenter token rides in a header; no token in URLs).

### 4.5 Presenter flow
- The server has `RADAR_PRESENTER_TOKEN` (≥ 24 chars; shorter → presenter off, logged at boot). Comparison: `timingSafeEqual(sha256(given), sha256(token))`. Failed tokens: 5 per 10 min per IP, then 429. Tokens are never logged.
- Client: the "Mode presenter" control appears only when `health.presenter` is true and the visitor opens `?presenter=1` (no dead button for normal visitors). The token dialog stores the token in `sessionStorage['gamada.radar.presenter']` inside try/catch and sends it as `Authorization: Bearer …`. "Keluar presenter" clears it. A 401 clears it and tells the user.
- Public visitors never trigger an outbound call: they read only `public_ok` cache (when `publicCache`), or stay on Simulasi.

### 4.6 Modes and config (lane A `config.ts`; every name in `.env.example` with an EMPTY value or a safe default)

| Env | Default | Meaning |
|---|---|---|
| `RADAR_ENABLED` | `0` (docker-compose sets `1`) | `1` = live mode on the Node entry |
| `RADAR_MOCK` / `--mock` | `0` | `1` = mock mode: the real adapters run against `fixtureFetch(test/fixtures)`, mock enrichment, `:memory:` DB unless `RADAR_DB_PATH` is set. No network, no key. `--mock` sets both `AI_MOCK` and `RADAR_MOCK`. |
| `RADAR_MOCK_FAIL` | empty | comma list of adapter ids, or `all`, that fail in mock mode (fallback demos and tests) |
| `RADAR_DB_PATH` | `./data/radar.sqlite` (Docker `/data/radar.sqlite`, named volume `radar_data`) | SQLite file |
| `RADAR_POLL` | `1` in live mode | background scheduler on/off |
| `RADAR_POLL_PAID` | `0` | `1` = the background scheduler also calls paid sources (Brave, X, Apify); default off so their caps stay for presenter searches |
| `RADAR_REGIONS` | `bojonegoro,bandung,padang` | regions polled |
| `RADAR_PRESENTER_TOKEN` | empty | presenter token (owner only) |
| `RADAR_PUBLIC_CACHE` | `0` | `1` = public visitors may read the public_ok cache |
| `RADAR_PSEUDONYM_SALT` | empty | HMAC salt (≥ 16 chars). Live mode refuses to start the collector without it (health `reason:'no-salt'`). Mock uses a fixed test salt. |
| `RADAR_USER_AGENT` | `GAMADA-RadarIsu/0.1 (demo)` | outbound User-Agent; must not contain an email or a person's name (checked at boot; otherwise the default is used) |
| `RADAR_DAILY_USD_CAP` | `2` | paid sources total per WIB day |
| `RADAR_BRAVE_MONTHLY_USD_CAP` | `10` | Brave per calendar month |
| `RADAR_ENRICH_DAILY_TOKENS` | `500000` | enrichment tokens per day, separate from `AI_DAILY_TOKEN_BUDGET` |
| `RADAR_RETENTION_DAYS` | `30` | retention (1–30) |
| `YOUTUBE_API_KEY`, `FACTCHECK_API_KEY`, `BRAVE_API_KEY` | empty | key-gated sources |
| `THREADS_ACCESS_TOKEN` + `THREADS_APPROVED` | empty | belum live until both |
| `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_USER_ID` + `INSTAGRAM_APPROVED` | empty | |
| `FACEBOOK_ACCESS_TOKEN` + `FACEBOOK_APPROVED` | empty | |
| `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` + `REDDIT_APPROVED` | empty | |
| `X_BEARER_TOKEN` + `X_ENABLED` | empty | off by default (paid) |
| `APIFY_TOKEN` + `APIFY_OWNER_APPROVED` | empty | off; needs the owner's written approval |

Mode resolution: `RADAR_MOCK=1` → `mock`; else Node entry with `RADAR_ENABLED=1` and a salt → `live`; else `off` (`radar:false`). Health `radar` is true for `live` and `mock`.

Wiring (lane A): `app.ts` gets `AppOptions.mountRadar?: (app, env) => void`. When it is absent (Vercel, Netlify, Workers), `app.ts` registers the `radar:false` health and answers every other `/api/radar/*` with 503 `radar_off`. Only `node.ts` imports `./collect/index.js`, so `node:sqlite` never reaches a serverless bundle. Netlify's function `config.path` adds `/api/radar/*`. Vercel's catch-all already covers it. docker-compose keeps `read_only: true` and `mem_limit: 256m`, and adds the `radar_data:/data` volume and `RADAR_ENABLED: "1"`.

### 4.7 Enrichment (lane C)
- `createEnricher` takes unenriched posts in batches of ≤ 20 (oldest first) after each store write and returns `EnrichmentResult[]`. Real path: `createClient(cfg)` from `src/claude.ts`, model `AI_MODEL_FAST`, structured output validated by `enrich/schema.ts`, prompt `prompts/radar-enrich.ts`. Tokens go to `cost_ledger` key `enrich`, never to `budget.ts`.
- Mock path: no `ANTHROPIC_API_KEY`, mock mode, or the token cap reached. Deterministic heuristics: stopword language scores, keyword sentiment, claim = title, hoax likelihood from hedge and alarm words plus fact-check similarity. `model: 'mock'`.
- `aiOptOut` posts send only the title to the model.
- `lang` ∈ id / jv / su / min / en. `kecamatanId` only from a kecamatan name in the text (`query/kecamatanOf`, whole-word match; the region's own name does not count as a kecamatan). Never guessed.
- Clustering (`cluster.ts`): `storyKey` = slug of the normalised claim, merged with an existing story in the same region when token Jaccard ≥ 0.5 within 24 h. Story id `ST-live-<base36 hash of storyKey>`.
- A story is published (`story` event) when it has ≥ 3 posts from ≥ 2 distinct publishers. Live news is mostly one platform, so this replaces Tahap 11's "≥ 2 platforms" for live data only. Keep the constants named in `enrich/story.ts`.
- `factmatch.ts`: candidates are fact checks of the last 30 days. Similarity = token Jaccard of claim vs title/claimText, optionally confirmed by the model. A match needs similarity ≥ 0.35 and goes into `story_factchecks`.
- `hoaxLabel` (computed in `story.ts`, re-checked by the client): latest review `ditinjau-humas` AND that review's `factcheck_id` is matched with verdict `salah` or `menyesatkan`. Nothing else sets it. The schema has no verdict field; `label`, `verdict`, `isHoax` keys in model output are rejected by the zod schema (strict object).

### 4.8 Query builder (lane C)
- `buildQuery({ region, keywords, since, platforms }): SearchQuery`. `placeTerms` = region short name + kecamatan names + river names + top landmark / OPD short names (≤ 12, chosen by relevance to the keyword: a flood keyword pulls rivers and flood kecamatan first). `terms[]` = per keyword `"<keyword>" (<region> OR <placeTerm> …)`, within each API's query length limit.
- `watchList(region)`: the default keywords of a scheduled poll (≈ 10–20: banjir, tanggul, jalan rusak, bansos, harga beras, hoaks, plus the region name and its main river).

## 5. Data invariants (each lane tests its own)
1. Every PostWire, StoryWire, FactCheckWire and SourceStatusWire has `origin: 'live'`. The client never mixes them into world tables.
2. `id` is stable: `LV-` + base36 FNV-1a(canonical_url); `FC-` likewise for fact checks; story ids match `/^ST-[a-z0-9-]+$/` (Tahap 11 `isStoryId`).
3. A `warga` post: `publisher` matches `/^warga-[0-9a-z]{6}$/` (Tahap 11 `isPseudonym`), the url contains no account segment, the snippet contains no unmasked `@handle`. The raw handle is in no table, log, fixture or wire payload.
4. `title.length ≤ 200`, `snippet.length ≤ 280`; no HTML; Antara snippet `''`.
5. `collectedAt ≥ publishedAt` (a future `publishedAt` is clamped to `collectedAt`); both ISO with offset.
6. StoryWire totals: `sum(timeline.total) = sum(platformBreakdown.count) = sources.length`; `sources` oldest first.
7. `hoaxLabel ⇒ reviewStatus === 'ditinjau-humas' ∧ ∃ factCheck.verdict ∈ {salah, menyesatkan}`.
8. A transient (Brave) post never has `public_ok = 1` and is gone 1 h after collection.
9. A SourceStatusWire with `availability ∉ {live-tanpa-key, live-dengan-key}` has `status: 'mati'` and a `reason`. A live source whose last call failed has `status: 'gangguan'` and an `error`. A live source that has not been called yet has `status: 'menunggu'` (fix round: a fifth `SourceHealth` value, never counted as a disruption, so it never triggers the all-sources fallback). `lambat` means `latencyMs > 1.5 × typicalMs`.
10. With no network (CI), every selftest passes: adapters run on fixtures and the clock is frozen.

## 6. §7.3 rules and where they are enforced

| Rule | Enforced in |
|---|---|
| Public content only; no login, paywall, captcha or bot-wall bypass; robots / ToS | B (adapters return `blocked` on 401/403 and never retry with another UA); the feed list holds only feeds verified on 21 Nov 2026 |
| Generic User-Agent, no personal data outbound | A (`ctx.fetch`, boot check of `RADAR_USER_AGENT`); B never sets its own UA |
| Issues, not individuals; citizen handles pseudonymised at collection | B (`ctx.pseudonym`, handle-free URL or drop, `@handle` masking); A (store has no handle column; selftest scans every table for the fixture handles) |
| No media rehosting; thumbnails as SVG or an official link | B (`officialThumbUrl` YouTube only); D (renders `PostThumb`; an official thumbnail appears only as a link) |
| Minimal storage, retention, erasure, legal basis | A (`retention.ts`, `erase`); D ("Keamanan & Data" section: legal basis UU 27/2022 Pasal 20 ayat (2), with the open MK review noted in tahap12-sumber.md §4; 30-day retention; erasure on request; handle pseudonymisation; what is kept: link + snippet + metadata) |
| The AI never rules "hoaks" | C (schema has no verdict; strict zod), A (`review` route is the only writer), D (shows "perlu verifikasi" + score + reasons unless `hoaxLabel`; client re-checks invariant 7) |
| Badge on every screen | D: "Data live · diperbarui N menit lalu" (N from the newest `collectedAt`), "Data uji" / "Test data" in mock mode (fix round: no "rekaman", part of the mock data is synthetic), "Data simulasi" otherwise; on Live, Analisis and Laporan. Every kit panel of the live view (SourceTable, PlatformBreakdown, IssueChoropleth, SourceHealthPanel, LivePreview) takes the same text through the `dataBadge` prop |
| Public visitors see only gated cache or Simulasi | A (`public_ok` gate: origin live, not transient, safe publisher, snippet rules passed); D (no search UI without a presenter token) |
| Keys only on the server | A/B (env only, redacted logs); D (no key or token in the bundle; the presenter token is typed by the presenter at runtime); the integrator greps `dist/` for key patterns |

## 7. Client rules (lane D)
- First load stays ≤ 175 KB gzip (now 169.3 ID / 170.8 EN). Only `live/probe.ts` (≤ 1 KB) may be on the first load. Everything else is `import()` on interaction ("Lihat data live" / presenter) or after a positive probe, and must not load inside the networkidle + 3 s window that `tools/budget.mjs` measures. Measure it.
- Probe gate: no request at all when `BASENAME !== ''` (GitHub Pages build, `src/lib/base.ts`) or when neither `import.meta.env.VITE_RADAR_URL` nor `import.meta.env.VITE_AI_PROXY_URL` is defined at build time. Base URL = `VITE_RADAR_URL ?? VITE_AI_PROXY_URL`. The probe runs once per page load after first paint, with a 3 s timeout. It accepts only JSON with `radar === true`, `version === 1` and a `content-type` of `application/json` (the preview server answers unknown paths with `index.html` 200). Anything else → Simulasi, silently, with no console error.
- Fallback: no `hello` within 10 s, a stream error, or every live source `gangguan`/`mati` (`menunggu` does not count) → back to Simulasi with a visible notice ("Sumber live tidak menjawab. Kembali ke data simulasi." / "Live sources did not answer. Back to simulated data."). One source failing → its row shows the honest error and the rest keeps running.
- Live rows go through the existing Tahap 11 panels (`SourceTable`, `PostPreviewCard`, `SourceHealthPanel`, …) via `src/demo-kit/sources` props. "Buka sumber" for a live row is a real `<a href={url} target="_blank" rel="noopener noreferrer nofollow">`. Sim rows keep `SimSourcePreview`.
- ID and EN for every string; no dead controls; motion only from `src/lib/motion.ts` (transform/opacity); no backdrop-filter; storage access in try/catch.
- e2e (`tests/e2e/tahap12/`) uses only `mock-collector.ts` stubs and never a real network. Cases: badge live/sim/mock, one source fails, all fail → Simulasi + notice, no collector (Pages-like) → no request, presenter token success / 401, a live story opens with sources, `hoaxLabel` false shows "perlu verifikasi", 375 px, the Keamanan & Data section in ID and EN. Run sequentially.

## 8. Tests and handover checks per lane
- All: `cd server/ai-proxy && npx tsc --noEmit`; `npx tsc -b`; `node tools/gate-t10.mjs` PASS; `grep -rlP '[\x00-\x08\x0B\x0C\x0E-\x1F]' src server/ai-proxy/src server/ai-proxy/prompts server/ai-proxy/test tests tools` prints nothing. Write regexes with the editor, never through a shell `echo`/`printf`.
- A: `npx tsx test/collect.selftest.ts`: canon cases, simhash and Hamming, dedupe (same url, near-dup same / other publisher, erased), retention (30 d, transient 1 h), cost caps ($2/day, Brave $10/month, 500k tokens; reserve refuses at the cap), pseudonym format and stability, no-handle scan of every table, public_ok gate, presenter auth (ok / wrong / rate limit), routes and SSE event order with fixture adapters, `RADAR_MOCK_FAIL` one and all, serverless `radar:false`, wire version parity of the two type files.
- B: `npx tsx test/adapters.selftest.ts`: per adapter on fixtures, the NormalizedPost invariants of §5; not-ready adapters make zero fetch calls; error mapping (429, 403, quota, parse); status / availability per env combination; verdict mapping table.
- C: `npx tsx test/enrich.selftest.ts`: schema rejects verdict keys; mock determinism; language samples (id, jv, su, min, en); kecamatanOf never invents; clustering; factmatch threshold; hoaxLabel only with review + fact check; aiOptOut sends only the title (spy client); token cap → mock fallback; `regions.gen.ts` is up to date (regenerate and compare).
- D: `npx tsx` unit checks of `live/map.ts` (Mention / Story mapping, invariant 7 re-check), then the tahap12 e2e and the tahap11 e2e, sequentially, via the orchestrator's build slot.
- Integrator: build, budget, `tests/e2e/tahap11/*`, tour chapter 6, Radar → Meja Pimpinan chain, `tahap7/inp.spec.ts` (compare with HEAD under the same conditions), full e2e, `ai:test`, a key-pattern grep over `dist/` and the repo.

## 9. Open items for the owner (copied into the stage report)
See `tahap12-sumber.md` §4: publisher terms and Antara's written permission, who creates the Google and Brave keys, filing the Meta and Reddit reviews (business verification), X and Apify stay off, and a lawyer's review of the PDP legal basis text.

## 10. Fix round (after the skeptic and the completeness critic)

- SSE buffers: `hub.forget(pred)` runs after every erasure and every retention purge (`retention.ts forgetDeleted`): buffered `post` events whose post is gone and `story` events that still list a deleted post are dropped from every `all:` / `pub:` / `job:` channel, so a new stream never replays erased data. Buffered events also expire after 24 h (`BUFFER_MAX_AGE_MS`).
- SQLite: `PRAGMA secure_delete = ON` at open; `PRAGMA wal_checkpoint(TRUNCATE)` after erasure and purge.
- Public streams: at most 20 in total and 3 per client (IP hash); a public stream ends after 30 min (the client reopens it); a reader that leaves 64 frames unread for a whole ping period is closed.
- `SourceHealth` gains `'menunggu'` (a live source not called yet). It is not a disruption: the summary does not count it and `allSourcesDown()` ignores it.
- Paid sources (`costUsd > 0`: Brave, X, Apify) are not polled by the background scheduler unless `RADAR_POLL_PAID=1`; their caps stay for presenter searches.
- Caddy forwards `/api/radar/*` (16 KB bodies, `flush_interval -1`). Docker image pinned to `node:22.23-alpine`.
- Query builder: the first two region landmarks join the place terms (after the flood kecamatan).

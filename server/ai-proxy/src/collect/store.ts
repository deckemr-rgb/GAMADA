/**
 * collect/store.ts — node:sqlite store of the collector (contract §4.3). Built into Node 22 (no npm dependency).
 *
 * WAL journal, schema version in `PRAGMA user_version` plus a `schema_migrations` audit table, every query a
 * prepared statement. Only link + snippet + metadata are stored (spec §7.3); there is no handle column at all.
 * Timestamps are epoch ms. The store knows nothing about adapters or HTTP; dedupe.ts decides what to write.
 */
import { DatabaseSync } from 'node:sqlite'
import type { StatementSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import type {
  AdapterId,
  EnrichmentResult,
  FactCheckWire,
  FactVerdict,
  LedgerKey,
  NormalizedFactCheck,
  NormalizedPost,
  Platform,
  PostWire,
  RegionId,
  ReviewStatus,
  StoryWire,
} from './types.js'
import { isoWib } from './canon.js'
import type { PreparedPost } from './canon.js'

export const SCHEMA_VERSION = 1

const SCHEMA_V1 = `
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  adapter_id TEXT NOT NULL, platform TEXT NOT NULL, kind TEXT NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  region TEXT NOT NULL, matched_keyword TEXT NOT NULL,
  publisher TEXT NOT NULL, publisher_kind TEXT NOT NULL,
  author_hash TEXT,
  title TEXT, snippet TEXT NOT NULL, lang TEXT NOT NULL,
  published_at INTEGER NOT NULL, collected_at INTEGER NOT NULL,
  engagement_json TEXT, reach INTEGER NOT NULL, reach_estimated INTEGER NOT NULL,
  thumb_json TEXT NOT NULL, official_thumb_url TEXT, duration_sec INTEGER,
  simhash TEXT NOT NULL,
  sh0 INTEGER NOT NULL, sh1 INTEGER NOT NULL, sh2 INTEGER NOT NULL, sh3 INTEGER NOT NULL,
  dup_of TEXT,
  story_id TEXT, enrichment_json TEXT, enriched_at INTEGER,
  ai_opt_out INTEGER NOT NULL, transient INTEGER NOT NULL, expires_at INTEGER,
  public_ok INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX posts_region_pub ON posts(region, published_at DESC);
CREATE INDEX posts_story ON posts(story_id);
CREATE INDEX posts_collected ON posts(collected_at);
CREATE INDEX posts_sh0 ON posts(sh0); CREATE INDEX posts_sh1 ON posts(sh1);
CREATE INDEX posts_sh2 ON posts(sh2); CREATE INDEX posts_sh3 ON posts(sh3);
CREATE INDEX posts_unenriched ON posts(enriched_at) WHERE enriched_at IS NULL;

CREATE TABLE stories (
  id TEXT PRIMARY KEY,
  region TEXT NOT NULL, story_json TEXT NOT NULL,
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
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY, story_id TEXT NOT NULL, status TEXT NOT NULL,
  factcheck_id TEXT, note TEXT, at INTEGER NOT NULL
);
CREATE INDEX reviews_story ON reviews(story_id, at DESC);

CREATE TABLE jobs (
  id TEXT PRIMARY KEY, region TEXT NOT NULL, keywords_json TEXT NOT NULL, platforms_json TEXT NOT NULL,
  since INTEGER NOT NULL, created_at INTEGER NOT NULL, status TEXT NOT NULL
);
CREATE TABLE source_runs (
  id INTEGER PRIMARY KEY, adapter_id TEXT NOT NULL, job_id TEXT, region TEXT,
  started_at INTEGER NOT NULL, latency_ms INTEGER, ok INTEGER NOT NULL, count INTEGER NOT NULL,
  http_status INTEGER, error_code TEXT, error_msg TEXT, cost_usd REAL NOT NULL DEFAULT 0
);
CREATE INDEX source_runs_adapter ON source_runs(adapter_id, started_at DESC);
CREATE TABLE cost_ledger (
  day TEXT NOT NULL, key TEXT NOT NULL,
  calls INTEGER NOT NULL, units INTEGER NOT NULL, usd REAL NOT NULL, tokens INTEGER NOT NULL,
  PRIMARY KEY (day, key)
);
CREATE TABLE erased (url_hash TEXT PRIMARY KEY, at INTEGER NOT NULL);
`

/** ordered migrations; index i brings the schema from version i to i + 1 */
const MIGRATIONS: readonly string[] = [SCHEMA_V1]

/* ------------------------------------------------------------------ row shapes */

export interface PostRow {
  id: string
  adapter_id: string
  platform: string
  kind: string
  canonical_url: string
  region: string
  matched_keyword: string
  publisher: string
  publisher_kind: string
  author_hash: string | null
  title: string | null
  snippet: string
  lang: string
  published_at: number
  collected_at: number
  engagement_json: string | null
  reach: number
  reach_estimated: number
  thumb_json: string
  official_thumb_url: string | null
  duration_sec: number | null
  simhash: string
  sh0: number
  sh1: number
  sh2: number
  sh3: number
  dup_of: string | null
  story_id: string | null
  enrichment_json: string | null
  enriched_at: number | null
  ai_opt_out: number
  transient: number
  expires_at: number | null
  public_ok: number
}
export interface StoryRow {
  id: string
  region: string
  story_json: string
  post_count: number
  hoax_likelihood: number
  first_seen: number
  last_seen: number
  updated_at: number
}
export interface FactCheckRow {
  id: string
  adapter_id: string
  publisher: string
  url: string
  title: string
  claim_text: string | null
  verdict: string
  rating_text: string
  lang: string
  published_at: number | null
  collected_at: number
}
export interface ReviewRow {
  id: number
  story_id: string
  status: ReviewStatus
  factcheck_id: string | null
  note: string | null
  at: number
}
export interface SourceRunRow {
  id: number
  adapter_id: string
  job_id: string | null
  region: string | null
  started_at: number
  latency_ms: number | null
  ok: number
  count: number
  http_status: number | null
  error_code: string | null
  error_msg: string | null
  cost_usd: number
}
export interface LedgerRow {
  day: string
  key: string
  calls: number
  units: number
  usd: number
  tokens: number
}
export interface NewPostRow {
  post: PreparedPost
  simhash: string
  bands: [number, number, number, number]
  dupOf: string | null
  authorHash: string | null
  expiresAt: number | null
}

type Params = Record<string, string | number | bigint | null | Uint8Array>
type Row = Record<string, unknown>

/** node:sqlite refuses `undefined`; every optional value becomes NULL */
function clean(p: Record<string, unknown>): Params {
  const out: Params = {}
  for (const [k, v] of Object.entries(p)) {
    if (v === undefined || v === null) out[k] = null
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0
    else out[k] = v as string | number
  }
  return out
}

export const TABLES = ['posts', 'stories', 'factchecks', 'story_factchecks', 'reviews', 'jobs', 'source_runs', 'cost_ledger', 'erased'] as const

export function openStore(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
  const db = new DatabaseSync(file)
  // secure_delete: erased and expired snippets are overwritten, not left readable in free pages (UU PDP erasure)
  db.exec('PRAGMA secure_delete = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;')
  migrate(db)

  const cache = new Map<string, StatementSync>()
  const st = (sql: string): StatementSync => {
    let s = cache.get(sql)
    if (!s) {
      s = db.prepare(sql)
      cache.set(sql, s)
    }
    return s
  }
  const all = <T>(sql: string, p: Record<string, unknown> = {}): T[] => st(sql).all(clean(p)) as unknown as T[]
  const get = <T>(sql: string, p: Record<string, unknown> = {}): T | undefined => (st(sql).get(clean(p)) as T | undefined) ?? undefined
  const run = (sql: string, p: Record<string, unknown> = {}) => st(sql).run(clean(p))
  const tx = <T>(fn: () => T): T => {
    db.exec('BEGIN')
    try {
      const r = fn()
      db.exec('COMMIT')
      return r
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }

  return {
    db,
    tx,

    /* ---------------------------------------------------------------- posts */

    postByCanonical: (canonical: string) => get<PostRow>('SELECT * FROM posts WHERE canonical_url = $c', { c: canonical }),
    getPost: (id: string) => get<PostRow>('SELECT * FROM posts WHERE id = $id', { id }),
    /** near-duplicate candidates: same region, a shared 16-bit band, collected within the window */
    nearCandidates: (region: RegionId, bands: readonly number[], sinceMs: number) =>
      all<Pick<PostRow, 'id' | 'simhash' | 'publisher' | 'dup_of'>>(
        `SELECT id, simhash, publisher, dup_of FROM posts WHERE region = $r AND collected_at >= $s
           AND (sh0 = $b0 OR sh1 = $b1 OR sh2 = $b2 OR sh3 = $b3) LIMIT 200`,
        { r: region, s: sinceMs, b0: bands[0], b1: bands[1], b2: bands[2], b3: bands[3] },
      ),
    insertPost: (n: NewPostRow) => {
      const p = n.post
      run(
        `INSERT INTO posts (id, adapter_id, platform, kind, canonical_url, region, matched_keyword, publisher, publisher_kind,
           author_hash, title, snippet, lang, published_at, collected_at, engagement_json, reach, reach_estimated, thumb_json,
           official_thumb_url, duration_sec, simhash, sh0, sh1, sh2, sh3, dup_of, ai_opt_out, transient, expires_at, public_ok)
         VALUES ($id, $adapter, $platform, $kind, $url, $region, $kw, $pub, $pubKind, $author, $title, $snippet, $lang, $pubAt,
           $colAt, $eng, $reach, $reachEst, $thumb, $othumb, $dur, $sim, $b0, $b1, $b2, $b3, $dup, $opt, $tr, $exp, $public)`,
        {
          id: p.id, adapter: p.adapterId, platform: p.platform, kind: p.kind, url: p.canonicalUrl, region: p.region,
          kw: p.matchedKeyword, pub: p.publisher, pubKind: p.publisherKind, author: n.authorHash, title: p.title,
          snippet: p.snippet, lang: p.lang, pubAt: p.publishedMs, colAt: p.collectedMs,
          eng: p.engagement ? JSON.stringify(p.engagement) : null, reach: p.reach, reachEst: p.reachEstimated,
          thumb: JSON.stringify(p.thumbnail), othumb: p.officialThumbUrl ?? null, dur: p.durationSec ?? null,
          sim: n.simhash, b0: n.bands[0], b1: n.bands[1], b2: n.bands[2], b3: n.bands[3], dup: n.dupOf,
          opt: p.aiOptOut, tr: p.transient, exp: n.expiresAt, public: p.publicOk,
        },
      )
    },
    /** a repeat of an already stored url: only engagement and reach move */
    updateEngagement: (id: string, engagement: NormalizedPost['engagement'], reach: number) =>
      run(
        'UPDATE posts SET engagement_json = COALESCE($eng, engagement_json), reach = MAX(reach, $reach) WHERE id = $id',
        { id, eng: engagement ? JSON.stringify(engagement) : null, reach },
      ),
    listPosts: (o: { region: RegionId; sinceCollected: number; publicOnly: boolean; limit: number }) =>
      all<PostRow>(
        `SELECT * FROM posts WHERE region = $r AND collected_at >= $s AND ($pub = 0 OR public_ok = 1)
         ORDER BY published_at DESC, id LIMIT $l`,
        { r: o.region, s: o.sinceCollected, pub: o.publicOnly ? 1 : 0, l: o.limit },
      ),
    postsOfStory: (storyId: string) =>
      all<PostRow>('SELECT * FROM posts WHERE story_id = $s ORDER BY published_at ASC, id', { s: storyId }),
    postsByIds: (ids: readonly string[]) =>
      ids.length ? (all<PostRow>(`SELECT * FROM posts WHERE id IN (${ids.map((_, i) => `$i${i}`).join(',')})`, Object.fromEntries(ids.map((id, i) => [`i${i}`, id])))) : [],
    unenriched: (limit: number) =>
      all<PostRow>('SELECT * FROM posts WHERE enriched_at IS NULL ORDER BY collected_at ASC, id LIMIT $l', { l: limit }),
    setEnrichment: (id: string, e: EnrichmentResult, storyId: string | null, at: number) =>
      run('UPDATE posts SET enrichment_json = $j, story_id = $s, enriched_at = $at WHERE id = $id', {
        id, j: JSON.stringify(e), s: storyId, at,
      }),
    newestCollectedAt: (region?: RegionId) =>
      get<{ t: number | null }>(
        region ? 'SELECT MAX(collected_at) AS t FROM posts WHERE region = $r' : 'SELECT MAX(collected_at) AS t FROM posts',
        region ? { r: region } : {},
      )?.t ?? null,
    countCollectedSince: (adapterId: AdapterId, sinceMs: number) =>
      get<{ n: number }>('SELECT COUNT(*) AS n FROM posts WHERE adapter_id = $a AND collected_at >= $s', { a: adapterId, s: sinceMs })?.n ?? 0,

    /* ---------------------------------------------------------------- stories */

    upsertStory: (s: StoryRow) =>
      run(
        `INSERT INTO stories (id, region, story_json, post_count, hoax_likelihood, first_seen, last_seen, updated_at)
         VALUES ($id, $region, $json, $n, $hl, $first, $last, $upd)
         ON CONFLICT(id) DO UPDATE SET region = excluded.region, story_json = excluded.story_json,
           post_count = excluded.post_count, hoax_likelihood = excluded.hoax_likelihood, first_seen = excluded.first_seen,
           last_seen = excluded.last_seen, updated_at = excluded.updated_at`,
        { id: s.id, region: s.region, json: s.story_json, n: s.post_count, hl: s.hoax_likelihood, first: s.first_seen, last: s.last_seen, upd: s.updated_at },
      ),
    getStory: (id: string) => get<StoryRow>('SELECT * FROM stories WHERE id = $id', { id }),
    listStories: (region: RegionId, sinceLast: number, limit: number) =>
      all<StoryRow>('SELECT * FROM stories WHERE region = $r AND last_seen >= $s ORDER BY last_seen DESC LIMIT $l', { r: region, s: sinceLast, l: limit }),
    deleteStory: (id: string) => {
      run('DELETE FROM story_factchecks WHERE story_id = $id', { id })
      run('DELETE FROM stories WHERE id = $id', { id })
    },

    /* ---------------------------------------------------------------- fact checks */

    /** true when the fact check is new */
    upsertFactCheck: (f: NormalizedFactCheck & { publishedMs: number | null; collectedMs: number }): boolean => {
      const before = get<{ id: string }>('SELECT id FROM factchecks WHERE url = $u', { u: f.url })
      run(
        `INSERT INTO factchecks (id, adapter_id, publisher, url, title, claim_text, verdict, rating_text, lang, published_at, collected_at)
         VALUES ($id, $a, $pub, $url, $title, $claim, $verdict, $rating, $lang, $pubAt, $colAt)
         ON CONFLICT(url) DO UPDATE SET title = excluded.title, verdict = excluded.verdict, rating_text = excluded.rating_text`,
        {
          id: f.id, a: f.adapterId, pub: f.publisher, url: f.url, title: f.title, claim: f.claimText, verdict: f.verdict,
          rating: f.ratingText, lang: f.lang, pubAt: f.publishedMs, colAt: f.collectedMs,
        },
      )
      return !before
    },
    countFactChecksSince: (adapterId: AdapterId, sinceMs: number) =>
      get<{ n: number }>('SELECT COUNT(*) AS n FROM factchecks WHERE adapter_id = $a AND collected_at >= $s', { a: adapterId, s: sinceMs })?.n ?? 0,
    getFactCheck: (id: string) => get<FactCheckRow>('SELECT * FROM factchecks WHERE id = $id', { id }),
    recentFactChecks: (sinceMs: number) =>
      all<FactCheckRow>('SELECT * FROM factchecks WHERE COALESCE(published_at, collected_at) >= $s ORDER BY collected_at DESC LIMIT 500', { s: sinceMs }),
    linkFactCheck: (storyId: string, factCheckId: string, similarity: number) =>
      run(
        `INSERT INTO story_factchecks (story_id, factcheck_id, similarity) VALUES ($s, $f, $sim)
         ON CONFLICT(story_id, factcheck_id) DO UPDATE SET similarity = MAX(similarity, excluded.similarity)`,
        { s: storyId, f: factCheckId, sim: similarity },
      ),
    factChecksOfStory: (storyId: string) =>
      all<FactCheckRow & { similarity: number }>(
        `SELECT f.*, sf.similarity AS similarity FROM story_factchecks sf JOIN factchecks f ON f.id = sf.factcheck_id
         WHERE sf.story_id = $s ORDER BY sf.similarity DESC`,
        { s: storyId },
      ),
    isMatched: (storyId: string, factCheckId: string) =>
      Boolean(get('SELECT 1 AS x FROM story_factchecks WHERE story_id = $s AND factcheck_id = $f', { s: storyId, f: factCheckId })),

    /* ---------------------------------------------------------------- reviews (the only path to hoaxLabel) */

    addReview: (r: Omit<ReviewRow, 'id'>) =>
      run('INSERT INTO reviews (story_id, status, factcheck_id, note, at) VALUES ($s, $st, $f, $n, $at)', {
        s: r.story_id, st: r.status, f: r.factcheck_id, n: r.note, at: r.at,
      }),
    latestReview: (storyId: string) =>
      get<ReviewRow>('SELECT * FROM reviews WHERE story_id = $s ORDER BY at DESC, id DESC LIMIT 1', { s: storyId }),

    /* ---------------------------------------------------------------- jobs + runs */

    createJob: (j: { id: string; region: RegionId; keywords: readonly string[]; platforms: readonly Platform[]; since: number; createdAt: number }) =>
      run(
        'INSERT INTO jobs (id, region, keywords_json, platforms_json, since, created_at, status) VALUES ($id, $r, $k, $p, $s, $c, $st)',
        { id: j.id, r: j.region, k: JSON.stringify(j.keywords), p: JSON.stringify(j.platforms), s: j.since, c: j.createdAt, st: 'running' },
      ),
    setJobStatus: (id: string, status: 'running' | 'done' | 'failed') => run('UPDATE jobs SET status = $s WHERE id = $id', { id, s: status }),
    getJob: (id: string) => get<{ id: string; status: string; created_at: number; region: string }>('SELECT * FROM jobs WHERE id = $id', { id }),
    addRun: (r: Omit<SourceRunRow, 'id'>) =>
      run(
        `INSERT INTO source_runs (adapter_id, job_id, region, started_at, latency_ms, ok, count, http_status, error_code, error_msg, cost_usd)
         VALUES ($a, $j, $r, $s, $l, $ok, $n, $h, $ec, $em, $c)`,
        {
          a: r.adapter_id, j: r.job_id, r: r.region, s: r.started_at, l: r.latency_ms, ok: r.ok, n: r.count,
          h: r.http_status, ec: r.error_code, em: r.error_msg, c: r.cost_usd,
        },
      ),
    /** the newest run of every adapter (health after a restart) */
    lastRuns: () =>
      all<SourceRunRow>(
        `SELECT r.* FROM source_runs r JOIN (SELECT adapter_id, MAX(id) AS id FROM source_runs GROUP BY adapter_id) m ON m.id = r.id`,
      ),
    lastOkRun: (adapterId: string) =>
      get<SourceRunRow>('SELECT * FROM source_runs WHERE adapter_id = $a AND ok = 1 ORDER BY id DESC LIMIT 1', { a: adapterId }),

    /* ---------------------------------------------------------------- cost ledger */

    ledgerAdd: (day: string, key: LedgerKey, d: { calls?: number; units?: number; usd?: number; tokens?: number }) =>
      run(
        `INSERT INTO cost_ledger (day, key, calls, units, usd, tokens) VALUES ($d, $k, $c, $u, $usd, $t)
         ON CONFLICT(day, key) DO UPDATE SET calls = calls + excluded.calls, units = units + excluded.units,
           usd = usd + excluded.usd, tokens = tokens + excluded.tokens`,
        { d: day, k: key, c: d.calls ?? 0, u: d.units ?? 0, usd: d.usd ?? 0, t: d.tokens ?? 0 },
      ),
    ledgerDay: (day: string) => all<LedgerRow>('SELECT * FROM cost_ledger WHERE day = $d', { d: day }),
    /** sum over the days that start with `prefix` ('2026-11' = a calendar month) */
    ledgerSum: (prefix: string, key: LedgerKey) =>
      get<{ usd: number | null; tokens: number | null; calls: number | null }>(
        'SELECT SUM(usd) AS usd, SUM(tokens) AS tokens, SUM(calls) AS calls FROM cost_ledger WHERE substr(day, 1, length($p)) = $p AND key = $k',
        { p: prefix, k: key },
      ),

    /* ---------------------------------------------------------------- erasure */

    isErased: (urlHash: string) => Boolean(get('SELECT 1 AS x FROM erased WHERE url_hash = $h', { h: urlHash })),
    /** delete the post(s) of a canonical url and never collect it again; returns the deleted count and touched stories */
    erase: (canonical: string, urlHash: string, at: number): { erased: number; storyIds: string[] } => {
      const rows = all<{ id: string; story_id: string | null }>('SELECT id, story_id FROM posts WHERE canonical_url = $c', { c: canonical })
      run('INSERT INTO erased (url_hash, at) VALUES ($h, $at) ON CONFLICT(url_hash) DO NOTHING', { h: urlHash, at })
      run('DELETE FROM posts WHERE canonical_url = $c', { c: canonical })
      for (const r of rows) run('UPDATE posts SET dup_of = NULL WHERE dup_of = $id', { id: r.id })
      return { erased: rows.length, storyIds: [...new Set(rows.map((r) => r.story_id).filter((s): s is string => !!s))] }
    },

    /* ---------------------------------------------------------------- retention */

    /** delete expired rows (contract §4.3 retention); returns per-table counts and the stories that lost posts */
    purge: (nowMs: number, retentionDays: number) => {
      const cutoff = nowMs - retentionDays * 86_400_000
      const ledgerCutoff = new Date(nowMs + 7 * 3600_000 - 90 * 86_400_000).toISOString().slice(0, 10)
      return tx(() => {
        const touched = all<{ story_id: string }>(
          `SELECT DISTINCT story_id FROM posts WHERE story_id IS NOT NULL
             AND (collected_at < $c OR (transient = 1 AND expires_at IS NOT NULL AND expires_at <= $now))`,
          { c: cutoff, now: nowMs },
        ).map((r) => r.story_id)
        const posts = Number(run('DELETE FROM posts WHERE collected_at < $c OR (transient = 1 AND expires_at IS NOT NULL AND expires_at <= $now)', { c: cutoff, now: nowMs }).changes)
        run('UPDATE posts SET dup_of = NULL WHERE dup_of IS NOT NULL AND dup_of NOT IN (SELECT id FROM posts)')
        const emptyStories = all<{ id: string }>('SELECT id FROM stories WHERE id NOT IN (SELECT DISTINCT story_id FROM posts WHERE story_id IS NOT NULL)').map((r) => r.id)
        for (const id of emptyStories) {
          run('DELETE FROM story_factchecks WHERE story_id = $id', { id })
          run('DELETE FROM reviews WHERE story_id = $id', { id })
          run('DELETE FROM stories WHERE id = $id', { id })
        }
        const oldStories = Number(run('DELETE FROM stories WHERE last_seen < $c', { c: cutoff }).changes)
        const factchecks = Number(run('DELETE FROM factchecks WHERE collected_at < $c', { c: cutoff }).changes)
        run('DELETE FROM story_factchecks WHERE factcheck_id NOT IN (SELECT id FROM factchecks) OR story_id NOT IN (SELECT id FROM stories)')
        run('DELETE FROM reviews WHERE story_id NOT IN (SELECT id FROM stories)')
        const runs = Number(run('DELETE FROM source_runs WHERE started_at < $c', { c: cutoff }).changes)
        const jobs = Number(run('DELETE FROM jobs WHERE created_at < $c', { c: cutoff }).changes)
        const ledger = Number(run('DELETE FROM cost_ledger WHERE day < $d', { d: ledgerCutoff }).changes)
        return { posts, stories: emptyStories.length + oldStories, factchecks, runs, jobs, ledger, touched: touched.filter((t) => !emptyStories.includes(t)) }
      })
    },

    /** after an erasure or purge: fold the WAL back into the database and truncate it, so deleted rows leave the WAL */
    checkpoint: () => {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
      } catch {
        /* a busy reader: the next checkpoint catches up */
      }
    },
    /** every row of every table as JSON text (selftest: no raw handle anywhere) */
    dumpAll: (): string => TABLES.map((t) => JSON.stringify(all<Row>(`SELECT * FROM ${t}`))).join('\n'),
    count: (table: (typeof TABLES)[number]) => get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)?.n ?? 0,
    close: () => db.close(),
  }
}
export type RadarStore = ReturnType<typeof openStore>

function migrate(db: DatabaseSync): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)')
  const current = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version)
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN')
    try {
      db.exec(MIGRATIONS[v]!)
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(v + 1, Date.now())
      db.exec(`PRAGMA user_version = ${v + 1}`)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
}

/* ------------------------------------------------------------------ row → wire */

const EMPTY_ENRICH = { sentiment: null, score: null, topic: null, kecamatanId: null, hoaxLikelihood: null, reasons: [], claim: null, stance: null } as const

export function enrichmentOf(row: Pick<PostRow, 'enrichment_json'>): EnrichmentResult | null {
  if (!row.enrichment_json) return null
  try {
    return JSON.parse(row.enrichment_json) as EnrichmentResult
  } catch {
    return null
  }
}

export function toPostWire(row: PostRow): PostWire {
  const e = enrichmentOf(row)
  const wire: PostWire = {
    id: row.id,
    platform: row.platform as Platform,
    kind: row.kind as PostWire['kind'],
    url: row.canonical_url,
    publisher: row.publisher,
    publisherKind: row.publisher_kind as PostWire['publisherKind'],
    title: row.title,
    snippet: row.snippet,
    lang: (e?.lang ?? row.lang) as PostWire['lang'],
    publishedAt: isoWib(row.published_at),
    collectedAt: isoWib(row.collected_at),
    reach: row.reach,
    reachEstimated: row.reach_estimated === 1,
    matchedKeyword: row.matched_keyword,
    region: row.region as RegionId,
    thumbnail: JSON.parse(row.thumb_json) as PostWire['thumbnail'],
    ...EMPTY_ENRICH,
    reasons: [],
    storyId: row.story_id,
    origin: 'live',
  }
  if (row.engagement_json) wire.engagement = JSON.parse(row.engagement_json) as NonNullable<PostWire['engagement']>
  if (row.official_thumb_url) wire.officialThumbUrl = row.official_thumb_url
  if (row.duration_sec !== null) wire.durationSec = row.duration_sec
  if (e) {
    wire.sentiment = e.sentiment
    wire.score = e.score
    wire.topic = e.topic
    wire.kecamatanId = e.kecamatanId
    wire.hoaxLikelihood = e.hoaxLikelihood
    wire.reasons = e.reasons
    wire.claim = e.claim
    wire.stance = e.stance
  }
  return wire
}

/** a stored row back as the NormalizedPost the enricher reads */
export function toNormalizedPost(row: PostRow): NormalizedPost {
  const w = toPostWire(row)
  const p: NormalizedPost = {
    id: w.id,
    adapterId: row.adapter_id as AdapterId,
    platform: w.platform,
    kind: w.kind,
    url: w.url,
    publisher: w.publisher,
    publisherKind: w.publisherKind,
    title: w.title,
    snippet: w.snippet,
    lang: row.lang as NormalizedPost['lang'],
    publishedAt: w.publishedAt,
    collectedAt: w.collectedAt,
    reach: w.reach,
    reachEstimated: w.reachEstimated,
    matchedKeyword: w.matchedKeyword,
    region: w.region,
    thumbnail: w.thumbnail,
    aiOptOut: row.ai_opt_out === 1,
  }
  if (w.engagement) p.engagement = w.engagement
  if (w.officialThumbUrl) p.officialThumbUrl = w.officialThumbUrl
  if (w.durationSec !== undefined) p.durationSec = w.durationSec
  return p
}

export function toFactCheckWire(row: FactCheckRow & { similarity?: number }): FactCheckWire {
  const w: FactCheckWire = {
    id: row.id,
    publisher: row.publisher,
    url: row.url,
    title: row.title,
    verdict: row.verdict as FactVerdict,
    ratingText: row.rating_text,
    publishedAt: row.published_at === null ? null : isoWib(row.published_at),
    origin: 'live',
  }
  if (typeof row.similarity === 'number') w.similarity = row.similarity
  return w
}

export function toNormalizedFactCheck(row: FactCheckRow): NormalizedFactCheck {
  return {
    id: row.id,
    adapterId: row.adapter_id as NormalizedFactCheck['adapterId'],
    publisher: row.publisher,
    url: row.url,
    title: row.title,
    claimText: row.claim_text,
    verdict: row.verdict as FactVerdict,
    ratingText: row.rating_text,
    lang: row.lang as NormalizedFactCheck['lang'],
    publishedAt: row.published_at === null ? null : isoWib(row.published_at),
    collectedAt: isoWib(row.collected_at),
  }
}

/** the stored part of a story (factChecks, reviewStatus and hoaxLabel are assembled on read) */
export type StoredStory = Omit<StoryWire, 'factChecks' | 'reviewStatus' | 'hoaxLabel'>

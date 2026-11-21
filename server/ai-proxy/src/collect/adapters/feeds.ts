/**
 * collect/adapters/feeds.ts — the publisher RSS feeds verified on Sat 21 Nov 2026 (docs/build/tahap12-sumber.md §2).
 *
 * Only feeds that answered HTTP 200 with a real feed are listed. Feeds behind bot protection (Kompas, Tribun, Pikiran
 * Rakyat, …) are NOT listed and never fetched (§7.3: 403 / bot walls are not bypassed). Adding a feed needs the same
 * check: a public feed URL, robots.txt allowing the path for '*', and the publisher's terms noted in tahap12-sumber.md.
 *
 * No runtime imports (type-only), so tools/radar-netcheck.mjs can load this file with Node's type stripping.
 */
import type { Bi, RegionId } from '../types.js'

/**
 * - 'national': national outlet; an item counts for a region only when it names the region or one of its places
 * - 'province': provincial desk; same place rule as national
 * - 'local':    the region's own outlet or tag feed; the keyword alone is enough
 */
export type FeedScope = 'national' | 'province' | 'local'
/** publisher tier for the reach estimate (contract §4.1): national 50 000, regional 8 000, local 2 000 */
export type FeedTier = 'national' | 'regional' | 'local'

export interface FeedDef {
  /** stable id (mock mode and the tests read a synthetic twin of each feed instead, adapters/mock.ts) */
  id: string
  /** outlet name as shown */
  publisher: string
  url: string
  /** null = national (used for every region) */
  region: RegionId | null
  scope: FeedScope
  tier: FeedTier
  /** robots.txt of the publisher disallows AI agents: enrichment sees only the title */
  aiOptOut: boolean
  /** false = store headline + link only (Antara: redistribution needs written permission) */
  snippet: boolean
  /** the outlet's web domains (GDELT `domain` mapping) */
  domains: readonly string[]
}

export const FEEDS: readonly FeedDef[] = [
  // national
  { id: 'antara-terkini', publisher: 'ANTARA', url: 'https://www.antaranews.com/rss/terkini.xml', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: false, domains: ['antaranews.com'] },
  { id: 'detiknews', publisher: 'detikNews', url: 'https://news.detik.com/rss', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['detik.com'] },
  { id: 'cnn-nasional', publisher: 'CNN Indonesia', url: 'https://www.cnnindonesia.com/nasional/rss', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['cnnindonesia.com'] },
  { id: 'tempo-nasional', publisher: 'Tempo', url: 'https://rss.tempo.co/nasional', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: true, domains: ['tempo.co'] },
  { id: 'republika', publisher: 'Republika', url: 'https://www.republika.co.id/rss', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: true, domains: ['republika.co.id'] },
  { id: 'okezone', publisher: 'Okezone', url: 'https://sindikasi.okezone.com/index.php/rss/0/RSS2.0', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['okezone.com'] },
  // Bojonegoro
  { id: 'antara-jatim-bojonegoro', publisher: 'ANTARA Jatim', url: 'https://jatim.antaranews.com/rss/bojonegoro.xml', region: 'bojonegoro', scope: 'local', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jatim.antaranews.com'] },
  { id: 'antara-jatim', publisher: 'ANTARA Jatim', url: 'https://jatim.antaranews.com/rss/terkini.xml', region: 'bojonegoro', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jatim.antaranews.com'] },
  { id: 'blokbojonegoro', publisher: 'blokBojonegoro', url: 'https://blokbojonegoro.com/rss', region: 'bojonegoro', scope: 'local', tier: 'local', aiOptOut: false, snippet: true, domains: ['blokbojonegoro.com'] },
  { id: 'suarabanyuurip', publisher: 'Suara Banyuurip', url: 'https://suarabanyuurip.com/feed/', region: 'bojonegoro', scope: 'local', tier: 'local', aiOptOut: false, snippet: true, domains: ['suarabanyuurip.com'] },
  { id: 'detikjatim', publisher: 'detikJatim', url: 'https://www.detik.com/jatim/rss', region: 'bojonegoro', scope: 'province', tier: 'regional', aiOptOut: false, snippet: true, domains: [] },
  // Bandung
  { id: 'antara-jabar', publisher: 'ANTARA Jabar', url: 'https://jabar.antaranews.com/rss/terkini.xml', region: 'bandung', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jabar.antaranews.com'] },
  { id: 'detikjabar', publisher: 'detikJabar', url: 'https://www.detik.com/jabar/rss', region: 'bandung', scope: 'province', tier: 'regional', aiOptOut: false, snippet: true, domains: [] },
  { id: 'jabarekspres', publisher: 'Jabar Ekspres', url: 'https://jabarekspres.com/feed/', region: 'bandung', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['jabarekspres.com'] },
  // Padang
  { id: 'antara-sumbar', publisher: 'ANTARA Sumbar', url: 'https://sumbar.antaranews.com/rss/terkini.xml', region: 'padang', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['sumbar.antaranews.com'] },
  { id: 'langgam', publisher: 'Langgam.id', url: 'https://langgam.id/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['langgam.id'] },
  { id: 'klikpositif', publisher: 'KlikPositif', url: 'https://klikpositif.com/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['klikpositif.com'] },
  { id: 'padangkita', publisher: 'Padangkita', url: 'https://padangkita.com/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['padangkita.com'] },
]

/** the two fact-check feeds (adapter factcheck-rss): headline + link + the organisation's label only, never the article */
export interface FactFeedDef {
  id: string
  publisher: string
  url: string
}
export const FACT_FEEDS: readonly FactFeedDef[] = [
  { id: 'turnbackhoax', publisher: 'TurnBackHoax (Mafindo)', url: 'https://turnbackhoax.id/feed' },
  { id: 'cekfakta', publisher: 'CekFakta.com', url: 'https://cekfakta.com/feed' },
]

/** domains whose robots.txt disallows AI agents (21 Nov 2026); GDELT / Brave posts from them get aiOptOut */
export const AI_OPT_OUT_DOMAINS: readonly string[] = ['antaranews.com', 'tempo.co', 'republika.co.id']
/** domains whose terms forbid redistribution without written permission: headline + link only */
export const NO_SNIPPET_DOMAINS: readonly string[] = ['antaranews.com']

/**
 * The outlet catalog the news adapters read (rss, factcheck-rss, gdelt, brave). Live mode uses LIVE_CATALOG (the
 * real endpoints above); mock mode and the tests pass MOCK_CATALOG (adapters/mock.ts): fictional twins on .example
 * domains with the same scopes, tiers and flags, so synthetic fixture items are never shown under a real outlet's name.
 */
export interface FeedCatalog {
  feeds: readonly FeedDef[]
  factFeeds: readonly FactFeedDef[]
  aiOptOutDomains: readonly string[]
  noSnippetDomains: readonly string[]
  /** label of the factcheck-rss source row (default: the adapter's own label naming the real feeds) */
  factLabel?: Bi
}
export const LIVE_CATALOG: FeedCatalog = { feeds: FEEDS, factFeeds: FACT_FEEDS, aiOptOutDomains: AI_OPT_OUT_DOMAINS, noSnippetDomains: NO_SNIPPET_DOMAINS }

/** the feeds a region reads: national ones plus the region's own */
export const feedsFor = (region: RegionId, feeds: readonly FeedDef[] = FEEDS): FeedDef[] => feeds.filter((f) => f.region === null || f.region === region)

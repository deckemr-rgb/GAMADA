/**
 * collect/adapters/tiktok.ts — TikTok: status only, "tidak tersedia". There is no official route for this
 * commercial use (tahap12-sumber.md §2): the Research API is for academic and non-profit research only, and the
 * Display API shows only the logged-in user's own videos with no keyword search. Nothing is scraped. The adapter
 * exists so the source table states this honestly; `search` always throws without touching the network.
 */
import type { PostAdapter } from '../types.js'
import { TYPICAL, Tracker, baseFields } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'

export const TIKTOK_SPEC: AdapterSpec = {
  id: 'tiktok',
  platform: 'tiktok',
  label: { id: 'TikTok', en: 'TikTok' },
  requires: { env: [] },
  availabilityWhenReady: 'tidak-tersedia',
  notReady: 'mati',
  pollEveryMs: 0,
  minIntervalMs: 0,
  typicalMs: TYPICAL.social,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 0,
  fixedReason: {
    id: 'Tidak ada jalur resmi untuk pemakaian komersial: TikTok Research API hanya untuk lembaga akademik/nirlaba, Display API tanpa pencarian kata kunci. Tidak di-scrape.',
    en: 'No official route for commercial use: the TikTok Research API is for academic / non-profit bodies only and the Display API has no keyword search. Not scraped.',
  },
  alternative: { id: 'Berita lokal (RSS) yang mengutip video TikTok publik; Apify (mati, butuh persetujuan tertulis)', en: 'Local news (RSS) quoting public TikTok videos; Apify (off, needs written approval)' },
}

export function createTiktokAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(TIKTOK_SPEC, env, opts.now ?? Date.now)
  return {
    ...baseFields(TIKTOK_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: async () => {
      tracker.assertReady()
      return []
    },
  }
}

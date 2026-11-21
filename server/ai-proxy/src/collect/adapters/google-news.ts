/**
 * collect/adapters/google-news.ts — Google News RSS: status only, "mati" by decision #19. Google News terms allow
 * displaying the content for personal, non-commercial use only and forbid reformatting the results. GDELT and the
 * publishers' own RSS feeds replace it. `search` always throws without touching the network.
 */
import type { PostAdapter } from '../types.js'
import { TYPICAL, Tracker, baseFields } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'

export const GOOGLE_NEWS_SPEC: AdapterSpec = {
  id: 'google-news',
  platform: 'news',
  label: { id: 'Google News RSS', en: 'Google News RSS' },
  requires: { env: [] },
  availabilityWhenReady: 'mati',
  notReady: 'mati',
  pollEveryMs: 0,
  minIntervalMs: 0,
  typicalMs: TYPICAL.rss,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 0,
  fixedReason: {
    id: 'Dimatikan: ketentuan Google News hanya mengizinkan pemakaian pribadi non-komersial.',
    en: 'Off: the Google News terms allow personal, non-commercial use only.',
  },
  alternative: { id: 'GDELT dan RSS penerbit (link-out)', en: 'GDELT and publisher RSS (link-out)' },
}

export function createGoogleNewsAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(GOOGLE_NEWS_SPEC, env, opts.now ?? Date.now)
  return {
    ...baseFields(GOOGLE_NEWS_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: async () => {
      tracker.assertReady()
      return []
    },
  }
}

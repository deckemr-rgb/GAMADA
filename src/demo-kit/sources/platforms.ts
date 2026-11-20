/**
 * demo-kit/sources/platforms.ts — pure, tiny helpers about channel types, shared by Radar Isu and Pantau Merek and by
 * the radar data modules (no React, no DOM; runs under `npx tsx`). FROZEN API for the Tahap 11 lanes: add, never
 * rename or remove (see docs/build/tahap11-contract.md).
 *
 * Honesty rules baked in here:
 *  - real platform names are CHANNEL TYPES only; every outlet, account and fact-check organisation in the simulation
 *    is fictional;
 *  - every simulated link lives under the reserved `.example` TLD (RFC 2606) and is opened in-demo
 *    (SimSourcePreview), never as a real navigation;
 *  - an ordinary citizen's handle is masked on screen (spec §7.3).
 */
import { hashString } from '../world/prng'
import type { Bi, Mention, Platform, PublisherKind } from '../world/types'

/** display order (filters, legends, breakdowns) */
export const PLATFORMS: readonly Platform[] = ['news', 'web', 'youtube', 'tiktok', 'instagram', 'threads', 'x', 'facebook', 'forum']

export const isPlatform = (v: unknown): v is Platform => typeof v === 'string' && (PLATFORMS as readonly string[]).includes(v)

/** Mention.kind of a platform: news | web → berita, forum → forum, every social / video platform → sosmed */
export function kindOfPlatform(p: Platform): Mention['kind'] {
  return p === 'news' || p === 'web' ? 'berita' : p === 'forum' ? 'forum' : 'sosmed'
}

/** platforms whose posts are videos (the preview card shows a duration) */
export const VIDEO_PLATFORMS: readonly Platform[] = ['youtube', 'tiktok']
export const isVideoPlatform = (p: Platform): boolean => VIDEO_PLATFORMS.includes(p)

/**
 * Channel-type names. Brand names are proper nouns (the same in both languages); they name the KIND of channel,
 * never an account. Logos are not used: PlatformGlyph draws an own simple glyph next to this text.
 */
export const PLATFORM_LABEL: Record<Platform, Bi> = {
  news: { id: 'Berita', en: 'News' },
  web: { id: 'Web', en: 'Web' },
  youtube: { id: 'YouTube', en: 'YouTube' },
  tiktok: { id: 'TikTok', en: 'TikTok' },
  instagram: { id: 'Instagram', en: 'Instagram' },
  threads: { id: 'Threads', en: 'Threads' },
  x: { id: 'X', en: 'X' },
  facebook: { id: 'Facebook', en: 'Facebook' },
  forum: { id: 'Forum', en: 'Forum' },
}
export const platformName = (p: Platform, lang: 'id' | 'en'): string => PLATFORM_LABEL[p][lang]

/* ------------------------------------------------------------------ fictional hosts (.example only) */

/** the reserved TLD of every simulated link */
export const SIM_TLD = '.example'

/** 'Sorot Kalangan' → 'sorotkalangan'; '@infowarga.kini' → 'infowarga-kini' */
export function slugOf(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/^@/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** slug cut to at most `max` characters on a word boundary ('bendungan-pacal-jebol-air' → 'bendungan-pacal-jebol') */
export function slugCut(name: string, max = 60): string {
  const s = slugOf(name)
  if (s.length <= max) return s
  const cut = s.slice(0, max + 1)
  const i = cut.lastIndexOf('-')
  return (i > 8 ? cut.slice(0, i) : s.slice(0, max)).replace(/-+$/, '')
}

/** host of a fictional outlet: 'Sorot Kalangan' → 'sorotkalangan.example' */
export const outletHost = (outlet: string): string => `${slugOf(outlet).replace(/-/g, '')}${SIM_TLD}`

/** host of a channel type in the simulation: 'tiktok' → 'tiktok.sim.example' (a placeholder host, never the real site) */
export const platformHost = (p: Platform): string => `${p}.sim${SIM_TLD}`

/** host of a fictional fact-check organisation */
export const factCheckHost = (publisher: string): string => outletHost(publisher)

/** true when a URL is a simulated link (host under `.example`): the UI opens it in-demo only */
export function isSimUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname
    return h === 'example' || h.endsWith(SIM_TLD)
  } catch {
    return false
  }
}

/**
 * Fictional URL of a simulated post. News / web: `https://<outlet>.example/<yyyy>/<mm>/<dd>/<slug>-<id>`;
 * social / video / forum: `https://<platform>.sim.example/<account>/<id>`.
 */
export function simPostUrl(o: { platform: Platform; publisher: string; id: string; day: string; slug?: string }): string {
  const id = o.id.toLowerCase()
  if (o.platform === 'news' || o.platform === 'web') {
    const [y = '2026', m = '01', d = '01'] = o.day.split('-')
    const slug = o.slug ? `${slugCut(o.slug, 60)}-` : ''
    return `https://${outletHost(o.publisher)}/${y}/${m}/${d}/${slug}${id}`
  }
  const acct = slugOf(o.publisher) || 'akun'
  return `https://${platformHost(o.platform)}/${o.platform === 'forum' ? 't' : `@${acct}`}/${id}`
}

/* ------------------------------------------------------------------ fact-check organisations (fictional) */

/**
 * Fictional fact-check organisations of the simulation (always labelled simulasi on screen). They must never be
 * confused with a real organisation: no real name, acronym or domain.
 */
export const SIM_FACT_CHECKERS: readonly string[] = ['Periksa Dulu', 'Lumbung Cek Fakta', 'Warta Jernih']

/* ------------------------------------------------------------------ handles (spec §7.3) */

/** '@warga.kali88' → '@wa***88'. Non-handles ('Redaksi') and short handles keep at most 2 visible characters. */
export function maskHandle(h: string): string {
  const at = h.startsWith('@')
  const body = at ? h.slice(1) : h
  if (body.length <= 3) return `${at ? '@' : ''}${body.slice(0, 1)}***`
  const tail = body.match(/\d{1,2}$/)?.[0] ?? ''
  return `${at ? '@' : ''}${body.slice(0, 2)}***${tail}`
}

/** a publisher as it may be shown: media / official / verified / community in full, an ordinary citizen masked */
export function displayPublisher(name: string, kind: PublisherKind | undefined): string {
  return kind === 'warga' ? maskHandle(name) : name
}

/**
 * A link as it may be SHOWN: in a citizen's post URL the account segment is masked like the handle
 * ('https://x.sim.example/@warga.kali88/mn-1' → '…/@wa***88/mn-1'), so the address bar never reveals what the
 * publisher column hides. Other links are shown as they are.
 */
export function displayUrl(url: string, kind: PublisherKind | undefined): string {
  if (kind !== 'warga') return url
  // a pseudonym made at collection is already anonymous: shown as is, so preview, report and exports agree
  return url.replace(/\/@([^/?#]+)/, (m, h: string) => (isPseudonym(h) ? m : `/${maskHandle(`@${h}`)}`))
}

/**
 * A citizen's account segment in a post link, pseudonymised AT COLLECTION (spec §7.3): a stable, seed-salted token
 * ('warga-k3f9qa'), never the handle. The same account keeps the same token, so its posts still group. Radar Isu and
 * Pantau Merek both build citizen links with it.
 */
export function pseudonymOf(handle: string, seed: number): string {
  return `warga-${hashString(`${seed}|acct|${handle}`).toString(36).padStart(6, '0').slice(0, 6)}`
}

/** 'warga-k3f9qa' (with or without '@') is a collection pseudonym, not a handle */
export const isPseudonym = (seg: string): boolean => /^@?warga-[0-9a-z]{6}$/.test(seg)

/** true when a post link's account segment is a collection pseudonym (the preview says so) */
export const urlHasPseudonym = (url: string): boolean => isPseudonym(url.match(/\/@([^/?#]+)/)?.[1] ?? '')

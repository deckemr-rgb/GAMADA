/**
 * demos/radar-isu/publisher.ts — who published a simulated post (spec §7.3). Kept apart from source-ids.ts so the
 * first-load Stream carries only this rule, not the platform tables. Re-exported by source-ids.ts and sources.ts.
 */
import type { Mention, PublisherKind } from '../../demo-kit/world/types'

/** community accounts and forums of the simulation: shown in full; every other social account is a citizen's */
export const COMMUNITY_ACCOUNTS: ReadonlySet<string> = new Set(['@infowarga.kini', '@kabar.sekitar.id', '@pantau.desa', '@relawan.kali', '@warung.diskusi', '@suara.pinggiran', 'Forum Warga'])

/**
 * Who published a simulated post (spec §7.3): outlets are media; the accounts that spread a rumour and every social
 * account outside COMMUNITY_ACCOUNTS are ordinary citizens (masked on screen). The Stream and the source layer use
 * this one rule, so an account is never masked in one view and shown in full in another.
 */
export function publisherKindOf(m: Pick<Mention, 'publisherKind' | 'kind' | 'rumor' | 'outlet'>): PublisherKind {
  if (m.publisherKind) return m.publisherKind
  if (m.kind === 'berita') return 'media'
  if (m.rumor) return 'warga'
  return COMMUNITY_ACCOUNTS.has(m.outlet) ? 'komunitas' : 'warga'
}

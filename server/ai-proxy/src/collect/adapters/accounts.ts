/**
 * collect/adapters/accounts.ts — social accounts that may be shown in full (contract §4.1, spec §7.3).
 *
 * Every social account is an ordinary citizen ('warga', pseudonymised at collection) unless it is listed here as an
 * official, media or verified-institution account. The list is EMPTY by default: adding an entry needs evidence
 * that the account is official (a link from the institution's own website, or the platform's institutional
 * verification), recorded in `evidence`.
 */
import type { AdapterContext, Platform, PublisherKind, RegionId } from '../types.js'

export interface KnownAccount {
  platform: Platform
  /** handle / channel id / page id as the API returns it, lower case, without '@' */
  handle: string
  /** name as shown */
  name: string
  kind: Exclude<PublisherKind, 'warga'>
  /** null = every region */
  region: RegionId | null
  /** where the official status was confirmed */
  evidence: string
}

export const KNOWN_ACCOUNTS: readonly KnownAccount[] = []

export function knownAccount(platform: Platform, handle: string, region: RegionId, list: readonly KnownAccount[] = KNOWN_ACCOUNTS): KnownAccount | undefined {
  const h = handle.replace(/^@/, '').toLowerCase()
  return list.find((a) => a.platform === platform && a.handle === h && (a.region === null || a.region === region))
}

/** '@handle' in a text may stay unmasked only for listed accounts of that platform */
export const keepHandle =
  (platform: Platform, region: RegionId, list: readonly KnownAccount[] = KNOWN_ACCOUNTS) =>
  (handle: string): boolean =>
    knownAccount(platform, handle, region, list) !== undefined

/**
 * The publisher of a social post as it may be stored: a listed account in full, an institution the platform
 * itself verifies (X `verified_type` government / business) as 'terverifikasi', everyone else 'warga-xxxxxx'.
 * The raw handle is never returned.
 */
export function socialPublisher(
  ctx: AdapterContext,
  platform: Platform,
  handle: string,
  region: RegionId,
  opts: { institutionVerified?: boolean; displayName?: string } = {},
): { publisher: string; publisherKind: PublisherKind; citizen: boolean } {
  const known = knownAccount(platform, handle, region)
  if (known) return { publisher: known.name, publisherKind: known.kind, citizen: false }
  if (opts.institutionVerified && opts.displayName) return { publisher: opts.displayName, publisherKind: 'terverifikasi', citizen: false }
  return { publisher: ctx.pseudonym(platform, handle || 'tanpa-nama'), publisherKind: 'warga', citizen: true }
}

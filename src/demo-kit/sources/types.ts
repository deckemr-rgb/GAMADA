/**
 * demo-kit/sources/types.ts — prop contracts of the shared source panels (Tahap 11). Radar Isu and Pantau Merek both
 * render these; neither demo imports the other. Panels receive DATA (already derived, already filtered to `at ≤ now`
 * where it matters) and callbacks; they never read the world store themselves, so a live data source can feed the
 * same components later.
 */
import type { RefObject } from 'react'
import type { EvidenceStep, FactCheck, Minutes, Platform, PlatformSlice, ReviewStatus, SourceStatus, SpreadBucket, StoryPoint } from '../world/types'
import type { SourceRow, SourceSort } from './rows'

export interface PlatformGlyphProps {
  platform: Platform | 'cek-fakta'
  /** px, default 16 */
  size?: number
  /** also print the channel-type name next to the glyph (default true; when false the glyph carries an aria-label) */
  withLabel?: boolean
  className?: string
}

export interface SourceTableProps {
  rows: readonly SourceRow[]
  /** what the sources are about (claim / story title); used in the caption */
  caption: string
  /** 'story' (default): the caption reads "Sources of the story "<caption>""; 'plain': `caption` names the set itself
   *  (e.g. "Semua unggahan 24 jam terakhir") */
  captionKind?: 'story' | 'plain'
  /** world minute; rows with `at > now` are not shown */
  now: Minutes
  /** "Buka sumber": opens the in-demo preview (SimSourcePreview), never a real site */
  onOpen: (row: SourceRow) => void
  initialPlatform?: Platform | 'all'
  initialSort?: SourceSort
  /** rows shown before "Tampilkan N lagi" (default 8) */
  limit?: number
  /** data-testid / id prefix, so two tables on one page stay distinct */
  idPrefix?: string
  /** the data badge text when the panel shows non-simulated data (e.g. "Data live · diperbarui 10.42", "Data uji");
   *  default: "Data simulasi", or the live badge when a row is live */
  dataBadge?: string
  className?: string
}

export interface PostPreviewCardProps {
  row: SourceRow
  onOpen?: (row: SourceRow) => void
  /** smaller card for lists */
  compact?: boolean
  className?: string
}

export interface PlatformBreakdownProps {
  slices: readonly PlatformSlice[]
  /** heading override (default "Rincian per platform") */
  title?: string
  /** a platform chip was clicked (e.g. filter the source table) */
  onPick?: (p: Platform) => void
  /** the data badge text when the panel shows non-simulated data (e.g. "Data live · diperbarui 10.42", "Data uji");
   *  default: "Data simulasi", or the live badge when a row is live */
  dataBadge?: string
  className?: string
}

export interface SpreadTimelineProps {
  buckets: readonly SpreadBucket[]
  /** claim → spread → evidence → fact check → clarification → recovery (only `at ≤ now` are drawn) */
  steps?: readonly EvidenceStep[]
  /** sentiment line under the bars (−100…100) */
  sentiment?: readonly StoryPoint[]
  now: Minutes
  className?: string
}

export interface FactCheckPanelProps {
  checks: readonly FactCheck[]
  reviewStatus: ReviewStatus
  now: Minutes
  /** opens the fact check in the in-demo preview */
  onOpen: (c: FactCheck) => void
  /** the story carries no checkable claim (an ordinary topic): the empty state says so instead of "pending" */
  noClaim?: boolean
  className?: string
}

export interface IssueChoroplethProps {
  /** region pack id; the panel loads the kecamatan geometry (loadRegionGeo) when it mounts */
  regionId: string
  /** posts per kecamatan id */
  counts: Readonly<Record<string, number>>
  /** kecamatan names (WorldState.region.kecamatan) for the list fallback and labels */
  kecamatan: readonly { id: string; name: string }[]
  onSelect?: (kecamatanId: string) => void
  /** posts of the same set that name no kecamatan (said under the map, so the map never looks complete when it is not) */
  unplaced?: number
  /** the data badge text when the panel shows non-simulated data (e.g. "Data live · diperbarui 10.42", "Data uji");
   *  default: "Data simulasi", or the live badge when a row is live */
  dataBadge?: string
  className?: string
}

export interface SourceHealthPanelProps {
  statuses: readonly SourceStatus[]
  now: Minutes
  /** the data badge text when the panel shows non-simulated data (e.g. "Data live · diperbarui 10.42", "Data uji");
   *  default: "Data simulasi", or the live badge when a row is live */
  dataBadge?: string
  className?: string
}

export interface SimSourcePreviewProps {
  open: boolean
  onClose: () => void
  /** the row to show; null while closed */
  row: SourceRow | null
  /** focus target on close (default: the opener) */
  returnFocus?: RefObject<HTMLElement | null>
}

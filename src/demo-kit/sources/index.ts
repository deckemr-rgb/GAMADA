/**
 * demo-kit/sources — the shared source UI of Radar Isu and Pantau Merek (Tahap 11; contract
 * docs/build/tahap11-contract.md). Neither demo imports the other; both import this folder.
 *
 * Size rule: this barrel is safe in a first-load chunk. It carries only types, the tiny pure helpers
 * (platforms.ts, rows.ts) and dynamic-import entry points. Every component is loaded ON INTERACTION through
 * `load*()` (prefetch on hover / focus) or the `Lazy*` wrappers (render inside <Suspense>). Never import a component
 * file statically from a first-load module. Strings: import './strings' from inside lazy code only.
 */
import { lazy } from 'react'

export type * from './types'
export type { SourceRow, SourceSort } from './rows'
export { rowOfMention, rowOfHoaxPost, rowOfFactCheck, sortRows, platformsOf, platformOfKind, kindAgrees, durationText } from './rows'
export {
  PLATFORMS,
  PLATFORM_LABEL,
  VIDEO_PLATFORMS,
  SIM_TLD,
  SIM_FACT_CHECKERS,
  isPlatform,
  isVideoPlatform,
  kindOfPlatform,
  platformName,
  slugOf,
  slugCut,
  outletHost,
  platformHost,
  factCheckHost,
  isSimUrl,
  simPostUrl,
  maskHandle,
  displayPublisher,
  displayUrl,
  pseudonymOf,
  isPseudonym,
  urlHasPseudonym,
} from './platforms'

/* ------------------------------------------------------------------ dynamic-import entry points */
export const loadSourceTable = () => import('./SourceTable')
export const loadPostPreviewCard = () => import('./PostPreviewCard')
export const loadPlatformBreakdown = () => import('./PlatformBreakdown')
export const loadSpreadTimeline = () => import('./SpreadTimeline')
export const loadFactCheckPanel = () => import('./FactCheckPanel')
export const loadIssueChoropleth = () => import('./IssueChoropleth')
export const loadSourceHealthPanel = () => import('./SourceHealthPanel')
export const loadSimSourcePreview = () => import('./SimSourcePreview')
export const loadPlatformGlyph = () => import('./PlatformGlyph')
export const loadPostThumb = () => import('./PostThumb')

/** warm every panel chunk (call on hover / focus of the control that opens them) */
export function prefetchSourcePanels(): void {
  for (const l of [loadSourceTable, loadPostPreviewCard, loadPlatformBreakdown, loadSpreadTimeline, loadFactCheckPanel, loadSourceHealthPanel, loadSimSourcePreview])
    void l().catch(() => undefined)
}

/* ------------------------------------------------------------------ React.lazy wrappers (render inside <Suspense>) */
export const LazySourceTable = lazy(loadSourceTable)
export const LazyPostPreviewCard = lazy(loadPostPreviewCard)
export const LazyPlatformBreakdown = lazy(loadPlatformBreakdown)
export const LazySpreadTimeline = lazy(loadSpreadTimeline)
export const LazyFactCheckPanel = lazy(loadFactCheckPanel)
export const LazyIssueChoropleth = lazy(loadIssueChoropleth)
export const LazySourceHealthPanel = lazy(loadSourceHealthPanel)
export const LazySimSourcePreview = lazy(loadSimSourcePreview)
export const LazyPlatformGlyph = lazy(loadPlatformGlyph)
export const LazyPostThumb = lazy(loadPostThumb)

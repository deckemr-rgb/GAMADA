/**
 * demos/registry.ts — slug → lazy sandbox module (src/demos/<slug>/index.tsx).
 *
 * Product-module contract (tahap 2):
 *   export default function Canvas(props: DemoCanvasProps)   // the sandbox, rendered inside <DemoShell>
 *   export const missions: readonly Mission[]                 // optional: "Coba ini" guide (3–6)
 *   export const hotspot: DemoShellProps['hotspot']           // optional: the one element to ring first
 *   export const splitTabs: SplitStageProps                   // optional: split products (canvas is then ignored)
 * routes/Demo.tsx loads the module once and hands the named exports to DemoShell (useDemoModule below).
 *
 * DEMO_READY marks the products whose sandbox is live (every product since tahap 4); cross-product links check it
 * before they offer a jump.
 */
import { lazy, useEffect, useState, type ComponentType, type LazyExoticComponent } from 'react'
import type { ProductSlug } from '../content/products'
import type { Mission } from '../demo-kit/shell/missions'
import type { DemoShellProps } from '../demo-kit/shell/DemoShell'
import type { SplitStageProps } from '../demo-kit/shell/SplitStage'

/** Props every demo canvas receives from /demo/:slug (the shell supplies world, session, clock …). */
export interface DemoCanvasProps {
  product: ProductSlug
}

export interface DemoModule {
  default: ComponentType<DemoCanvasProps>
  missions?: readonly Mission[]
  hotspot?: DemoShellProps['hotspot']
  splitTabs?: SplitStageProps
}
type DemoLoader = () => Promise<DemoModule>

/** tahap 4: Pasar Daerah + Inti through one import() (demos/pd-loaders.ts) */
const pd = (slug: 'inti' | 'katalog-lokal' | 'rapor-usaha' | 'indeks-ekonomi' | 'sinyal-pasar'): DemoLoader => () => import('./pd-loaders').then((m) => m.PD_LOADERS[slug]())

export const DEMOS: Record<ProductSlug, DemoLoader> = {
  inti: pd('inti'),
  'sapa-warga': () => import('./sapa-warga'),
  'meja-pimpinan': () => import('./meja-pimpinan'),
  'naskah-pintar': () => import('./naskah-pintar'),
  'radar-isu': () => import('./radar-isu'),
  'siaga-wilayah': () => import('./siaga-wilayah'),
  'awas-belanja': () => import('./awas-belanja'),
  'cek-berkas': () => import('./cek-berkas'),
  'toko-autopilot': () => import('./toko-autopilot'),
  'pajak-beres': () => import('./pajak-beres'),
  'juara-jualan': () => import('./juara-jualan'),
  'kenal-mitra': () => import('./kenal-mitra'),
  'pantau-merek': () => import('./pantau-merek'),
  tenderpilot: () => import('./tenderpilot'),
  'katalog-lokal': pd('katalog-lokal'),
  'rapor-usaha': pd('rapor-usaha'),
  'indeks-ekonomi': pd('indeks-ekonomi'),
  'sinyal-pasar': pd('sinyal-pasar'),
}

/** true once a product's real sandbox is registered (flip per product when its line above changes). */
export const DEMO_READY: Partial<Record<ProductSlug, true>> = {
  // tahap 2 · Satu Daerah (integrated 2026-11-17)
  'sapa-warga': true,
  'meja-pimpinan': true,
  'naskah-pintar': true,
  'radar-isu': true,
  'siaga-wilayah': true,
  'awas-belanja': true,
  'cek-berkas': true,
  // tahap 3 · Usaha Pintar (integrated 2026-11-18)
  'toko-autopilot': true,
  'pajak-beres': true,
  'juara-jualan': true,
  'kenal-mitra': true,
  'pantau-merek': true,
  tenderpilot: true,
  // tahap 4 · Pasar Daerah + GAMADA Inti (integrated 2026-11-19)
  'katalog-lokal': true,
  'rapor-usaha': true,
  'indeks-ekonomi': true,
  'sinyal-pasar': true,
  inti: true,
}

const cache = new Map<ProductSlug, LazyExoticComponent<ComponentType<DemoCanvasProps>>>()

/** Stable React.lazy component per slug (render inside <Suspense>). */
export function demoComponent(slug: ProductSlug): LazyExoticComponent<ComponentType<DemoCanvasProps>> {
  let c = cache.get(slug)
  if (!c) {
    c = lazy(DEMOS[slug])
    cache.set(slug, c)
  }
  return c
}

/** Start downloading a sandbox chunk (hover / focus on a "Coba demo" link); never rejects. */
export function preloadDemo(slug: ProductSlug): void {
  DEMOS[slug]().catch(() => undefined)
}

const loaded = new Map<ProductSlug, DemoModule>()
/**
 * The product module's named exports (missions, hotspot, splitTabs) for DemoShell. null while loading or when
 * `slug` is null (unknown product). Shares the chunk with demoComponent (same import()).
 */
export function useDemoModule(slug: ProductSlug | null): DemoModule | null {
  const [state, setState] = useState<{ slug: ProductSlug; mod: DemoModule } | null>(() => {
    const m = slug ? loaded.get(slug) : undefined
    return slug && m ? { slug, mod: m } : null
  })
  useEffect(() => {
    if (!slug || loaded.has(slug)) {
      if (slug && loaded.has(slug)) setState((s) => (s?.slug === slug ? s : { slug, mod: loaded.get(slug)! }))
      return
    }
    let alive = true
    DEMOS[slug]().then(
      (m) => {
        loaded.set(slug, m)
        if (alive) setState({ slug, mod: m })
      },
      () => undefined, // the lazy canvas surfaces the error
    )
    return () => {
      alive = false
    }
  }, [slug])
  return slug && state?.slug === slug ? state.mod : null
}

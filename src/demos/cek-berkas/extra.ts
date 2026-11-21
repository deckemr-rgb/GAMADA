/**
 * cek-berkas/extra.ts — Tahap 13 realism (spec §8.3 "contoh dokumen lebih bervariasi"): the permit desk also sees a
 * small business's permit file, not only the citizen's identity papers: the masked NPWP card and the deed of
 * establishment of a fictional CV (in the kit's KYB specimen style: SPESIMEN watermark, fictional notary stamp, invalid
 * numbers). Social Affairs gets a second household member's ID card (the head of the family on the same KK). Every
 * gallery id resolves here: the kit's fixed samples first, then these. The CV's address uses the specimens' own
 * places (Sranak, Trucuk) so the regional rewrite (regional.ts) moves it to the active region with the rest.
 *
 * The two documents are built in their own small chunk (permit.ts), fetched only where the permit file is shown (the
 * licensing desk), never in Social Affairs' first load. Until it is in, the two thumbs are simply not there.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { getSample, type SampleDoc } from '../../demo-kit/docs'

let EXTRA: ReadonlyMap<string, SampleDoc> = new Map()
let loading: Promise<void> | null = null
const subs = new Set<() => void>()

function load(): Promise<void> {
  loading ??= import('./permit')
    .then(({ PERMIT_DOCS }) => {
      EXTRA = new Map(PERMIT_DOCS.map((d) => [d.id, d]))
      subs.forEach((f) => f())
    })
    .catch(() => {
      loading = null
    })
  return loading
}

/** the permit file's documents are loaded (re-renders once they arrive) when `want` is true */
export function usePermitFile(want: boolean): ReadonlyMap<string, SampleDoc> {
  useEffect(() => {
    if (want) void load()
  }, [want])
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => EXTRA,
    () => EXTRA,
  )
}

/** a gallery specimen by id (kit samples, then the permit file once loaded) */
export const cbSample = (id: string): SampleDoc | undefined => getSample(id) ?? EXTRA.get(id)

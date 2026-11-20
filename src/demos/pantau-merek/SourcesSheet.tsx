/**
 * demos/pantau-merek/SourcesSheet.tsx — "Sumber media sosial" (lazy, opened from the channel card): the shop's
 * Instagram / X / TikTok mentions of the last 24 h in the shared source UI of demo-kit/sources (the same components
 * as Radar Isu): volume and sentiment per platform, the "Siapa yang membicarakan" table with platform filter and sort,
 * and "Buka sumber", which opens the in-demo preview of a fictional `.example` address with a SIMULASI watermark (never
 * a real site). Marketplace and map-review mentions keep their own labels in the review list.
 */
import { useMemo, useState } from 'react'
import { Drawer } from '../../demo-kit/ui'
import { brandStream } from '../../demo-kit/world/usaha-pintar'
import type { SourceRow } from '../../demo-kit/sources'
// this sheet is itself a lazy chunk (loaders.ts), so the shared panels may be imported here
import { PlatformBreakdown } from '../../demo-kit/sources/PlatformBreakdown'
import { SourceTable } from '../../demo-kit/sources/SourceTable'
import { SimSourcePreview } from '../../demo-kit/sources/SimSourcePreview'
import { brandRows, brandSlices } from './sources'
import { useBrand } from './model'
import { fill, useStr } from './strings'

const S = {
  id: {
    title: 'Sumber media sosial',
    eyebrow: '{n} sebutan toko di Instagram, X dan TikTok · 24 jam',
    caption: 'Sebutan toko di media sosial',
    platTitle: 'Sebutan per platform',
    note: 'Akun pelanggan fiktif dan disamarkan. Ulasan marketplace dan ulasan peta ada di tab Ulasan.',
    empty: 'Belum ada sebutan toko di media sosial dalam 24 jam terakhir.',
  },
  en: {
    title: 'Social media sources',
    eyebrow: '{n} shop mentions on Instagram, X and TikTok · 24 h',
    caption: 'Shop mentions on social media',
    platTitle: 'Mentions by platform',
    note: 'Customer accounts are fictional and masked. Marketplace and map reviews are in the Reviews tab.',
    empty: 'No shop mention on social media in the last 24 hours yet.',
  },
}

export default function SourcesSheet({ open, onClose, now }: { open: boolean; onClose: () => void; now: number }) {
  const { lang } = useStr()
  const L = S[lang]
  const rows = useBrand(
    (s, n) =>
      brandRows(
        brandStream(s, n, { brand: 'shop' }).filter((m) => m.at > n - 1440),
        s.seed,
        s.day,
      ),
    now,
  )
  const slices = useMemo(() => brandSlices(rows), [rows])
  const [pv, setPv] = useState<{ row: SourceRow; open: boolean } | null>(null)
  return (
    <>
      <Drawer open={open} onClose={onClose} title={L.title} eyebrow={fill(L.eyebrow, { n: rows.length })} width={720} className="dk-pm-sheet dk-pm-src">
        <div className="dk-pm-src-body" data-pm="sources">
          {rows.length ? (
            <>
              <PlatformBreakdown slices={slices} title={L.platTitle} />
              <SourceTable rows={rows} caption={L.caption} captionKind="plain" now={now} onOpen={(row) => setPv({ row, open: true })} idPrefix="pm-src" />
            </>
          ) : (
            <p className="dk-pm-empty">{L.empty}</p>
          )}
          <p className="dk-pm-note">{L.note}</p>
        </div>
      </Drawer>
      {pv && <SimSourcePreview open={pv.open} row={pv.row} onClose={() => setPv((x) => (x ? { ...x, open: false } : x))} />}
    </>
  )
}

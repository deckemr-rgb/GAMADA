/**
 * meja-pimpinan/PhotoEvidence.tsx — "Bukti foto" of a briefing item that cites citizen complaints (Tahap 13 realism,
 * spec §8.3 "drill-down sampai bukti foto"): the photos those complaints carry, over the map. A LAZY chunk (opened by
 * the item's button). A cluster item opens Sapa Warga's ClusterEvidence instead (MapPanel). Every photo is a SimPhoto
 * through Sapa Warga's evidence chunk: SIMULASI chip, EXIF-style time · place, SVG stand-in offline.
 */
import { useI18n } from '../../lib/i18n'
import AppLink from '../../components/AppLink'
import { Icon, IconButton } from '../../demo-kit/ui'
import { shallowEqual, useWorld } from '../../demo-kit/world'
import { ComplaintEvidence } from '../sapa-warga/evidence'

const T = {
  title: { id: 'Bukti foto dari Sapa Warga', en: 'Photo evidence from Sapa Warga' },
  of: { id: '{n} dari {m} aduan di butir ini melampirkan foto', en: '{n} of the {m} complaints in this item carry a photo' },
  none: { id: 'Aduan di butir ini belum melampirkan foto.', en: 'No complaint in this item carries a photo yet.' },
  open: { id: 'Buka di Sapa Warga', en: 'Open in Sapa Warga' },
  close: { id: 'Tutup bukti foto', en: 'Close the photo evidence' },
}

export default function PhotoEvidence({ ids, onClose, hrefOf }: { ids: string[]; onClose: () => void; hrefOf: (focus: string) => string }) {
  const { lang } = useI18n()
  const v = useWorld((s) => {
    const list = ids.map((id) => s.complaints.byId[id]).filter((c) => !!c)
    const photos = list.filter((c) => !!c!.photo).sort((a, b) => b!.at - a!.at)
    return { m: list.length, n: photos.length, shown: photos.slice(0, 3).map((c) => c!.id).join('|') }
  }, shallowEqual)
  const shown = v.shown ? v.shown.split('|') : []
  return (
    <aside className="dk-ev-card" aria-label={T.title[lang]} data-evidence-items="">
      <header>
        <Icon name="camera" size={14} />
        <b>{T.title[lang]}</b>
        <IconButton icon="close" size="sm" label={T.close[lang]} onClick={onClose} />
      </header>
      <p className="dk-ev-fine">{shown.length ? T.of[lang].replace('{n}', String(v.n)).replace('{m}', String(v.m)) : T.none[lang]}</p>
      {shown.length > 0 && (
        <div className="dk-ev-grid">
          {shown.map((id) => (
            <ComplaintEvidence key={id} complaintId={id} compact />
          ))}
        </div>
      )}
      <AppLink to={hrefOf(shown[0] ?? ids[0] ?? '')} className="dk-ev-link">
        {T.open[lang]} <Icon name="arrowUpRight" size={13} />
      </AppLink>
    </aside>
  )
}

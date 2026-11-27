/**
 * demos/radar-isu/merapi.tsx — Tahap 16 (spec §9.3, the second DIY hoax): "Merapi erupsi besar, segera mengungsi".
 *
 * A pack with lahar rivers (DIY) gets this card under the hoax card once the day's hoax is in play (Live.tsx mounts
 * it lazily, so no other region and no first screen carries it). The claim is set against SIMULATED volcano status and
 * sensor readings; the clarification preview carries a SIMULASI watermark. Accounts are fictional; real agencies
 * appear only as units and no reading is attributed to them (contract §5). Every visible string is ID + EN.
 */
import { useState } from 'react'
import { Badge, Button } from '../../demo-kit/ui'
import { world } from '../../demo-kit/world'
import { useStr } from './strings'

type Bi = { id: string; en: string }

/** the chain posts (fictional accounts, simulated) */
const POSTS: { a: string; t: Bi }[] = [
  { a: '@kabar.kilat.88', t: { id: 'MERAPI ERUPSI BESAR!! Warga lereng segera mengungsi sekarang juga!!!', en: 'MERAPI HAS ERUPTED BIG!! Everyone on the slopes evacuate right now!!!' } },
  { a: '@info.darurat.24', t: { id: 'Katanya status {v} sudah naik ke Awas, sebarkan ke grup keluarga', en: 'They say {v} is now at the highest alert, share with your family groups' } },
  { a: '@berita.viral.now', t: { id: 'Video awan panas sampai jalan raya, jangan keluar rumah!', en: 'Video of a pyroclastic flow reaching the main road, stay indoors!' } },
]

const T = {
  id: {
    eyebrow: 'Dugaan hoaks kedua',
    sim: 'SIMULASI',
    claim: '“{v} erupsi besar, segera mengungsi”',
    spread: '{n} unggahan berantai dalam {m} menit dari akun fiktif, menumpang kabar hujan lebat di lereng.',
    dataH: 'Dicek dengan status dan sensor (simulasi)',
    rows: [
      ['Status aktivitas gunung', 'Siaga (Level III), tidak berubah hari ini'],
      ['Gempa vulkanik dangkal · 6 jam', '0, tidak ada lonjakan'],
      ['Gempa guguran · 6 jam', '21, dalam rentang harian'],
      ['Deformasi (jarak EDM)', '+0,2 cm/hari, stabil'],
      ['Awan panas guguran', 'tidak terpantau hari ini'],
      ['Hujan di lereng', '44 mm/jam, pemicu lahar dingin'],
    ],
    verdict: 'Tidak sesuai data: tidak ada erupsi besar dan tidak ada perintah mengungsi umum. Bahaya hari ini adalah lahar dingin di {r}; warga bantaran tetap mengikuti peringatan lahar.',
    note: 'Semua angka di kartu ini simulasi demo, bukan data instansi. Status resmi gunung hanya dari kanal resmi.',
    show: 'Tampilkan pratinjau klarifikasi',
    hide: 'Sembunyikan pratinjau',
    previewH: 'Pratinjau unggahan klarifikasi',
    author: 'Akun demo Humas (fiktif)',
    post: '[HOAKS] {v} TIDAK erupsi besar. Status aktivitas tetap Siaga (Level III) dan tidak ada perintah mengungsi umum. Warga bantaran {r}: tetap ikuti peringatan lahar dingin. Jangan teruskan pesan berantai; cek kanal resmi {g}. #CekFakta',
    copy: 'Salin draf',
    copied: 'Draf disalin',
    copyFail: 'Salin gagal, pilih teksnya manual',
    mark: '[SIMULASI DEMO GAMADA]',
    and: ' dan ',
  },
  en: {
    eyebrow: 'Second suspected hoax',
    sim: 'SIMULATION',
    claim: '“{v} has erupted big, evacuate now”',
    spread: '{n} chain posts in {m} minutes from fictional accounts, riding on the news of heavy rain on the slopes.',
    dataH: 'Checked against status and sensors (simulated)',
    rows: [
      ['Volcano activity status', 'Alert (Level III), unchanged today'],
      ['Shallow volcanic quakes · 6 h', '0, no surge'],
      ['Rockfall quakes · 6 h', '21, within the daily range'],
      ['Deformation (EDM distance)', '+0.2 cm/day, stable'],
      ['Pyroclastic flows', 'none observed today'],
      ['Rain on the slopes', '44 mm/h, a trigger for cold lahar'],
    ],
    verdict: 'Not supported by the data: there is no major eruption and no general evacuation order. Today’s hazard is cold lahar on the {r}; riverbank residents keep following the lahar warning.',
    note: 'Every figure on this card is demo simulation, not agency data. Official volcano status comes only from official channels.',
    show: 'Show the clarification preview',
    hide: 'Hide the preview',
    previewH: 'Clarification post preview',
    author: 'Demo Comms account (fictional)',
    post: '[HOAX] {v} has NOT erupted big. Activity status stays at Alert (Level III) and there is no general evacuation order. Residents along the {r}: keep following the cold-lahar warning. Do not forward chain messages; check the official {g} channels. #FactCheck',
    copy: 'Copy draft',
    copied: 'Draft copied',
    copyFail: 'Copy failed, select the text by hand',
    mark: '[GAMADA DEMO SIMULATION]',
    and: ' and ',
  },
}

const put = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))

export default function MerapiHoax() {
  const { lang } = useStr()
  const t = T[lang]
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)
  const pack = world.pack()
  const lh = pack?.scenario.lahar
  if (!pack || !lh) return null
  const volcano = pack.landmarks.find((l) => l.id === lh.volcanoLandmarkId)?.name ?? 'Merapi'
  const v = volcano.replace(/^Gunung\s+/i, '')
  const rivers = lh.riverIds.map((id) => pack.rivers.find((r) => r.id === id)?.name).filter((x): x is string => !!x).slice(0, 2).join(t.and)
  const gov = pack.type === 'provinsi' ? `Pemda ${pack.shortName}` : pack.shortName
  const vars = { v, r: rivers, g: gov, n: 14, m: 20 }
  const post = put(t.post, vars)
  const copy = () => {
    const done = (r: 'ok' | 'fail') => setCopied(r)
    if (!navigator.clipboard) return done('fail')
    navigator.clipboard.writeText(`${t.mark}\n${post}`).then(() => done('ok'), () => done('fail'))
  }
  return (
    <section className="dk-ri-merapi" aria-labelledby="dk-ri-merapi-h" data-testid="ri-merapi">
      <header className="dk-ri-merapi-h">
        <span className="dk-ri-k">{t.eyebrow}</span>
        <Badge tone="neutral">{t.sim}</Badge>
      </header>
      <h3 id="dk-ri-merapi-h" className="dk-ri-hoax-title">
        {put(t.claim, vars)}
      </h3>
      <p className="dk-ri-hoax-body">{put(t.spread, vars)}</p>
      <ul className="dk-ri-merapi-posts" aria-label={t.eyebrow}>
        {POSTS.map((p) => (
          <li key={p.a}>
            <b>{p.a}</b> {put(p.t[lang], vars)}
          </li>
        ))}
      </ul>
      <div className="dk-ri-merapi-data" data-testid="ri-merapi-data">
        <p className="dk-ri-k">{t.dataH}</p>
        <dl>
          {t.rows.map(([k, x]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="dk-num">{x}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="dk-ri-merapi-verdict" data-testid="ri-merapi-verdict">
        {put(t.verdict, vars)}
      </p>
      <p className="dk-ri-note">{t.note}</p>
      <div className="dk-ri-merapi-act">
        <Button size="sm" variant="secondary" icon="doc" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="ri-merapi-preview-btn">
          {open ? t.hide : t.show}
        </Button>
        {open && (
          <Button size="sm" variant="ghost" icon="copy" onClick={copy} data-testid="ri-merapi-copy">
            {copied === 'ok' ? t.copied : t.copy}
          </Button>
        )}
      </div>
      {open && (
        <figure className="dk-ri-merapi-pv" data-testid="ri-merapi-preview">
          <figcaption className="dk-ri-k">
            {t.previewH} · {t.sim}
          </figcaption>
          <div className="dk-ri-merapi-post">
            <p className="dk-ri-merapi-au">{t.author}</p>
            <p>{post}</p>
            <span className="dk-ri-merapi-wm" aria-hidden="true">
              {t.sim}
            </span>
          </div>
          {copied === 'fail' && (
            <p className="dk-ri-note" role="status">
              {t.copyFail}
            </p>
          )}
          {copied === 'ok' && (
            <p className="sr-only" role="status">
              {t.copied}
            </p>
          )}
        </figure>
      )}
    </section>
  )
}

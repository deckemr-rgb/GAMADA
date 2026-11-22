/**
 * Audit Log (lazy) — every world event (auditQuery): filters product / ecosystem / type / actor / text / time (in a
 * Drawer on phones), the table (cards < 640 px), "Ekspor CSV" / "Ekspor JSON" of exactly the filtered rows
 * (auditCsv / auditJson, file audit-gamada-<region>-<HHMM>.csv). Sekretariat sees the actor column first.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useShell } from '../../demo-kit/shell'
import { Button, Drawer, Field, Input, Segmented, Select, Table, flashNewRow, motionMode, type TableColumn } from '../../demo-kit/ui'
import { DEMO_MOTION } from '../../lib/motion'
import { hhmm, useClock, useWorld, type WorldState } from '../../demo-kit/world'
import { auditCsv, auditJson, auditQuery, type Actor, type AuditRow, type Scope } from '../../demo-kit/world/inti'
import type { EcoOrInti, ProductSlug, RoleId } from '../../content/products'
import { PRODUCTS17, day0, download, productName, type AuditUiFilter } from './model'
import { tm, useT, type Lang } from './strings'


const S = {
  id: {
    table: 'Audit Log GAMADA',
    count: (n: number) => `${n.toLocaleString('id-ID')} baris sesuai filter`,
    today: (n: number) => `Hari ini tanpa filter: ${n.toLocaleString('id-ID')} kejadian`,
    filters: 'Filter',
    filterBtn: (n: number) => (n ? `Filter (${n})` : 'Filter'),
    product: 'Produk',
    eco: 'Ekosistem',
    type: 'Jenis',
    actor: 'Aktor',
    q: 'Cari teks atau ID',
    when: 'Waktu',
    whens: { hari: 'Hari ini', semua: 'Semua' },
    all: 'Semua',
    actors: { user: 'Pengguna', clock: 'Jam dunia', tour: 'Tur', reaction: 'Reaksi otomatis' } as Record<Actor, string>,
    ecos: { 'satu-daerah': 'Satu Daerah', 'usaha-pintar': 'Usaha Pintar', 'pasar-daerah': 'Pasar Daerah', inti: 'Inti' } as Record<string, string>,
    csv: 'Ekspor CSV',
    json: 'Ekspor JSON',
    noRows: 'Tidak ada baris untuk diekspor',
    clear: 'Hapus filter',
    none: 'Tidak ada kejadian dengan filter ini.',
    cols: { at: 'Waktu', product: 'Produk', actor: 'Aktor', type: 'Jenis', summary: 'Ringkasan', id: 'ID' },
    system: 'Sistem',
    done: 'Selesai',
    exported: (n: number, f: string) => `${n} baris diekspor ke ${f}`,
    chainTitle: 'Integritas jejak audit',
    chainLead: (n: number, head: string) => `${n.toLocaleString('id-ID')} baris berantai: setiap baris memuat sidik (hash) baris sebelumnya, jadi satu baris yang diubah diam-diam memutus rantai. Ujung rantai #${head}.`,
    chainSim: 'simulasi: dihitung ulang di peramban ini',
    chainExport: 'Ekspor CSV / JSON memuat tanggal-jam lengkap (WIB) dan dua sidik per baris (hash sebelumnya, hash), jadi auditor bisa memeriksa rantainya di luar peramban.',
    verify: 'Periksa integritas',
    verifying: (k: number, n: number) => `Memeriksa ${k.toLocaleString('id-ID')} dari ${n.toLocaleString('id-ID')} baris…`,
    verified: (n: number, t: string) => `Utuh: ${n.toLocaleString('id-ID')} dari ${n.toLocaleString('id-ID')} baris cocok · diperiksa ${t}`,
    broken: (n: number, at: number) => `Rantai putus di baris ${at.toLocaleString('id-ID')} dari ${n.toLocaleString('id-ID')}`,
  },
  en: {
    table: 'GAMADA Audit Log',
    count: (n: number) => `${n.toLocaleString('en-GB')} rows match the filter`,
    today: (n: number) => `Today without filters: ${n.toLocaleString('en-GB')} events`,
    filters: 'Filters',
    filterBtn: (n: number) => (n ? `Filters (${n})` : 'Filters'),
    product: 'Product',
    eco: 'Ecosystem',
    type: 'Type',
    actor: 'Actor',
    q: 'Search text or ID',
    when: 'Time',
    whens: { hari: 'Today', semua: 'All' },
    all: 'All',
    actors: { user: 'User', clock: 'World clock', tour: 'Tour', reaction: 'Automatic reaction' } as Record<Actor, string>,
    ecos: { 'satu-daerah': 'Satu Daerah', 'usaha-pintar': 'Usaha Pintar', 'pasar-daerah': 'Pasar Daerah', inti: 'Inti' } as Record<string, string>,
    csv: 'Export CSV',
    json: 'Export JSON',
    noRows: 'No rows to export',
    clear: 'Clear filters',
    none: 'No event matches these filters.',
    cols: { at: 'Time', product: 'Product', actor: 'Actor', type: 'Type', summary: 'Summary', id: 'ID' },
    system: 'System',
    done: 'Done',
    exported: (n: number, f: string) => `${n} rows exported to ${f}`,
    chainTitle: 'Audit trail integrity',
    chainLead: (n: number, head: string) => `${n.toLocaleString('en-GB')} chained rows: every row carries the fingerprint (hash) of the row before it, so one row changed quietly breaks the chain. Chain head #${head}.`,
    chainSim: 'simulated: recomputed in this browser',
    chainExport: 'The CSV / JSON export carries the full date-time (WIB) and two fingerprints per row (previous hash, hash), so an auditor can check the chain outside the browser.',
    verify: 'Check integrity',
    verifying: (k: number, n: number) => `Checking ${k.toLocaleString('en-GB')} of ${n.toLocaleString('en-GB')} rows…`,
    verified: (n: number, t: string) => `Intact: ${n.toLocaleString('en-GB')} of ${n.toLocaleString('en-GB')} rows match · checked ${t}`,
    broken: (n: number, at: number) => `Chain broken at row ${at.toLocaleString('en-GB')} of ${n.toLocaleString('en-GB')}`,
  },
}
const all = (s: WorldState) => s
const NL = String.fromCharCode(10)

/** FNV-1a 32-bit, hex: the fingerprint of one row + the previous fingerprint (a tamper-evident chain, demo-grade) */
function fnv(text: string, seed = 0x811c9dc5): string {
  let h = seed >>> 0
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}
const rowText = (r: AuditRow) => `${r.id}|${r.at}|${r.type}|${r.product ?? ''}|${r.summary.id}`
/** a world minute of the demo day as an ISO date-time in WIB (+07:00): "2026-11-22T07:04:00+07:00" */
function isoOf(day: string, at: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y!, m! - 1, d!, 0, Math.floor(at)))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}T${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:00+07:00`
}
/** the chain over the rows in time order: each link = fnv(previous link + row) */
function chainOf(rowsAsc: readonly AuditRow[]): string[] {
  const out: string[] = []
  let prev = '00000000'
  for (const r of rowsAsc) out.push((prev = fnv(`${prev}|${rowText(r)}`)))
  return out
}

export default function Audit({ scope, role, filter, setFilter, flashId }: { scope: Scope; role: RoleId; filter: AuditUiFilter; setFilter: (f: AuditUiFilter) => void; flashId: string | null }) {
  const { lang } = useT()
  const L = S[lang as Lang]
  const shell = useShell()
  const s = useWorld(all)
  const now = useClock().minutes
  const sm = shell.size === 'sm'
  const [sheet, setSheet] = useState(false)
  const [said, setSaid] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)

  const list = useMemo(
    () =>
      auditQuery(s, {
        scope,
        ...(filter.product ? { product: filter.product } : {}),
        ...(filter.eco ? { eco: filter.eco } : {}),
        ...(filter.type ? { type: filter.type as never } : {}),
        ...(filter.actor ? { actor: filter.actor } : {}),
        ...(filter.q ? { q: filter.q } : {}),
        ...(filter.when === 'hari' ? { from: day0(now), to: now } : { to: now }),
      }),
    [s, now, scope, filter],
  )
  const todayAll = useMemo(() => auditQuery(s, { scope, from: day0(now), to: now }).length, [s, now, scope])
  const types = useMemo(() => [...new Set(auditQuery(s, { scope, to: now }).map((r) => r.type))].sort(), [s, now, scope])
  const active = (['product', 'eco', 'type', 'actor', 'q'] as const).filter((k) => filter[k]).length

  // integrity: the whole visible log (this role's scope) chained in time order; "Periksa" recomputes and compares
  const asc = useMemo(() => [...auditQuery(s, { scope, to: now })].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)), [s, now, scope])
  const chain = useMemo(() => chainOf(asc), [asc])
  const head = chain[chain.length - 1] ?? '00000000'
  const [check, setCheck] = useState<{ k: number; n: number; ok: boolean | null; at: string } | null>(null)
  const checking = useRef(0)
  useEffect(() => () => window.clearTimeout(checking.current), [])
  const verify = () => {
    if (check && check.ok === null) return
    const n = asc.length
    const again = chainOf(asc)
    const bad = again.findIndex((h, i) => h !== chain[i])
    const steps = Math.max(1, DEMO_MOTION.inti.verifySteps)
    const ms = motionMode() === 'full' ? DEMO_MOTION.inti.verifyStepMs : 0
    let i = 0
    const tick = () => {
      i++
      const k = Math.min(n, Math.round((n * i) / steps))
      if (i < steps && ms) {
        setCheck({ k, n, ok: null, at: '' })
        checking.current = window.setTimeout(tick, ms)
      } else setCheck({ k: bad < 0 ? n : bad + 1, n, ok: bad < 0, at: tm(hhmm(now), lang as Lang) })
    }
    tick()
  }

  // a ?focus=AU-… arrival: the row is the only match of the search; flash it once
  useEffect(() => {
    if (!flashId) return
    const t = window.setTimeout(() => {
      const el = rootRef.current?.querySelector<HTMLElement>(`[data-audit-id="${CSS.escape(flashId)}"]`)
      const row = el?.closest<HTMLElement>('[role="row"], .dk-table-card, li') ?? el
      if (row) {
        row.scrollIntoView({ block: 'nearest' })
        flashNewRow(row)
      }
    }, 120)
    return () => window.clearTimeout(t)
  }, [flashId])

  const cols: TableColumn<AuditRow>[] = useMemo(() => {
    const actor: TableColumn<AuditRow> = { id: 'actor', header: L.cols.actor, value: (r) => L.actors[r.actor], width: 118 }
    const base: TableColumn<AuditRow>[] = [
      { id: 'at', header: L.cols.at, value: (r) => r.at, cell: (r) => <time className="dk-num">{tm(hhmm(r.at), lang as Lang)}</time>, width: 64, card: 'meta' },
      { id: 'product', header: L.cols.product, value: (r) => (r.product ? productName(r.product) : L.system), width: 118 },
      { id: 'type', header: L.cols.type, value: (r) => r.type, cell: (r) => <code className="dk-in-type">{r.type}</code>, width: 150 },
      {
        id: 'summary',
        header: L.cols.summary,
        value: (r) => r.summary[lang as Lang],
        cell: (r) => (
          <span data-audit-id={r.id} title={`${r.id} · ${r.summary[lang as Lang]}`}>
            {r.summary[lang as Lang]}
          </span>
        ),
        grow: 3,
        min: 220,
        card: 'title',
        sortable: false,
      },
    ]
    return role === 'sekretariat' ? [actor, ...base] : [base[0]!, base[1]!, actor, ...base.slice(2)]
  }, [L, lang, role])

  const stamp = hhmm(now).replace(':', '')
  const exp = (kind: 'csv' | 'json') => {
    if (!list.length) return
    const f = `audit-gamada-${s.regionId ?? 'daerah'}-${stamp}.${kind}`
    // every exported row carries its full date-time and its two chain links, so the chain can be re-checked outside
    // the browser: hash = fnv1a32(hash_sebelumnya + "|" + id|at|type|product|summary.id), rows in time order
    const pos = new Map(asc.map((r, i) => [r.id, i]))
    const link = (r: AuditRow) => {
      const i = pos.get(r.id) ?? -1
      return { iso: isoOf(s.day, r.at), prev: i > 0 ? chain[i - 1]! : '00000000', hash: i >= 0 ? chain[i]! : '' }
    }
    const body =
      kind === 'csv'
        ? [
            `${auditCsv([], lang as Lang)},${lang === 'id' ? 'waktu_iso,hash_sebelumnya,hash' : 'time_iso,prev_hash,hash'}`,
            ...list.map((r) => {
              const one = auditCsv([r], lang as Lang)
              const k = link(r)
              return `${one.slice(one.indexOf(NL) + 1)},${k.iso},${k.prev},${k.hash}`
            }),
          ].join(NL)
        : JSON.stringify(
            (JSON.parse(auditJson(list)) as Record<string, unknown>[]).map((r, i) => {
              const k = link(list[i]!)
              return { ...r, timeIso: k.iso, prevHash: k.prev, hash: k.hash }
            }),
            null,
            2,
          )
    download(f, body, kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json')
    setSaid(L.exported(list.length, f))
    shell.markMission('audit')
  }

  const controls = (
    <div className={`dk-in-afilters${sm ? ' is-sheet' : ''}`}>
      <Field label={L.q}>{(ids) => <Input {...ids} icon="search" value={filter.q} data-in="audit-q" onChange={(e) => setFilter({ ...filter, q: e.currentTarget.value })} />}</Field>
      <Field label={L.product}>
        {(ids) => (
          <Select {...ids} value={filter.product} data-in="audit-product" onChange={(e) => setFilter({ ...filter, product: e.currentTarget.value as ProductSlug | '' })} options={[{ value: '', label: L.all }, ...PRODUCTS17.map((p) => ({ value: p.slug, label: p.name }))]} />
        )}
      </Field>
      <Field label={L.eco}>
        {(ids) => (
          <Select {...ids} value={filter.eco} onChange={(e) => setFilter({ ...filter, eco: e.currentTarget.value as EcoOrInti | '' })} options={[{ value: '', label: L.all }, ...(['satu-daerah', 'usaha-pintar', 'pasar-daerah'] as const).map((e) => ({ value: e, label: L.ecos[e]! }))]} />
        )}
      </Field>
      <Field label={L.type}>{(ids) => <Select {...ids} value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.currentTarget.value })} options={[{ value: '', label: L.all }, ...types.map((t) => ({ value: t, label: t }))]} />}</Field>
      <Field label={L.actor}>
        {(ids) => (
          <Select {...ids} value={filter.actor} onChange={(e) => setFilter({ ...filter, actor: e.currentTarget.value as Actor | '' })} options={[{ value: '', label: L.all }, ...(['user', 'clock', 'reaction', 'tour'] as const).map((a) => ({ value: a, label: L.actors[a] }))]} />
        )}
      </Field>
      <Segmented size="sm" label={L.when} value={filter.when} onChange={(v) => setFilter({ ...filter, when: v })} options={(['hari', 'semua'] as const).map((k) => ({ value: k, label: L.whens[k] }))} />
      <Button size="sm" variant="ghost" icon="reset" disabled={!active && filter.when === 'hari'} data-in="audit-clear" onClick={() => setFilter({ ...filter, product: '', eco: '', type: '', actor: '', q: '', when: 'hari' })}>
        {L.clear}
      </Button>
    </div>
  )

  return (
    <div className="dk-in-audit" ref={rootRef} data-tour="in-audit">
      <div className="dk-in-abar">
        <div>
          <p className="dk-in-status" data-in="audit-count" data-n={list.length}>
            {L.count(list.length)}
          </p>
          <p className="dk-in-muted" data-in="audit-today" data-n={todayAll}>
            {L.today(todayAll)}
          </p>
        </div>
        <div className="dk-in-aact">
          {sm && (
            <Button size="sm" variant="secondary" icon="filter" aria-haspopup="dialog" data-in="audit-filters" onClick={() => setSheet(true)}>
              {L.filterBtn(active)}
            </Button>
          )}
          <Button size="sm" variant="primary" icon="download" disabled={!list.length} title={list.length ? undefined : L.noRows} data-in="export-csv" onClick={() => exp('csv')}>
            {L.csv}
          </Button>
          <Button size="sm" variant="secondary" icon="download" disabled={!list.length} title={list.length ? undefined : L.noRows} data-in="export-json" onClick={() => exp('json')}>
            {L.json}
          </Button>
        </div>
      </div>
      <p className="dk-sr" role="status" aria-live="polite">
        {said}
      </p>
      <section className="dk-in-box dk-in-chain" aria-labelledby="dk-in-chain-h" data-in="chain" data-head={head}>
        <div className="dk-in-chain-top">
          <h3 id="dk-in-chain-h" className="dk-in-h3">
            {L.chainTitle} <span className="dk-in-sim">{L.chainSim}</span>
          </h3>
          <Button size="sm" variant="secondary" icon="shield" busy={check?.ok === null} onClick={verify} data-in="verify">
            {L.verify}
          </Button>
        </div>
        <p className="dk-in-muted">{L.chainLead(asc.length, head)}</p>
        <p className="dk-in-muted" data-in="chain-export">{L.chainExport}</p>
        {check && (
          <p className={`dk-in-chain-res${check.ok ? ' is-ok' : check.ok === false ? ' is-bad' : ''}`} role="status" data-in="verify-result" data-ok={check.ok === null ? '' : check.ok ? '1' : '0'}>
            {check.ok === null ? L.verifying(check.k, check.n) : check.ok ? L.verified(check.n, check.at) : L.broken(check.n, check.k)}
          </p>
        )}
      </section>
      {!sm && controls}
      <Table rows={list} columns={cols} rowId={(r) => r.id} label={L.table} activeId={flashId} densityToggle={false} height={520} highlightNew={false} empty={<p className="dk-in-muted">{L.none}</p>} />
      {sm && (
        <Drawer open={sheet} onClose={() => setSheet(false)} title={L.filters} footer={<Button variant="primary" onClick={() => setSheet(false)}>{L.done}</Button>}>
          {controls}
        </Drawer>
      )}
    </div>
  )
}

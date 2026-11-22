/**
 * Berbagi.tsx (lazy) — "Berbagi data": the ConsentCard (grant ⇒ `consent.granted`) and the shop's consents (what, to
 * whom, until when, used by which application) with "Cabut akses" ⇒ `consent.revoked` (applying is then disabled
 * with the reason in Modal kerja). A ?focus=IZ-… arrival flashes the row.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, Icon, StatusChip, flashNewRow } from '../../demo-kit/ui'
import { emit, useWorld, type Consent, type WorldState } from '../../demo-kit/world'
import { CONSENT_SCOPE, consentsOf } from '../../demo-kit/world/pasar-daerah'
import { ConsentCard, SCOPES } from './ConsentCard'
import { dateOf, grant } from './consent'
import { LENDER, SLUG, timeText, uiStore, useUi } from './model'
import { useT } from './strings'

const S = {
  id: {
    title: 'Akses data yang Anda berikan',
    empty: 'Belum ada akses data yang dibagikan.',
    active: 'Aktif',
    revoked: (t: string) => `Dicabut ${t}`,
    until: (d: string, n: number) => `${n} hari · berlaku s.d. ${d}`,
    usedBy: (codes: string) => `Dipakai untuk pengajuan ${codes}`,
    log: 'Riwayat akses',
    logGrant: (t: string) => `${t} · Anda memberi akses`,
    logRead: (t: string, l: string, id: string) => `${t} · analis kredit ${l} membaca data untuk ${id}`,
    logWait: (l: string, id: string) => `analis kredit ${l} belum membuka ${id}`,
    logRevoke: (t: string) => `${t} · Anda mencabut akses`,
    revoke: 'Cabut akses',
    notShared: 'Tidak dibagikan',
    granted: 'Data dibagikan ke koperasi.',
    revokedSaid: 'Akses data dicabut.',
  },
  en: {
    title: 'Data access you have given',
    empty: 'No data access shared yet.',
    active: 'Active',
    revoked: (t: string) => `Revoked ${t}`,
    until: (d: string, n: number) => `${n} days · valid until ${d}`,
    usedBy: (codes: string) => `Used for application ${codes}`,
    log: 'Access history',
    logGrant: (t: string) => `${t} · you granted access`,
    logRead: (t: string, l: string, id: string) => `${t} · the ${l} credit analyst read the data for ${id}`,
    logWait: (l: string, id: string) => `the ${l} credit analyst has not opened ${id} yet`,
    logRevoke: (t: string) => `${t} · you revoked access`,
    revoke: 'Revoke access',
    notShared: 'Not shared',
    granted: 'Data shared with the cooperative.',
    revokedSaid: 'Data access revoked.',
  },
}

const listSel = (s: WorldState) => consentsOf(s, s.meta.shopId)
const same = (a: Consent[], b: Consent[]) => a.length === b.length && a.every((x, i) => x === b[i])
/** per consent: the applications that used it, with the minute the analyst decided (= read the shared data) */
const usesSel = (s: WorldState) => {
  const out: Record<string, { id: string; at: number | null }[]> = {}
  for (const id of s.loanApps.ids) {
    const l = s.loanApps.byId[id]!
    if (l.consentId && l.businessId === s.meta.shopId) (out[l.consentId] ??= []).push({ id: l.id, at: l.status === 'diajukan' ? null : l.decidedAt })
  }
  return JSON.stringify(out)
}

export default function Berbagi() {
  const { lang } = useT()
  const L = S[lang]
  const list = useWorld(listSel, same)
  const uses = JSON.parse(useWorld(usesSel)) as Record<string, { id: string; at: number | null }[]>
  const shop = useWorld((s) => s.meta.shopId)
  const day = useWorld((s) => s.day)
  const flash = useUi((u) => u.flash)
  const box = useRef<HTMLUListElement>(null)
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (!flash || !flash.startsWith('IZ')) return
    const el = box.current?.querySelector<HTMLElement>(`[data-consent="${flash}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'nearest' })
    flashNewRow(el)
    uiStore.set({ flash: null })
  }, [flash, list.length])
  return (
    <div className="dk-ru-share">
      <ConsentCard
        lender={LENDER}
        lang={lang}
        onGrant={(sc, d) => {
          grant(sc, d, shop)
          setSaid(L.granted)
        }}
      />
      <section className="dk-ru-card" aria-labelledby="dk-ru-share-h">
        <h3 id="dk-ru-share-h">{L.title}</h3>
        {list.length ? (
          <ul className="dk-ru-consents" ref={box}>
            {list.map((c) => (
              <li key={c.id} className="dk-ru-consent-row" data-consent={c.id} data-revoked={c.revokedAt !== null}>
                <div className="dk-ru-consent-h">
                  <strong>{c.lender}</strong>
                  <StatusChip label={c.revokedAt === null ? L.active : L.revoked(timeText(c.revokedAt, lang))} tone={c.revokedAt === null ? 'done' : 'neutral'} />
                </div>
                <ul className="dk-ru-scopechips" aria-label={c.id}>
                  {SCOPES.map((k) => (
                    <li key={k} className={c.scopes.includes(k) ? 'is-on' : 'is-off'}>
                      {c.scopes.includes(k) ? <Icon name="check" size={12} /> : <Icon name="minus" size={12} />} {CONSENT_SCOPE[k][lang]}
                      {!c.scopes.includes(k) && <span className="dk-sr-only"> · {L.notShared}</span>}
                    </li>
                  ))}
                </ul>
                <small className="dk-ru-muted dk-num">
                  {c.id} · {L.until(dateOf(day, c.until, lang), c.days)}
                  {uses[c.id] ? ` · ${L.usedBy(uses[c.id]!.map((u) => u.id).join(', '))}` : ''}
                </small>
                <div className="dk-ru-accesslog" data-ru="access-log">
                  <b>{L.log}</b>
                  <ol>
                    <li>{L.logGrant(timeText(c.at, lang))}</li>
                    {(uses[c.id] ?? []).map((u) => (
                      <li key={u.id}>{u.at != null ? L.logRead(timeText(u.at, lang), c.lender, u.id) : L.logWait(c.lender, u.id)}</li>
                    ))}
                    {c.revokedAt !== null && <li>{L.logRevoke(timeText(c.revokedAt, lang))}</li>}
                  </ol>
                </div>
                {c.revokedAt === null && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="lock"
                    onClick={() => {
                      emit('consent.revoked', { consentId: c.id }, SLUG)
                      setSaid(L.revokedSaid)
                    }}
                    data-ru="revoke"
                  >
                    {L.revoke}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="dk-ru-muted">{L.empty}</p>
        )}
      </section>
      <p className="dk-sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  )
}

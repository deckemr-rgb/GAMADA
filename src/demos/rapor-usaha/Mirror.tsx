/**
 * Mirror.tsx — the read-only "other side" panel: on the owner page "Sisi Bank/Koperasi" (status of the shop's latest
 * application at the partner cooperative), on the cooperative page "Sisi Pemilik Usaha" (what the owner sees). The
 * button is a real role switch. The approval stamp of the bank drawer flies to `[data-ru=mirror]`.
 */
import { memo } from 'react'
import { Button, Icon, StatusChip } from '../../demo-kit/ui'
import { useWorld, type LoanApp, type WorldState } from '../../demo-kit/world'
import { LENDER, jt, ownLoan, timeText } from './model'
import { useT } from './strings'

const sel = (s: WorldState): LoanApp | null => ownLoan(s)
/** the regional picture a leader asks for: SMEs scoring Good (≥ 650) or better, and the loans partner lenders approved
 *  in the last 30 days (every lender, not only this cooperative) */
const regionSel = (s: WorldState) => {
  let good = 0
  for (const id of s.bizScores.ids) if (s.bizScores.byId[id]!.score >= 650) good++
  let n = 0
  let amt = 0
  for (const id of s.loanApps.ids) {
    const l = s.loanApps.byId[id]!
    if (l.status === 'disetujui' && (l.decidedAt ?? l.at) >= -30 * 1440) {
      n++
      amt += l.decidedAmount ?? l.amount
    }
  }
  return { r: s.region.shortName, good, all: s.bizScores.ids.length, n, amt }
}
const regionEq = (a: ReturnType<typeof regionSel>, b: ReturnType<typeof regionSel>) => a.r === b.r && a.good === b.good && a.all === b.all && a.n === b.n && a.amt === b.amt

export const Mirror = memo(function Mirror({ side, onOpen, inline }: { side: 'bank' | 'owner'; onOpen: (loanId: string | null) => void; inline?: boolean }) {
  const { t, lang } = useT()
  const loan = useWorld(sel)
  const shopName = useWorld((s) => s.businesses.byId[s.meta.shopId]?.name ?? '')
  const rg = useWorld(regionSel, regionEq)
  const tone = !loan ? 'neutral' : loan.status === 'disetujui' ? 'done' : loan.status === 'ditolak' ? 'danger' : 'new'
  return (
    <aside className={`dk-ru-mirror${inline ? ' is-inline' : ''}`} aria-label={side === 'bank' ? t.mirrorBank : t.mirrorOwner} data-ru="mirror" aria-live="polite">
      <header>
        <Icon name={side === 'bank' ? 'building' : 'toko'} size={16} />
        <strong>{side === 'bank' ? t.mirrorBank : t.mirrorOwner}</strong>
      </header>
      <p className="dk-ru-muted">{side === 'bank' ? LENDER : shopName}</p>
      {loan ? (
        <div className="dk-ru-mirror-body" data-loan={loan.id} data-status={loan.status}>
          <StatusChip label={t.step[loan.status] ?? loan.status} tone={tone} />
          <dl className="dk-ru-dl">
            <div>
              <dt>{t.amount}</dt>
              <dd className="dk-num">
                {jt(loan.amount, lang)} · {t.tenor(loan.tenorMonths)}
              </dd>
            </div>
            {loan.status !== 'diajukan' && (
              <div>
                <dt>{t.decided}</dt>
                <dd className="dk-num">
                  {loan.status === 'disetujui' ? jt(loan.decidedAmount ?? loan.amount, lang) : (loan.reason?.[lang] ?? '')} · {timeText(loan.decidedAt ?? loan.at, lang)}
                </dd>
              </div>
            )}
          </dl>
        </div>
      ) : (
        <p className="dk-ru-muted">{t.mirrorNone}</p>
      )}
      <p className="dk-ru-fine">{t.mirrorRead}</p>
      <p className="dk-ru-region" data-ru="region">{t.region(rg.r, rg.good, rg.all, rg.n, jt(rg.amt, lang))}</p>
      <Button size="sm" variant="secondary" icon="users" onClick={() => onOpen(loan?.id ?? null)} data-ru={side === 'bank' ? 'open-bank' : 'open-owner'}>
        {side === 'bank' ? t.openBank : t.openOwner}
      </Button>
    </aside>
  )
})

/**
 * radar-isu/live/Presenter.tsx — presenter mode (lazy; contract §4.5). Shown only when the collector has a presenter
 * token configured AND the visitor opened ?presenter=1 (or signed in earlier in this tab), so a normal visitor never
 * sees a control that cannot work. The token is typed at runtime, kept in sessionStorage only and sent as a Bearer
 * header; it never goes into a URL, a log or the bundle. Live search (POST /api/radar/search) exists only here.
 */
import { useState, type FormEvent } from 'react'
import { Badge, Button, Field, Input } from '../../../demo-kit/ui'
import { parseKeywords } from './map'
import { fillL, useLiveStr } from './strings'
import type { JobState } from './store'

export function PresenterSignIn({ error, onSubmit }: { error: 'rejected' | 'rate' | null; onSubmit: (token: string) => void }) {
  const { t } = useLiveStr()
  const [tok, setTok] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (tok.trim()) onSubmit(tok.trim())
  }
  return (
    <form className="dk-ri-lv-pres" onSubmit={submit} data-testid="lv-presenter-signin">
      <h3 className="dk-ri-lv-h3">{t.presenterTitle}</h3>
      <p className="dk-ri-lv-note">{t.presenterLead}</p>
      <div className="dk-ri-lv-pres-row">
        <Field label={t.tokenLabel} error={error === 'rejected' ? t.tokenRejected : error === 'rate' ? t.tokenRate : undefined}>
          {(ids) => <Input {...ids} type="password" autoComplete="off" spellCheck={false} value={tok} onChange={(e) => setTok(e.currentTarget.value)} data-testid="lv-presenter-token" />}
        </Field>
        <Button type="submit" variant="primary" size="sm" disabled={!tok.trim()} data-testid="lv-presenter-submit">
          {t.tokenSubmit}
        </Button>
      </div>
    </form>
  )
}

export function PresenterBar({ region, job, error, onSearch, onSignOut }: { region: string; job: JobState | null; error: 'rejected' | 'rate' | null; onSearch: (keywords: string[]) => void; onSignOut: () => void }) {
  const { t } = useLiveStr()
  const [raw, setRaw] = useState('')
  const [empty, setEmpty] = useState(false)
  const running = job?.status === 'running'
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const kw = parseKeywords(raw)
    setEmpty(!kw.length)
    if (kw.length) onSearch(kw)
  }
  let status: string | null = null
  if (job) {
    if (job.status === 'running') status = fillL(t.searchRunning, { n: job.keywords.length, p: job.posts })
    else if (job.status === 'done') status = job.reason === 'timeout' ? fillL(t.searchTimeout, { p: job.posts }) : fillL(t.searchDone, { p: job.posts, k: job.keywords.join(', ') })
    else status = job.reason === 'all-failed' ? t.searchAllFailed : fillL(t.searchFailed, { c: job.error ?? 'error' })
  }
  return (
    <form className="dk-ri-lv-pres" onSubmit={submit} data-testid="lv-presenter-bar">
      <div className="dk-ri-lv-pres-h">
        <Badge tone="accent">{t.presenterOn}</Badge>
        <Button size="sm" variant="quiet" onClick={onSignOut} data-testid="lv-presenter-signout">
          {t.signOut}
        </Button>
      </div>
      <div className="dk-ri-lv-pres-row">
        <Field label={t.searchLabel} hint={fillL(t.searchHint, { r: region })} error={empty ? t.searchEmpty : error === 'rate' ? t.tokenRate : undefined}>
          {(ids) => <Input {...ids} icon="search" value={raw} maxLength={400} onChange={(e) => setRaw(e.currentTarget.value)} data-testid="lv-search-input" />}
        </Field>
        <Button type="submit" variant="primary" size="sm" icon="search" busy={running} data-testid="lv-search-run">
          {t.searchRun}
        </Button>
      </div>
      {status && (
        <p className="dk-ri-lv-note" role="status" data-testid="lv-search-status" data-job={job?.status}>
          {status}
        </p>
      )}
    </form>
  )
}

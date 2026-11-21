/**
 * demos/radar-isu — P4 Radar Isu, public opinion intelligence (spec §11 P4; brief docs/build/tahap2-plan.md P4).
 *
 * BrowserFrame with three tabs: Pantauan Live (default, in this chunk), Analisis Mendalam (lazy;
 * `?tab=analisis` opens it, legacy redirects in router.tsx land there) and Laporan (lazy PaperFrame). The tab is written back
 * to the URL (`?tab=analisis | laporan`). Roles: Humas/Diskominfo (default: drafts and publishes) and Kepala Daerah
 * (executive summary, negative filter, instructs the Comms Office or approves the draft).
 * Module contract (demos/registry.ts): default canvas + `missions` + `hotspot`.
 */
import { Suspense, lazy, startTransition, useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { BrowserFrame } from '../../demo-kit/frames'
import { Badge, Button, LoadingText, Tabs } from '../../demo-kit/ui'
import { replaceQuery, useShell, type Mission } from '../../demo-kit/shell'
import { isEvent } from '../../demo-kit/world'
import { getSession } from '../../demo-kit/world/session'
import type { DemoCanvasProps } from '../registry'
import Live from './Live'
import { requestDeepKeyword } from './model'
import { fill, useStr, type Strings } from './strings'
import { getRadarUi, liveOffered, probeRadar, setRadarUi, subscribeRadarUi, type RadarUi } from './live/probe'
import './radar-isu.css'
import './live/badge.css'

const loadDeep = () => import('./Deep')
const loadReport = () => import('./Report')
const Deep = lazy(loadDeep)
const Report = lazy(loadReport)
/* Tahap 12: the live screens (client, store, panels) load only when the visitor opens the live data */
const loadLiveView = () => import('./live/LiveView')
const LiveView = lazy(loadLiveView)
const warmLive = () => void loadLiveView().catch(() => undefined)
const stopLiveData = () => {
  setRadarUi({ active: false, updatedAt: null })
  void import('./live/index').then((m) => m.stopLive(null), () => undefined)
}
/** fetch the secondary tabs when the visitor reaches for the tab bar (hover / focus), so the switch is instant */
let prefetched = false
const prefetchTabs = () => {
  if (prefetched) return
  prefetched = true
  void loadDeep().catch(() => (prefetched = false))
  void loadReport().catch(() => (prefetched = false))
}

type TabId = 'live' | 'deep' | 'report'
const TAB_PARAM: Record<TabId, string | null> = {
  live: null,
  deep: 'analisis',
  report: 'laporan',
}

/** phones (< 480 px): short tab labels, so "Laporan" never ends up cut to "Lap" */
const NARROW = '(max-width: 479px)'
function useNarrowTabs(): boolean {
  const [n, setN] = useState(() => typeof window !== 'undefined' && window.matchMedia(NARROW).matches)
  useEffect(() => {
    const mq = window.matchMedia(NARROW)
    const on = () => setN(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return n
}

/** what the frame-bar badge says: the data THIS screen shows (spec §7.3), never more than it is */
function badgeOf(ui: RadarUi, tab: TabId, t: Strings, nowMs: number): { text: string; origin: 'sim' | 'live' | 'mock' } {
  if (!ui.active) return { text: t.dataSim, origin: 'sim' }
  if (tab !== 'live') return { text: t.dataSimTab, origin: 'sim' }
  if (ui.health?.mode === 'mock') return { text: t.dataMock, origin: 'mock' }
  const at = ui.updatedAt ? Date.parse(ui.updatedAt) : Number.NaN
  if (!Number.isFinite(at)) return { text: t.dataLiveWait, origin: 'live' }
  const min = Math.max(0, Math.floor((nowMs - at) / 60000))
  const h = Math.floor(min / 60)
  const text = min < 1 ? t.dataLiveNow : min === 1 ? t.dataLive1 : min < 60 ? fill(t.dataLive, { n: min }) : h === 1 ? t.dataLiveH1 : fill(t.dataLiveH, { n: h })
  return { text, origin: 'live' }
}

function readTab(): TabId {
  if (typeof window === 'undefined') return 'live'
  const v = new URLSearchParams(window.location.search).get('tab')
  return v === 'analisis' || v === 'analysis' || v === 'deep' ? 'deep' : v === 'laporan' || v === 'report' ? 'report' : 'live'
}

export default function RadarIsu({ product }: DemoCanvasProps) {
  const { t } = useStr()
  const shell = useShell()
  const [tab, setTab] = useState<TabId>(readTab)
  const narrow = useNarrowTabs()
  // Tahap 12: one cheap health probe after first paint (none on the Pages build); the live layer stays unloaded
  const radar = useSyncExternalStore(subscribeRadarUi, getRadarUi, getRadarUi)
  // never inside the guided tour (chapter 6 always runs on Simulasi, contract §4.2)
  useEffect(() => {
    if (getSession().scope !== 'tour') probeRadar()
  }, [])
  const offered = radar.active || liveOffered(radar.health)
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (!radar.active) return
    setNowMs(Date.now())
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [radar.active, radar.updatedAt])
  const badge = badgeOf(radar, tab, t, nowMs)
  // a transition keeps the tab bar responsive while the heavier view renders (INP)
  const change = useCallback((v: TabId) => {
    startTransition(() => setTab(v))
    replaceQuery({ tab: TAB_PARAM[v] })
  }, [])
  // an arrival from another product (?focus=<hoax, mention or story id ST-…>) belongs to the live monitor
  useEffect(() => {
    if (shell.focus && tab !== 'live') change('live')
    // a focus target is a simulated entity: show it on the simulated monitor
    if (shell.focus && getRadarUi().active) stopLiveData()
  }, [shell.focus]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggleLive = useCallback(() => {
    if (getRadarUi().active) return stopLiveData()
    setRadarUi({ active: true, notice: null, updatedAt: null })
    if (tab !== 'live') change('live')
  }, [tab, change])

  const onDeep = useCallback(
    (kw: string) => {
      requestDeepKeyword(kw)
      change('deep')
    },
    [change],
  )

  return (
    <div className="dk-ri" data-product={product}>
      {/* the fake address bar shows the real, shareable address (?tab=…), not a path that would 404 */}
      <BrowserFrame
        slug={`radar-isu${TAB_PARAM[tab] ? `?tab=${TAB_PARAM[tab]}` : ''}`}
        label={t.frame}
        className="dk-ri-frame"
        actions={
          <span className="dk-ri-db" data-testid="ri-data-badge" data-origin={badge.origin}>
            <Badge tone={badge.origin === 'sim' ? 'neutral' : 'accent'}>{badge.text}</Badge>
            {offered && (
              <Button size="sm" variant="ghost" icon={radar.active ? 'replay' : 'live'} onClick={toggleLive} onPointerEnter={warmLive} onFocus={warmLive} aria-pressed={radar.active} aria-label={radar.active ? t.liveClose : t.liveOpen} data-testid="ri-live-toggle">
                {narrow ? (radar.active ? t.liveCloseShort : t.liveOpenShort) : radar.active ? t.liveClose : t.liveOpen}
              </Button>
            )}
          </span>
        }
      >
        <div className="dk-ri-tabwrap" onPointerOver={prefetchTabs} onFocus={prefetchTabs}>
          <Tabs<TabId>
            label={t.tabsLabel}
            value={tab}
            onChange={change}
            className="dk-ri-tabs"
            items={[
              { id: 'live', label: narrow ? t.tabLiveShort : t.tabLive, icon: 'pulse' },
              { id: 'deep', label: narrow ? t.tabDeepShort : t.tabDeep, icon: 'search' },
              { id: 'report', label: narrow ? t.tabReportShort : t.tabReport, icon: 'doc' },
            ]}
          >
            <div className="dk-ri-body">
              {radar.notice && (
                <div className="dk-ri-lvnotice" role="status" data-testid="ri-live-notice" data-notice={radar.notice}>
                  <span>{radar.notice === 'sources' ? t.noticeSources : radar.notice === 'denied' ? t.noticeDenied : t.noticeDown}</span>
                  <Button size="sm" variant="quiet" onClick={() => setRadarUi({ notice: null })}>
                    {t.noticeClose}
                  </Button>
                </div>
              )}
              {tab === 'live' && radar.active ? (
                <Suspense fallback={<LoadingText>{t.loadingTab}</LoadingText>}>
                  <LiveView />
                </Suspense>
              ) : tab === 'live' ? (
                <Live onDeep={onDeep} focus={shell.focus} onFocusDone={shell.clearFocus} />
              ) : (
                <Suspense fallback={<LoadingText>{t.loadingTab}</LoadingText>}>{tab === 'deep' ? <Deep /> : <Report />}</Suspense>
              )}
            </div>
          </Tabs>
        </div>
      </BrowserFrame>
    </div>
  )
}

/** "Coba ini" (spec P4 Misi 1–4): the hoax first — it is what the "Mulai di sini" hotspot points at */
export const missions: readonly Mission[] = [
  {
    id: 'hoaks',
    label: { id: 'Tangani hoaks bendungan', en: 'Handle the dam hoax' },
    hint: {
      id: 'Picu skenario, lalu “Susun klarifikasi” dan ajukan untuk disetujui & terbit.',
      en: 'Trigger the scenario, then “Draft a clarification” and send it for approval & publishing.',
    },
    done: (e) => isEvent(e, 'clarification.published') && e.source === 'radar-isu',
  },
  {
    id: 'topik',
    label: {
      id: 'Buka klaster topik terbesar',
      en: 'Open the biggest topic cluster',
    },
    hint: {
      id: 'Klik atau ketuk gelembung terbesar di “Klaster topik 24 jam”.',
      en: 'Click or tap the biggest bubble in “Topic clusters, 24 h”.',
    },
  },
  {
    id: 'analisis',
    label: {
      id: 'Analisis Mendalam untuk 2 kata kunci',
      en: 'Deep Analysis for 2 keywords',
    },
    hint: {
      id: 'Tab Analisis Mendalam → “Jalankan analisis”.',
      en: 'Deep Analysis tab → “Run the analysis”.',
    },
  },
  {
    id: 'ekspor',
    label: { id: 'Ekspor laporan', en: 'Export the report' },
    hint: {
      id: 'Tab Laporan → Cetak/PDF, XLSX, atau JSON.',
      en: 'Report tab → Print/PDF, XLSX or JSON.',
    },
  },
]

/** the first thing to click: the hoax scenario (or, once it runs, the clarification) */
export const hotspot = {
  target: '[data-hotspot="radar-start"]',
  label: { id: 'Mulai di sini', en: 'Start here' },
  // under the trigger: never over the "connected products" chips above it
  placement: 'below' as const,
}

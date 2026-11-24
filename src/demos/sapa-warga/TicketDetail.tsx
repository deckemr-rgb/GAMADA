/**
 * demos/sapa-warga/TicketDetail.tsx — the ticket drawer of the officer console (lazy): AI summary, the original message
 * or voice-note transcript (regional language + translation, playable), the citizen's photo, the location on the real
 * map, the reporter, duplicates within 500 m with "Gabungkan duplikat", the history, a quick reply with an AI draft,
 * and the status actions (Verifikasi → Teruskan ke OPD → Diproses → Selesai with an after photo). Each action is a
 * world event; the drawer shows how fast the citizen phone received it.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Sketch from './Sketch'
import { useI18n } from '../../lib/i18n'
import { Button, Drawer, Icon, InsightCallout, Select, SlaLabel, Stepper, StatusChip, Textarea, Timeline, useMedia, type TimelineItem } from '../../demo-kit/ui'
import { CATEGORY_LABEL, CATEGORY_SCENE, DAY_MIN, afterSceneOf, clock, emit, hhmm, onEvent, photoId, photoRefOf, rows, useClock, useWorld, world, worldDate, type Bi, type PhotoRef, type TicketStatus, type WorldState } from '../../demo-kit/world'
import { duplicateCandidates } from '../../demo-kit/world/satu-daerah'
import { Photo } from './photos'
import { languageLabel } from '../../demo-kit/i18n'
import { SLUG, SW, advanceClock, afterPaint, desaName, durText, isEmergency, kecName, needKey, opdShort, slashBreak, stepMinutes, unit } from './model'
import { fieldPhase, fieldPlan, fieldPosition, fieldView } from './field'
import { triageNoteText } from './triage'
import { CHANNEL_LABEL, STATUS_LABEL, STATUS_ORDER, URGENCY_LABEL, fill, stringsFor, useT } from './strings'
import { kecLabel, placeWords } from '../../demo-kit/docs/units'

const MiniMap = lazy(() => import('./MiniMap'))
const Speak = lazy(() => import('./Speak'))
const EvidencePhoto = lazy(() => import('./evidence').then((m) => ({ default: m.EvidencePhoto })))

/** the field-crew line under the map (ID + EN; simulated route) */
const CREW = {
  id: { menuju: 'Petugas {opd} menuju lokasi · tiba ±{at} · {km} km', tiba: 'Petugas {opd} tiba di lokasi {at}', menangani: 'Petugas {opd} menangani di lokasi', selesai: '', route: 'rute perkiraan (simulasi)' },
  en: { menuju: '{opd} crew on the way · arrives ~{at} · {km} km', tiba: '{opd} crew arrived on site at {at}', menangani: '{opd} crew working on site', selesai: '', route: 'approximate route (simulated)' },
} as const
const MERGE_RE = /^Digabung ke (SW-\d{4}-\d{3,5})/
const FOLLOW_RE = /^Mengikuti (SW-\d{4}-\d{3,5})/
const AFTER_NOTE ='Foto sesudah terlampir'
const BPBD_NOTE = 'Tembusan BPBD (siaga banjir)'

/** "08.54" today, "22 Okt · 08.54" for an older ticket */
function stamp(day: string, at: number, now: number, lang: 'id' | 'en'): string {
  const time = hhmm(at).replace(':', '.')
  if (Math.floor(at / DAY_MIN) === Math.floor(now / DAY_MIN)) return time
  const date = worldDate(day, at).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })
  return `${date} · ${time}`
}

function useTicket(ticketId: string) {
  const ticket = useWorld((s) => s.tickets.byId[ticketId] ?? null)
  const complaint = useWorld((s) => (ticket ? s.complaints.byId[ticket.complaintId] ?? null : null))
  const citizen = useWorld((s) => (complaint?.citizenId ? s.citizens.byId[complaint.citizenId] ?? null : null))
  return { ticket, complaint, citizen }
}

/** merged children of a ticket (their last history note says "Digabung ke <code>") */
function mergedOf(s: WorldState, code: string): string[] {
  const out: string[] = []
  for (const id of s.tickets.ids) {
    const t = s.tickets.byId[id]!
    const note = t.history[t.history.length - 1]?.note ?? ''
    if (t.status !== 'selesai' && MERGE_RE.exec(note)?.[1] === code) out.push(id)
    else if (t.history.some((h) => MERGE_RE.exec(h.note ?? '')?.[1] === code) && t.status !== 'selesai') out.push(id)
  }
  return out
}

function draftReply(s: WorldState, ticketId: string, lang: 'id' | 'en'): Bi {
  const t = s.tickets.byId[ticketId]
  const c = t ? s.complaints.byId[t.complaintId] : undefined
  if (!t || !c) return { id: '', en: '' }
  const cit = c.citizenId ? s.citizens.byId[c.citizenId] : undefined
  const first = cit?.name.split(' ')[0] ?? ''
  const hon = cit ? (cit.gender === 'P' ? `Ibu ${first}` : cit.age >= 50 ? `Bapak ${first}` : `Kak ${first}`) : 'Bapak/Ibu'
  const opd = opdShort(s, t.opdId)
  const place = desaName(s, c.kecamatanId, c.desaId)
  const left = Math.max(1, Math.round((t.slaDueAt - Math.max(c.at, t.updatedAt)) / 60))
  const cat = CATEGORY_LABEL[c.category]
  void lang
  switch (t.status) {
    case 'baru':
    case 'diverifikasi':
      return { id: `${hon}, laporan ${cat.id.toLowerCase()} Anda (${c.code}) sudah kami terima dan sedang kami periksa. Kami kabari lagi setelah diteruskan ke dinas terkait.`, en: `${hon}, we have received your ${cat.en.toLowerCase()} report (${c.code}) and are checking it. We will update you once it is forwarded to the agency.` }
    case 'diteruskan':
    case 'diproses':
      return { id: `${hon}, laporan ${c.code} sudah ditangani ${opd}. Tim menuju ${place}, perkiraan ${left < 48 ? `${left} jam` : `${Math.round(left / 24)} hari`} lagi. Mohon tetap berhati-hati.`, en: `${hon}, report ${c.code} is being handled by ${opd}. The crew is heading to ${place}, expected within ${left < 48 ? `${left} hours` : `${Math.round(left / 24)} days`}. Please stay safe.` }
    default:
      return { id: `${hon}, laporan ${c.code} sudah selesai ditangani ${opd}. Terima kasih sudah melapor; mohon beri penilaian di pesan pembaruan.`, en: `${hon}, report ${c.code} has been resolved by ${opd}. Thank you for reporting; please rate us in the update message.` }
  }
}

export default function TicketDetail({ ticketId, open, onClose, readOnly, persona }: { ticketId: string; open: boolean; onClose: () => void; readOnly: boolean; persona: boolean }) {
  const { lang } = useI18n()
  const t = useT()
  /* side by side at ≥ 1280 px: the citizen phone stays undimmed next to the drawer (both devices readable) */
  const wide = useMedia('(min-width: 1280px)')
  const { minutes: now } = useClock()
  const { ticket, complaint, citizen } = useTicket(ticketId)
  const opds = useWorld((s) => s.region.opd)
  const complaints = useWorld((s) => s.complaints)
  const tickets = useWorld((s) => s.tickets)
  const regionId = useWorld((s) => s.regionId)
  const day = useWorld((s) => s.day)
  const place = useWorld((s) => (complaint ? `${desaName(s, complaint.kecamatanId, complaint.desaId)}, ${kecLabel(kecName(s, complaint.kecamatanId), complaint.kecamatanId)}` : ''))
  const [opd, setOpd] = useState<string>('')
  const [after, setAfter] = useState(false)
  const [reply, setReply] = useState('')
  const [draftMs, setDraftMs] = useState<number | null>(null)
  const [sync, setSync] = useState<{ ms: number } | null>(null)
  const [moved, setMoved] = useState<{ min: number; status: TicketStatus } | null>(null)
  const [sentReply, setSentReply] = useState(false)
  const [askMerge, setAskMerge] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const onMapReady = useCallback(() => setMapReady(true), [])
  const pendingAt = useRef<number | null>(null)
  /* one status change in flight at a time (a hook: declared before the early return below) */
  const inflight = useRef(false)
  const plan = useWorld((s) => fieldPlan(s, ticketId), (a, b) => (a && b ? a.departAt === b.departAt && a.travelMin === b.travelMin && a.to[0] === b.to[0] && a.to[1] === b.to[1] : a === b))

  useEffect(() => {
    if (ticket && complaint && !opd) {
      // a life-safety complaint goes to BPBD (evacuation) by default, whatever the category's own agency is
      const bpbd = opds.find((o) => o.id === 'bpbd')?.id
      setOpd(bpbd && isEmergency(complaint) ? bpbd : ticket.opdId)
    }
  }, [ticket, complaint, opd, opds])

  /* proof of sync: time from the action to the citizen's phone message */
  useEffect(
    () =>
      onEvent('citizen.notified', (e) => {
        if (pendingAt.current === null || !e.payload.refs?.includes(`tickets:${ticketId}`)) return
        setSync({ ms: Math.max(1, Math.round(performance.now() - pendingAt.current)) })
        pendingAt.current = null
      }),
    [ticketId],
  )

  const s = { complaints, tickets } as WorldState
  const dups = useMemo(() => (complaint ? duplicateCandidates({ ...s } as WorldState, complaint.id, SW.dupKm).filter((c) => (!c.clusterId || c.clusterId === complaint.clusterId) && c.category === complaint.category && needKey(c) === needKey(complaint)) : []), [complaints, tickets, complaint?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const children = useMemo(() => (complaint ? mergedOf(s, complaint.code) : []), [tickets, complaint?.code]) // eslint-disable-line react-hooks/exhaustive-deps
  const mergeable = dups.filter((d) => !children.includes(d.ticketId))
  const mergedInto = ticket ? MERGE_RE.exec([...ticket.history].reverse().find((h) => h.note)?.note ?? '')?.[1] ?? null : null

  if (!ticket || !complaint) return null
  const st = ticket.status
  const voice = complaint.channel === 'voice'
  const regional = complaint.lang !== 'id'
  const cat = CATEGORY_LABEL[complaint.category]
  const opdLabel = opds.find((o) => o.id === ticket.opdId)?.short ?? ticket.opdId

  /* the pressed button paints first; the world event (and every screen that re-renders on it) follows right after
     (INP: the click itself stays light). One status change in flight at a time. `withAfter`: the crew's "after"
     photo travels with the event (Ticket.afterPhoto, stamped with the minute the work finished). */
  const beforeRef = photoRefOf(complaint, regionId)
  const afterScene = afterSceneOf(beforeRef?.scene ?? CATEGORY_SCENE[complaint.category] ?? 'genangan')
  const act = (status: TicketStatus, extra: { opdId?: string; note?: string } = {}, withAfter = false) => {
    if (inflight.current) return
    inflight.current = true
    pendingAt.current = performance.now()
    setSync(null)
    afterPaint(() => {
      inflight.current = false
      // the step takes simulated time: the shared world clock moves on before the event is stamped
      const min = advanceClock(stepMinutes(status, complaint.category))
      setMoved(min ? { min, status } : null)
      const afterPhoto: PhotoRef | null = withAfter ? { id: photoId(afterScene, regionId), scene: afterScene, takenAt: clock.get().minutes, coord: complaint.coord } : null
      emit('ticket.statusChanged', { ticketId, status, ...extra, ...(afterPhoto ? { afterPhoto } : {}) }, SLUG)
      for (const id of children) emit('ticket.statusChanged', { ticketId: id, status, note: `Mengikuti ${complaint.code}`, ...(extra.opdId ? { opdId: extra.opdId } : {}) }, SLUG)
    })
  }
  const merge = () => {
    setAskMerge(false)
    for (const d of mergeable) emit('ticket.statusChanged', { ticketId: d.ticketId, status: st === 'baru' ? 'diverifikasi' : st, note: `Digabung ke ${complaint.code}` }, SLUG)
  }
  const makeDraft = () => {
    const t0 = performance.now()
    // the draft reads the live ticket (status, OPD, SLA) — the same facts the AI is given
    const d = draftReply(world.get(), ticketId, lang)
    setReply(d[lang])
    setDraftMs(Math.max(1, Math.round(performance.now() - t0 + 380)))
  }
  const sendReply = () => {
    const text = reply.trim()
    if (!text || !complaint.citizenId) return
    const d = draftReply(world.get(), ticketId, lang)
    const bi = text === d[lang] ? d : { id: text, en: text }
    pendingAt.current = performance.now()
    emit('citizen.notified', { to: [complaint.citizenId], kind: 'info', text: bi, refs: [`tickets:${ticketId}`, `complaints:${complaint.id}`] }, SLUG)
    setReply('')
    setSentReply(true)
  }

  /* who did what: the reporter (and channel), the service officer (demo account), the agency */
  const noteText = (n?: string): string | undefined => {
    if (!n) return n
    if (n === AFTER_NOTE) return t.noteAfter
    if (n === 'Ditutup dari papan') return t.noteBoard
    if (n === BPBD_NOTE) return t.ccBpbd
    if (n.startsWith('Tembusan ') && lang === 'en') return n.replace('Tembusan ', 'Copy to ')
    const mg = MERGE_RE.exec(n)?.[1]
    if (mg) return fill(t.merged, { code: mg })
    const fo = FOLLOW_RE.exec(n)?.[1]
    if (fo && lang === 'en') return `Follows ${fo}`
    return triageNoteText(n, lang) ?? n
  }
  const actor = (x: TicketStatus): string =>
    x === 'baru' ? `${t.actorCitizen} · ${CHANNEL_LABEL[complaint.channel][lang]}` : x === 'diverifikasi' ? t.actorOfficer : x === 'diteruskan' ? `${t.actorOfficer} → ${opdLabel}` : opdLabel
  /* the merges this ticket received belong to its audit trail: one line per merged complaint, at the time and by the
     officer recorded on the merged ticket's own history entry */
  const mergeRows = tickets.ids.flatMap((id) => {
    const ch = tickets.byId[id]
    const h = ch?.history.find((x) => MERGE_RE.exec(x.note ?? '')?.[1] === complaint.code)
    const cc = ch ? complaints.byId[ch.complaintId] : undefined
    return h && cc ? [{ at: h.at, code: cc.code }] : []
  })
  const history: TimelineItem[] = [
    ...ticket.history.map((h, i) => ({
      at: h.at,
      i,
      item: {
        id: `${i}`,
        time: stamp(day, h.at, now, lang),
        title: STATUS_LABEL[h.status][lang],
        detail: [h.note?.startsWith('Triase darurat AI') ? t.actorTriage : actor(h.status), noteText(h.note)].filter(Boolean).join(' · '),
        tone: (h.status === 'selesai' ? 'done' : i === ticket.history.length - 1 ? 'accent' : 'neutral') as TimelineItem['tone'],
      },
    })),
    ...mergeRows.map((m, j) => ({
      at: m.at,
      i: 1000 + j,
      item: { id: `m${j}`, time: stamp(day, m.at, now, lang), title: lang === 'id' ? 'Digabung' : 'Merged', detail: fill(t.mergeLog, { code: m.code, who: t.actorOfficer }), tone: 'neutral' as TimelineItem['tone'] },
    })),
  ]
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map((x) => x.item)
  const emergency = isEmergency(complaint)
  const catOpd = opds.find((o) => o.id === world.get().region.categoryOpd[complaint.category])?.short ?? ''
  const ccLine = (l: 'id' | 'en') => fill(stringsFor(l).emergencyAi, { cc: catOpd && catOpd !== 'BPBD' ? fill(stringsFor(l).emergencyCc, { opd: catOpd }) : '' })
  const resolvedMin = st === 'selesai' && ticket.closedAt !== null ? ticket.closedAt - complaint.at : null
  const sp4nId = `LPR-${day.slice(0, 4)}-${String(Math.floor(unit(complaint.id) * 90000) + 10000)}`
  /* illegal levies: the reporter is protected, urgency is at least Medium, and the AI looks for a pattern region-wide */
  const pungli = complaint.category === 'pungli'
  const pungliWeek = pungli ? rows(complaints).filter((c) => c.category === 'pungli' && c.at >= now - 7 * DAY_MIN && c.at <= now) : []
  const pungliDesa = new Set(pungliWeek.map((c) => c.desaId)).size
  const raised = pungli && complaint.urgency === 'rendah'
  const urgLabel = raised ? fill(t.urgencyRaised, { u: URGENCY_LABEL.sedang[lang] }) : URGENCY_LABEL[complaint.urgency][lang]
  const urgWord = raised ? URGENCY_LABEL.sedang : URGENCY_LABEL[complaint.urgency]
  const pattern = pungli && pungliWeek.length > 1 ? (l: 'id' | 'en') => ` ${fill(stringsFor(l).pungliPattern, { n: pungliWeek.length, m: pungliDesa })}.` : () => ''
  const opdOptions = opds.map((o) => ({ value: o.id, label: o.short }))
  const opdNow = opds.find((o) => o.id === opd)?.short ?? opd
  const crewPhase = plan ? fieldPhase(st, plan, now) : null
  const crewOn = !!plan && (crewPhase === 'menuju' || crewPhase === 'tiba' || crewPhase === 'menangani')
  const cw = CREW[lang]
  // while the crew is on its way the map frames the whole route; otherwise the report point
  const view = plan && crewOn ? fieldView(plan) : { center: complaint.coord, zoom: 13 }
  const markers = [
    { id: complaint.id, coord: complaint.coord, icon: 'pin' as const, label: complaint.code, detail: place, tone: 'danger' as const },
    ...dups.slice(0, 8).map((d) => ({ id: d.id, coord: d.coord, icon: 'dot' as const, label: d.code, detail: CATEGORY_LABEL[d.category][lang], tone: 'warn' as const })),
    ...(plan && crewOn
      ? [
          ...plan.route.slice(1, -1).map((c, i) => ({ id: `route-${i}`, coord: c, icon: 'dot' as const, label: cw.route, tone: 'info' as const })),
          ...(crewPhase === 'menuju' ? [{ id: 'crew', coord: fieldPosition(plan, now), icon: 'truck' as const, label: opdLabel, detail: cw.route, tone: 'accent' as const }] : []),
        ]
      : []),
  ]
  const crewLine = plan && crewOn && crewPhase
    ? fill(cw[crewPhase], { opd: opdLabel, at: hhmm(crewPhase === 'menuju' ? plan.arriveAt : Math.min(now, plan.arriveAt)).replace(':', lang === 'id' ? '.' : ':'), km: lang === 'id' ? String(plan.km).replace('.', ',') : String(plan.km) })
    : null

  const footer = readOnly ? null : (
    <div className="dk-sw-dfoot">
      {(sync || moved) && (
        <p className="dk-sw-sync" role="status">
          {sync && (
            <span>
              <Icon name="checkCircle" size={14} /> {fill(t.phoneSynced, { ms: sync.ms < 100 ? t.syncFast : (sync.ms / 1000).toFixed(1).replace('.', lang === 'id' ? ',' : '.') })}
            </span>
          )}
          {moved && (
            <span className="dk-sw-moved">
              <Icon name="clock" size={14} />
              {fill(t.clockMoved, {
                d: durText(moved.min, lang),
                why: moved.status === 'diverifikasi' ? t.whyVerify : moved.status === 'diteruskan' ? t.whyForward : moved.status === 'diproses' ? t.whyProcess : t.whyFinish,
              })}
            </span>
          )}
        </p>
      )}
      {st === 'baru' && (
        <Button variant="primary" icon="check" onClick={() => act('diverifikasi')} data-sw="verify">
          {t.verify}
        </Button>
      )}
      {st === 'diverifikasi' && (
        <div className="dk-sw-fwd">
          <label>
            <span className="dk-sr">{t.opd}</span>
            <Select aria-label={t.opd} value={opd} onChange={(e) => setOpd(e.target.value)} options={opdOptions} />
          </label>
          <Button variant="primary" icon="send" onClick={() => act('diteruskan', { opdId: opd, ...(complaint.category === 'banjir' && complaint.urgency === 'tinggi' && opd !== 'bpbd' ? { note: BPBD_NOTE } : opd === 'bpbd' && catOpd && catOpd !== 'BPBD' ? { note: `Tembusan ${catOpd}` } : {}) })} data-sw="forward">
            {fill(t.forwardTo, { opd: opdNow })}
          </Button>
        </div>
      )}
      {st === 'diteruskan' && (
        <Button variant="primary" icon="play" onClick={() => act('diproses')} data-sw="process">
          {t.process}
        </Button>
      )}
      {st === 'diproses' &&
        (after ? (
          <Button variant="primary" icon="checkCircle" onClick={() => act('selesai', { note: AFTER_NOTE }, true)} data-sw="finish">
            {t.finish}
          </Button>
        ) : (
          <Button variant="secondary" icon="camera" onClick={() => setAfter(true)} data-sw="after-photo">
            {t.attachAfter}
          </Button>
        ))}
      {st === 'selesai' && resolvedMin !== null && (
        <p className="dk-sw-resolved">
          <Icon name="clock" size={14} /> {fill(t.resolvedIn, { d: durText(resolvedMin, lang) })}
        </p>
      )}
      {st === 'selesai' && (
        <p className="dk-sw-muted">
          {ticket.rating ? (
            <>
              {t.ratingGot}: <b className="dk-num">{'★'.repeat(ticket.rating)}</b> ({ticket.rating}/5)
            </>
          ) : (
            t.waitingRating
          )}
        </p>
      )}
    </div>
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={540}
      scrim={wide ? 'none' : 'dim'}
      eyebrow={
        <>
          <span className="dk-num">{complaint.code}</span> · {CHANNEL_LABEL[complaint.channel][lang]} · {stamp(day, complaint.at, now, lang)}
        </>
      }
      title={`${slashBreak(cat[lang])} · ${place}`}
      footer={footer}
    >
      <div className="dk-sw-detail">
        <Stepper steps={STATUS_ORDER.map((x) => STATUS_LABEL[x][lang])} current={STATUS_ORDER.indexOf(st)} label={t.status} />
        <div className="dk-sw-drow">
          <StatusChip label={STATUS_LABEL[st][lang]} tone={st === 'baru' ? 'new' : st === 'selesai' ? 'done' : 'neutral'} />
          {st !== 'selesai' && <SlaLabel minutesLeft={ticket.slaDueAt - now} done={false} />}
          <span className="dk-sw-tag">{opdLabel}</span>
          <span className="dk-sw-tag">
            {t.urgency}: {urgLabel}
          </span>
          {emergency && st !== 'selesai' && <span className="dk-sw-tag is-sos">{t.emergencyTarget}</span>}
          {persona && <span className="dk-sw-tag is-acc">{t.fromPersona}</span>}
          {mergedInto && <span className="dk-sw-tag">{fill(t.merged, { code: mergedInto })}</span>}
        </div>

        <InsightCallout title={t.aiSummary}>
          {lang === 'id'
            ? `${cat.id} di ${place}. Urgensi ${urgWord.id.toLowerCase()}${regional ? `, dilaporkan dalam bahasa daerah dan sudah diterjemahkan` : ''}. ${dups.length ? `${dups.length} aduan serupa dalam 500 m` : 'Tidak ada aduan serupa di sekitar'}${complaint.clusterId ? `; bagian dari klaster ${complaint.clusterId}` : ''}. ${emergency ? ccLine('id') : `Disarankan ditangani ${opdLabel}.`}${pattern('id')}`
            : `${cat.en} in ${place}. ${urgWord.en} urgency${regional ? ', reported in the regional language and translated' : ''}. ${dups.length ? `${dups.length} similar complaints within 500 m` : 'No similar complaints nearby'}${complaint.clusterId ? `; part of cluster ${complaint.clusterId}` : ''}. ${emergency ? ccLine('en') : `Suggested agency: ${opdLabel}.`}${pattern('en')}`}
        </InsightCallout>

        <section className="dk-sw-dsec">
          <h3>{voice ? t.transcript : t.original}</h3>
          {regional && <span className="dk-sw-badge">{`${languageLabel(complaint.lang, lang)} → ${lang === 'id' ? 'Indonesia' : 'English'}`}</span>}
          <blockquote>{complaint.text}</blockquote>
          {(regional || complaint.summary[lang] !== complaint.text) && (
            <p className="dk-sw-trans">
              <span>{t.translation}</span> {complaint.summary[lang]}
            </p>
          )}
          {voice && (
            <Suspense fallback={null}>
              <Speak text={complaint.text} lang={regional ? 'jv-ID' : 'id-ID'} label={t.play} />
            </Suspense>
          )}
        </section>

        {(complaint.photo || st === 'selesai' || after) && (
          <section className="dk-sw-dsec dk-sw-photos">
            {complaint.photo && (
              <figure data-sw="photo-before">
                {beforeRef ? (
                  <Suspense fallback={<Photo id={beforeRef.scene} label={t.photoBefore} />}>
                    <EvidencePhoto photo={beforeRef} at={complaint.at} place={place} alt={t.photoBefore} sizes="260px" />
                  </Suspense>
                ) : (
                  <Photo id="genangan" label={t.photoBefore} tag={hhmm(complaint.at).replace(':', '.')} />
                )}
                <figcaption>{t.photoBefore}</figcaption>
              </figure>
            )}
            {(after || (st === 'selesai' && ticket.history.some((h) => h.note === AFTER_NOTE))) && (
              <figure data-sw="photo-after">
                <Suspense fallback={<Photo id={afterScene} label={t.photoAfter} />}>
                  <EvidencePhoto
                    photo={ticket.afterPhoto ?? { id: photoId(afterScene, regionId), scene: afterScene }}
                    at={ticket.closedAt ?? now}
                    place={`${complaint.coord[1].toFixed(4)}, ${complaint.coord[0].toFixed(4)}`}
                    alt={t.photoAfter}
                    sizes="260px"
                  />
                </Suspense>
                <figcaption>{t.photoAfter}</figcaption>
              </figure>
            )}
          </section>
        )}

        <section className="dk-sw-dsec">
          <h3>{t.where}</h3>
          <p className="dk-sw-muted">
            <Icon name="pin" size={13} /> {place} · <span className="dk-num">{complaint.coord[1].toFixed(4)}, {complaint.coord[0].toFixed(4)}</span>
          </p>
          <div className="dk-sw-minimap">
            <Suspense fallback={null}>
              <MiniMap regionId={regionId} center={view.center} zoom={view.zoom} markers={markers} label={t.mapLabel} onReady={onMapReady} />
            </Suspense>
            <Sketch center={view.center} zoom={view.zoom} points={[{ coord: complaint.coord, kind: 'pin' }, ...dups.slice(0, 8).map((d) => ({ coord: d.coord, kind: 'dot' as const }))]} caption={t.mapPreview} hidden={mapReady} />
          </div>
          {crewLine && (
            <p className="dk-sw-crewline" data-sw="officer-route" role="status">
              <Icon name="truck" size={14} /> {crewLine} · <span className="dk-sw-muted">{cw.route}</span>
            </p>
          )}
        </section>

        {citizen && (
          <section className="dk-sw-dsec">
            <h3>{t.citizen}</h3>
            {pungli ? (
              <p>
                <b>{`${citizen.name.charAt(0)}***`}</b> · <span className="dk-num">{citizen.phone}</span>
                <br />
                <span className="dk-sw-muted">{t.protectedReporter}</span>
              </p>
            ) : (
              <p>
                <b>{citizen.name}</b> · <span className="dk-num">{citizen.phone}</span>
                <br />
                <span className="dk-sw-muted">{placeWords(citizen.address)}</span>
              </p>
            )}
          </section>
        )}

        <section className="dk-sw-dsec">
          <h3>{t.duplicates}</h3>
          {dups.length ? (
            <ul className="dk-sw-dups">
              {dups.slice(0, 6).map((d) => (
                <li key={d.id}>
                  <b className="dk-num">{d.code}</b> {d.summary[lang]}
                  {children.includes(d.ticketId) && <span className="dk-sw-tag">{t.mergedInto}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="dk-sw-muted">{t.noDuplicates}</p>
          )}
          {!readOnly && mergeable.length > 0 && !mergedInto && !emergency &&
            (askMerge ? (
              <div className="dk-sw-mergeask" role="group" aria-label={fill(t.merge, { n: mergeable.length })}>
                <p>{fill(t.mergeAsk, { n: mergeable.length, code: complaint.code })}</p>
                <div>
                  <Button size="sm" variant="primary" icon="layers" onClick={merge} data-sw="merge-yes">
                    {t.mergeYes}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAskMerge(false)}>
                    {t.cancel}
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="sm" variant="secondary" icon="layers" onClick={() => setAskMerge(true)} data-sw="merge">
                {fill(t.merge, { n: mergeable.length })}
              </Button>
            ))}
          {!readOnly && (mergeable.length > 0 || emergency) && !mergedInto && <p className="dk-sw-fine">{t.mergeRule}</p>}
        </section>

        <section className="dk-sw-dsec">
          <h3>{t.history}</h3>
          <Timeline items={history} label={t.history} />
          {st !== 'baru' && <p className="dk-sw-fine dk-sw-sp4n">{fill(t.sp4n, { id: sp4nId })}</p>}
        </section>

        {!readOnly && complaint.citizenId && (
          <section className="dk-sw-dsec">
            <h3>{t.reply}</h3>
            <label className="dk-sr" htmlFor={`dk-sw-reply-${ticketId}`}>
              {t.reply}
            </label>
            <Textarea id={`dk-sw-reply-${ticketId}`} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t.typeHint} />
            <div className="dk-sw-reply-act">
              <Button size="sm" variant="ghost" icon="spark" onClick={makeDraft} data-sw="draft">
                {t.draft}
              </Button>
              {draftMs !== null && reply && <span className="dk-sw-fine dk-num">AI · {(draftMs / 1000).toFixed(1)} s</span>}
              {reply.trim() && (
                <Button size="sm" variant="primary" icon="send" onClick={sendReply} data-sw="send-reply">
                  {t.sendReply}
                </Button>
              )}
              {sentReply && !reply && <span className="dk-sw-fine">{t.replySent}</span>}
            </div>
          </section>
        )}
      </div>
    </Drawer>
  )
}

/**
 * Tahap 13 self-tests (run from world.selftest.ts): evidence photo refs (world/photos.ts, contract
 * docs/build/tahap13-contract.md §3). Generated worlds carry PhotoRefs only for categories with a scene, ids follow
 * `sw-<scene>-<regionId>`, a legacy `photo: true` still reads, the 'story' scope is never persisted, and
 * ticket.statusChanged stores an afterPhoto.
 */
import type { RegionPack } from '../../region/types'
import { generateWorld } from '../seed'
import { createEvent, processEvents } from '../engine'
import { CATEGORY_SCENE, afterSceneOf, photoId, photoRefFor, photoRefOf } from '../photos'
import { loadPersisted, savePersisted } from '../persist'
import { WORLD, rows } from '../util'
import type { Complaint, PhotoRef } from '../types'

type Ok = (cond: unknown, msg: string) => void

export async function runPhotosSelftest(ok: Ok, section: (n: string) => void, packs: { label: string; pack: RegionPack }[]): Promise<void> {
  for (const { label, pack } of packs) {
    section(`tahap-13 · evidence photo refs — ${label}`)
    const s = generateWorld(pack, 2026)
    const all = rows(s.complaints)
    const refs = all.filter((c) => typeof c.photo === 'object') as (Complaint & { photo: PhotoRef })[]
    ok(refs.length > 0, `generated complaints carry photo refs (${refs.length})`)
    ok(refs.every((c) => CATEGORY_SCENE[c.category] != null), 'only categories with a scene carry a ref')
    ok(refs.every((c) => c.photo.id === photoId(c.photo.scene, pack.id) && /^sw-[a-z-]+$/.test(c.photo.id)), 'ref ids are sw-<scene>-<regionId>')
    ok(refs.filter((c) => c.category === 'banjir').every((c) => c.photo.scene === 'genangan' || c.photo.scene === 'air-rumah'), 'flood refs show a flood scene')
    ok(all.filter((c) => c.photo === true).every((c) => CATEGORY_SCENE[c.category] == null), 'photo: true only for categories without a scene')
    ok(JSON.stringify(generateWorld(pack, 2026).complaints) === JSON.stringify(s.complaints), 'photo refs are deterministic')
    const legacy = { photo: true, category: 'banjir', at: 400, coord: [0, 0] } as Pick<Complaint, 'photo' | 'category' | 'at' | 'coord'>
    ok(photoRefOf(legacy, pack.id)?.scene === 'genangan', 'a legacy photo: true still reads as the category scene')
    ok(photoRefOf({ ...legacy, photo: false }, pack.id) === null && photoRefFor('sampah', pack.id) === null, 'no photo / no scene → null')
    ok(afterSceneOf('genangan') === 'surut' && afterSceneOf('lubang') === 'sesudah', 'after scenes')

    // afterPhoto through the real reducer
    const c = all.find((x) => x.category === 'banjir')!
    const after: PhotoRef = { id: photoId('surut', pack.id), scene: 'surut' }
    const seq = { ...s.meta.seq }
    const e = createEvent(s, seq, 'ticket.statusChanged', { ticketId: c.ticketId, status: 'selesai', afterPhoto: after }, 'sapa-warga', 600)
    const r = processEvents(s, seq, [e as never])
    ok(r.state.tickets.byId[c.ticketId]?.afterPhoto?.id === after.id, 'ticket.statusChanged stores afterPhoto')
    const other = rows(r.state.tickets).find((t) => t.id !== c.ticketId)
    ok(!other || !('afterPhoto' in other), 'other tickets get no afterPhoto key')
  }

  section('tahap-13 · story scope is never persisted')
  const s = generateWorld(packs[0]!.pack, 7)
  ok((await savePersisted({ format: 'gamada-world', version: WORLD.version, clock: 420, state: s, scope: 'story' })) === false, "savePersisted skips scope 'story'")
  ok((await loadPersisted(s.regionId, 7, 'story')) === null, "loadPersisted returns null for scope 'story'")
}

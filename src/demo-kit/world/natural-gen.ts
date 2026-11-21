/**
 * world/natural-gen.ts — the natural-event GENERATOR (see natural.ts): naturalEventsAt(state, minute), pure and
 * deterministic. Loaded by natural.ts the first time the running clock crosses a minute.
 */
import type { ProductSlug } from '../../content/products'
import type { AnyFollowUp, ComplaintCategory, EventType, FollowUp, Product, WorldState } from './types'
import { COMPLAINT_TEXT, COMPLAINT_WEIGHTS, MEDIA_OUTLETS, MENTION_TEXT, SOCIAL_HANDLES, fillComplaint, fromComplaintTemplate, mentionText } from './texts'
import { HOAX_OFFSETS, hoaxDam, hoaxPost } from './scenario-texts'
import { hashString, makeRng, type Rng } from './prng'
import { NATURAL, naturalBoost } from './natural'
import { DAY_MIN, HOUR_RHYTHM, WORLD, clamp, offsetKm, round, rows } from './util'
import { photoRefFor } from './photos'

/**
 * Natural events are background noise: nobody pressed anything, so they are emitted with source 'clock' (the shell
 * then never announces their cross-product follow-ups as "this product triggered …"). `origin` keeps the product
 * whose domain the event belongs to, for the audit trail.
 */
const fu = <K extends EventType>(type: K, payload: FollowUp<K>['payload'], origin: ProductSlug): AnyFollowUp => ({ type, payload, source: 'clock', origin }) as AnyFollowUp

function shopSale(r: Rng, s: WorldState, outletId: string, toko: boolean): AnyFollowUp | null {
  const pairs: [Product, number][] = []
  for (const id of s.stock.ids) {
    const st = s.stock.byId[id]
    if (!st || st.outletId !== outletId || st.onHand <= 0) continue
    const p = s.products.byId[st.productId]
    if (!p || p.tags.includes('bahan')) continue
    pairs.push([p, Math.max(1, st.baseDaily * st.factor * p.price)])
  }
  if (!pairs.length) return null
  const avgTicket = toko ? 320_000 : 21_000
  const items: { productId: string; qty: number; price: number }[] = []
  for (let l = 0, n = r.int(1, 3); l < n; l++) {
    const p = r.weighted(pairs)
    if (items.some((x) => x.productId === p.id)) continue
    const onHand = s.stock.byId[p.id]?.onHand ?? 0
    const qty = Math.min(onHand, Math.max(1, Math.round((avgTicket / 2 / p.price) * r.float(0.5, 1.5))))
    if (qty > 0) items.push({ productId: p.id, qty, price: p.price })
  }
  if (!items.length) return null
  return fu('sale.created', { outletId, items, payment: r.weighted([['tunai', 50], ['qris', 40], ['transfer', 10]] as const) }, 'toko-autopilot')
}

/** the natural events for one world minute (pure) */
export function naturalEventsAt(s: WorldState, minute: number): AnyFollowUp[] {
  if (!s.regionId) return []
  const r = makeRng(hashString(`${s.seed}|${s.regionId}|natural|${minute}`))
  const h = Math.floor((((minute % DAY_MIN) + DAY_MIN) % DAY_MIN) / 60)
  const rhythm = HOUR_RHYTHM[h] ?? 0.2
  const out: AnyFollowUp[] = []
  const activeFlood = rows(s.alerts).filter((a) => a.status === 'aktif' && a.kind === 'banjir')
  const floodZone = new Set(activeFlood.flatMap((a) => a.kecamatanIds))

  // complaints
  // the working morning (07–11) is the busiest for reports; one report always lands at 07:02 so something arrives
  // in the first seconds of a running demo
  const morning = h >= 7 && h < 11 ? 2 : 1
  if ((r.chance(NATURAL.complaint * rhythm * morning) || minute === WORLD.clockStart + 2) && s.citizens.ids.length) {
    const c = s.citizens.byId[r.pick(s.citizens.ids)]!
    let category: ComplaintCategory = r.weighted(COMPLAINT_WEIGHTS)
    if (floodZone.has(c.kecamatanId) && r.chance(1 - 1 / NATURAL.floodBoost)) category = 'banjir'
    const desa = s.region.kecamatan.find((k) => k.id === c.kecamatanId)?.desa.find((d) => d.id === c.desaId)?.name ?? ''
    // a variant not used in this category during the last 30 days; when every one was used, one of the least
    // recently used (never the template of a report an hour ago, e.g. two "Gerobak sampah RT …" in a row)
    const pool = COMPLAINT_TEXT[category]
    const recent = rows(s.complaints).filter((x) => x.category === category && x.at > minute - 30 * DAY_MIN && x.at <= minute)
    const lastUse = pool.map((t) => recent.reduce((m, x) => (x.at > m && fromComplaintTemplate(t, x.text) ? x.at : m), -Infinity))
    const fresh = pool.filter((_, i) => lastUse[i] === -Infinity)
    const oldest = pool.map((t, i) => ({ t, at: lastUse[i]! })).sort((a, b) => a.at - b.at).slice(0, Math.max(1, Math.ceil(pool.length / 3))).map((x) => x.t)
    const t = r.pick(fresh.length ? fresh : oldest)
    const filled = fillComplaint(t, desa, makeRng(hashString(`${s.seed}|natural-detail|${minute}`)))
    const u = category === 'banjir' ? 'tinggi' : r.weighted([['rendah', 35], ['sedang', 50], ['tinggi', 15]] as const)
    // the draw order of the rng stays as before Tahap 13 (urgency, channel, coord, photo)
    const channel = r.weighted([['wa', 55], ['web', 20], ['telepon', 10], ['voice', 15]] as const)
    const at = offsetKm(c.coord, r.float(-0.3, 0.3), r.float(-0.3, 0.3))
    out.push(fu('complaint.created', {
      citizenId: c.id, category, channel, text: filled.id, lang: 'id',
      summary: filled, kecamatanId: c.kecamatanId, desaId: c.desaId, coord: at,
      urgency: category === 'pungli' && u === 'rendah' ? 'sedang' : u, photo: r.chance(0.4) && (photoRefFor(category, s.regionId, minute, { takenAt: minute, coord: at }) ?? true),
    }, 'sapa-warga'))
  }

  // shop sales (the scenario business's outlets, only while open)
  for (const id of s.outlets.ids) {
    const o = s.outlets.byId[id]
    if (!o || o.businessId !== s.meta.shopId) continue
    const tod = ((minute % DAY_MIN) + DAY_MIN) % DAY_MIN
    if (tod < o.opensAt || tod >= o.closesAt) continue
    // ×3 while a shop demo is open (setNaturalBoost), opening hours 07–17 only
    if (!r.chance((o.kind === 'toko' ? NATURAL.saleToko : NATURAL.saleFnb) * rhythm * (h >= 7 && h < 17 ? naturalBoost('sale') : 1))) continue
    const sale = shopSale(r, s, o.id, o.kind === 'toko')
    if (sale) out.push(sale)
  }

  // mentions
  if ((r.chance(NATURAL.mention * rhythm) || minute === WORLD.clockStart + 4) && s.region.kecamatan.length) {
    const pool = floodZone.size && r.chance(0.5) ? MENTION_TEXT.filter((m) => m.topic === 'banjir') : MENTION_TEXT
    const tpl = r.pick(pool)
    const k = floodZone.size && tpl.topic === 'banjir' ? s.region.kecamatan.find((x) => floodZone.has(x.id)) ?? r.pick(s.region.kecamatan) : r.pick(s.region.kecamatan)
    const kind = r.weighted([['berita', 35], ['sosmed', 55], ['forum', 10]] as const)
    const score = clamp(round(tpl.s + r.normal(0, 0.15), 2), -1, 1)
    const fill = (x: string) => x.replace('{k}', k.name).replace('{r}', s.region.shortName)
    out.push(fu('mention.created', {
      outlet: kind === 'berita' ? r.pick(MEDIA_OUTLETS) : kind === 'sosmed' ? r.pick(SOCIAL_HANDLES) : 'Forum Warga', kind, author: kind === 'berita' ? 'Redaksi' : r.pick(SOCIAL_HANDLES),
      text: { id: fill(mentionText(tpl, minute).id), en: fill(mentionText(tpl, minute).en) }, sentiment: score < -0.2 ? 'negatif' : score > 0.2 ? 'positif' : 'netral', score, topic: tpl.topic,
      reach: Math.round(Math.exp(r.normal(kind === 'berita' ? 8 : 6.5, 1))),
    }, 'radar-isu'))
  }

  // the false narrative of the day (Radar Isu, spec P4 step 2): one post per scheduled minute from 10:00, unless the
  // scenario was already started by hand ("Picu skenario"); the spread stops once the hoax is clarified
  const rumor = s.meta.facts?.hoax.rumor
  // a post that is due (its offset ≤ this minute) but missing is caught up one per minute, so a clock that lands
  // exactly on 10:00 (or a replayed jump) still starts the burst
  const step = minute - WORLD.hoaxAt
  const due = step >= 0 && step < 30 ? HOAX_OFFSETS.filter((o) => o <= step).length : 0
  if (rumor && due > 0) {
    const posts = rows(s.mentions).filter((m) => m.rumor === rumor)
    const ours = posts.filter((m) => m.at >= WORLD.hoaxAt && m.at < WORLD.hoaxAt + 30).length
    const i = ours
    if (posts.length === ours && ours < due && !rows(s.hoaxAlerts).some((h) => h.rumor === rumor && h.status === 'diklarifikasi')) {
      const k = s.region.kecamatan.find((x) => x.id === s.region.floodKecamatanIds[0])?.name ?? s.region.shortName
      out.push(fu('mention.created', hoaxPost(i, WORLD.hoaxAt, hoaxDam(s.meta.facts.hoax), k, rumor), 'radar-isu'))
    }
  }

  // price moves (small; chilli drifts up while a flood alert is active)
  if (r.chance(NATURAL.price * rhythm) && s.prices.ids.length) {
    const p = s.prices.byId[r.pick(s.prices.ids)]!
    const up = floodZone.size && /cabai|beras/i.test(p.commodityId) ? 0.006 : 0
    const step = p.price >= 20_000 ? 500 : 100
    const vol = /cabai|bawang/i.test(p.commodityId) ? 0.015 : 0.006
    let next = Math.max(step, Math.round((p.price * (1 + up + r.normal(0, vol))) / step) * step)
    if (next === p.price) next = p.price + (up > 0 || r.chance(0.5) ? step : -step)
    if (next > 0) out.push(fu('price.updated', { marketId: p.marketId, commodityId: p.commodityId, price: next }, 'sinyal-pasar'))
  }
  return out
}

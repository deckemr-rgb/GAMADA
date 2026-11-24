/**
 * meja-pimpinan/terms.ts — Tahap 14: the unit word in front of a place name in the LAZY parts (chat, instruction
 * ideas), read from the running pack through region/gov.ts: "Kec. Kalitidu" · "Kapanewon Cangkringan" ·
 * "Kemantren Jetis"; "Desa Ngujo" · "Kalurahan Glagaharjo" · "Kelurahan Terban". Not imported by the first screen.
 */
import { currentRegion } from '../../demo-kit/world'
import { desaWord, kecamatanWord } from '../../demo-kit/region/gov'

/** ID prefix of a kecamatan-level unit (by id or name): "Kec." where it is a kecamatan, else the local word */
export function kecPre(idOrName: string): string {
  const p = currentRegion()
  if (!p) return 'Kec.'
  const k = p.kecamatan.find((x) => x.id === idOrName || x.name === idOrName)
  const w = kecamatanWord(p, k?.id).id
  return w === 'Kecamatan' ? 'Kec.' : w
}

/** ID prefix of a desa-level unit: Desa · Kalurahan · Kelurahan */
export function desaPre(kecamatanId: string, desaId: string): string {
  const p = currentRegion()
  const d = p?.kecamatan.find((x) => x.id === kecamatanId)?.desa.find((x) => x.id === desaId)
  return p && d ? desaWord(p, kecamatanId, d.kind).id : 'Desa'
}

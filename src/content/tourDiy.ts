/**
 * tourDiy.ts — Tahap 14: the site card of the second tour (only /ekosistem imports it, so no other page and not the
 * home bundle carries these words).
 */
import type { Bi } from './products'
import type { KnownRegionId } from '../demo-kit/region/loader'

/**
 * The second tour (spec §9.3, decision #41), "Satu Hari di DIY" (/tur?region=diy, own narration and chapter
 * titles in src/demo-kit/tour/narration.diy.*). Never the default: the site shows it as its own card (/ekosistem).
 */
export const TOUR_DIY = {
  regionId: 'diy' satisfies KnownRegionId,
  to: '/tur?region=diy',
  title: { id: 'Tur baru: Satu Hari di DIY', en: 'New tour: A Day in DIY' },
  lead: {
    id: 'Tingkat provinsi, lima kabupaten/kota. Hujan lebat di lereng Merapi, peringatan lahar dingin, laporan foto warga bantaran Kali Code, hoaks "Waduk Sermo jebol" yang dibantah, dampak ke Pasar Beringharjo dan UMKM, lalu ringkasan dikirim ke meja Gubernur. Semua simulasi.',
    en: 'Province level, four regencies and the city. Heavy rain on the slopes of Merapi, cold lahar warnings, photo reports from the Kali Code riverbank, a rebutted "Sermo reservoir burst" hoax, the impact on Pasar Beringharjo and small businesses, then a summary sent to the Governor’s desk. All simulated.',
  } satisfies Bi,
  cta: { id: 'Mulai tur DIY', en: 'Start the DIY tour' } satisfies Bi,
} as const

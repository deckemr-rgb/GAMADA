/**
 * site.ts — the ONE place for contact details, numbers and external URLs.
 *
 * Every value marked `TODO` is a placeholder that still has to be confirmed by GAMADA.
 * Nothing here is invented as fact: empty strings hide or neutralise the matching UI
 * (e.g. an empty WhatsApp number opens WhatsApp's own contact picker with the prefilled text).
 */

export const SITE = {
  name: 'GAMADA',
  /** TODO: nama badan usaha resmi (mis. "PT ..."), dipakai di JSON-LD dan copyright. */
  legalName: 'GAMADA',
  /** URL publik saat ini. Ganti setelah domain GAMADA dikonfirmasi. */
  url: 'https://deckemr-rgb.github.io/GAMADA',
  /** TODO: email kontak asli. Kosong = baris email disembunyikan. */
  email: '',
  /** TODO: nomor WhatsApp format internasional tanpa "+" / spasi, mis. "62812xxxxxxx". */
  whatsapp: '',
  /** TODO: URL profil GitHub. Kosong = link disembunyikan. */
  github: '',
  location: 'Indonesia',
  /** Baris "bagian dari ekosistem …" di bawah footer. TODO: isi nama + URL induk, kosong = disembunyikan. */
  ecosystem: { name: '', href: '' },
  /** Tahun berdiri untuk copyright (TODO bila perlu rentang). */
  since: 2026,
  /**
   * Angka yang tidak bisa diturunkan dari isi repo. Hitungan produk, ekosistem, demo, peran dan wilayah
   * diturunkan dari content/ecoNav.ts (SITE_COUNTS, DEMO_COUNT), bukan ditulis di sini.
   */
  stats: {
    responseHours: 24,
  },
} as const

/** wa.me link with prefilled text. Without a number WhatsApp opens its contact picker. */
export function waLink(text: string): string {
  const num = SITE.whatsapp.replace(/\D/g, '')
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
}

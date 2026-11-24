/**
 * Simulated statistics and base prices for the Daerah Istimewa Yogyakarta (provinsi) region pack (owner decision
 * 2026-11-17: every number in the demos is a simulation; it only has to be relevant, not real).
 *
 * "Angka simulasi berskala realistis": populations rounded to 100 (kapanewon/kemantren) / 1,000 (total), households
 * to 1,000, area to whole km², max altitude to 5 m, sector shares to whole percent (summing to 100), staple prices
 * chosen by GAMADA and rounded to Rp 50/100. NOT official statistics and NOT market prices. Scale only: skala mengacu
 * ke publikasi BPS kabupaten/kota di DIY (dikutip, dibulatkan).
 *
 * Real geography and names (HDX COD-AB boundaries, OSM features, Kemendagri codes) come from the cache built by
 * fetch-diy.mjs. Kapanewon/kemantren spelling follows build-diy.mjs (official spelling: "Gunungkidul", "Gedangsari",
 * "Saptosari", "Gedongtengen", "Bambanglipuro").
 */
export const SIM = {
  /** reference year the simulated figures stand for (UI label "Penduduk 2025") */
  year: 2025,
  attribution: 'skala mengacu ke publikasi BPS kabupaten/kota di DIY (dikutip, dibulatkan)',
  label: 'Angka simulasi untuk demo, dibulatkan dari skala data publik; bukan statistik resmi',
}

/** [kabupatenId, kapanewon/kemantren name, population (simulated, rounded to 100), approx. max altitude m a.s.l.
 *  (simulated, rounded to 5 m; drives the derived flood / landslide factors)] */
export const KECAMATAN = [
  // Kabupaten Kulon Progo (34.01)
  ['kulon-progo', 'Temon', 28900, 60],
  ['kulon-progo', 'Wates', 49300, 120],
  ['kulon-progo', 'Panjatan', 38900, 25],
  ['kulon-progo', 'Galur', 32400, 20],
  ['kulon-progo', 'Lendah', 40800, 80],
  ['kulon-progo', 'Sentolo', 50700, 160],
  ['kulon-progo', 'Pengasih', 53800, 400],
  ['kulon-progo', 'Kokap', 35900, 750],
  ['kulon-progo', 'Girimulyo', 24300, 900],
  ['kulon-progo', 'Nanggulan', 30800, 300],
  ['kulon-progo', 'Kalibawang', 29800, 850],
  ['kulon-progo', 'Samigaluh', 27500, 1000],
  // Kabupaten Bantul (34.02)
  ['bantul', 'Srandakan', 31000, 25],
  ['bantul', 'Sanden', 31400, 25],
  ['bantul', 'Kretek', 30800, 120],
  ['bantul', 'Pundong', 35700, 300],
  ['bantul', 'Bambanglipuro', 41500, 40],
  ['bantul', 'Pandak', 52200, 60],
  ['bantul', 'Pajangan', 39600, 220],
  ['bantul', 'Bantul', 65300, 70],
  ['bantul', 'Jetis', 60000, 100],
  ['bantul', 'Imogiri', 64000, 400],
  ['bantul', 'Dlingo', 39500, 500],
  ['bantul', 'Pleret', 51400, 350],
  ['bantul', 'Piyungan', 55500, 400],
  ['bantul', 'Banguntapan', 126400, 110],
  ['bantul', 'Sewon', 111900, 100],
  ['bantul', 'Kasihan', 120900, 150],
  ['bantul', 'Sedayu', 52500, 180],
  // Kabupaten Gunungkidul (34.03)
  ['gunungkidul', 'Wonosari', 87700, 250],
  ['gunungkidul', 'Nglipar', 32800, 500],
  ['gunungkidul', 'Playen', 60800, 350],
  ['gunungkidul', 'Patuk', 34400, 700],
  ['gunungkidul', 'Paliyan', 32200, 300],
  ['gunungkidul', 'Panggang', 29100, 350],
  ['gunungkidul', 'Tepus', 35300, 350],
  ['gunungkidul', 'Semanu', 58700, 350],
  ['gunungkidul', 'Karangmojo', 55900, 350],
  ['gunungkidul', 'Ponjong', 54800, 500],
  ['gunungkidul', 'Rongkop', 28700, 400],
  ['gunungkidul', 'Semin', 55700, 450],
  ['gunungkidul', 'Ngawen', 34100, 400],
  ['gunungkidul', 'Gedangsari', 38600, 750],
  ['gunungkidul', 'Saptosari', 38500, 350],
  ['gunungkidul', 'Girisubo', 24600, 400],
  ['gunungkidul', 'Tanjungsari', 28300, 300],
  ['gunungkidul', 'Purwosari', 20800, 400],
  // Kabupaten Sleman (34.04)
  ['sleman', 'Gamping', 105800, 160],
  ['sleman', 'Godean', 73700, 200],
  ['sleman', 'Moyudan', 34200, 150],
  ['sleman', 'Minggir', 32800, 180],
  ['sleman', 'Seyegan', 52800, 230],
  ['sleman', 'Mlati', 103900, 200],
  ['sleman', 'Depok', 134900, 220],
  ['sleman', 'Berbah', 61200, 170],
  ['sleman', 'Prambanan', 54700, 400],
  ['sleman', 'Kalasan', 88700, 250],
  ['sleman', 'Ngemplak', 69800, 350],
  ['sleman', 'Ngaglik', 109200, 380],
  ['sleman', 'Sleman', 74200, 300],
  ['sleman', 'Tempel', 54600, 450],
  ['sleman', 'Turi', 37400, 1100],
  ['sleman', 'Pakem', 37900, 1500],
  ['sleman', 'Cangkringan', 31800, 1800],
  // Kota Yogyakarta (34.71)
  ['yogyakarta', 'Tegalrejo', 34800, 120],
  ['yogyakarta', 'Jetis', 23500, 120],
  ['yogyakarta', 'Gondokusuman', 37100, 125],
  ['yogyakarta', 'Danurejan', 18900, 115],
  ['yogyakarta', 'Gedongtengen', 16600, 115],
  ['yogyakarta', 'Ngampilan', 15400, 110],
  ['yogyakarta', 'Wirobrajan', 24900, 110],
  ['yogyakarta', 'Mantrijeron', 33700, 100],
  ['yogyakarta', 'Kraton', 18000, 110],
  ['yogyakarta', 'Gondomanan', 12900, 110],
  ['yogyakarta', 'Pakualaman', 9200, 115],
  ['yogyakarta', 'Mergangsan', 28900, 105],
  ['yogyakarta', 'Umbulharjo', 68500, 100],
  ['yogyakarta', 'Kotagede', 33600, 95],
]

/** provincial totals (simulated): population to 1,000 (Σ kapanewon/kemantren differs by a few hundred), households
 *  = family-card holders to 1,000, land area to whole km² */
export const TOTALS = { population: 3737000, households: 1168000, area_km2: 3186 }

/** economic structure (simulated, whole percent). The build adds "Lainnya" = 100 − Σ. */
export const SECTORS = [
  ['Industri Pengolahan', 'Manufacturing', 12],
  ['Penyediaan Akomodasi dan Makan Minum', 'Accommodation and food services', 10],
  ['Konstruksi', 'Construction', 10],
  ['Pertanian, Kehutanan, dan Perikanan', 'Agriculture, forestry and fishing', 9],
  ['Informasi dan Komunikasi', 'Information and communication', 9],
  ['Jasa Pendidikan', 'Education services', 8],
  ['Perdagangan Besar dan Eceran', 'Wholesale and retail trade', 8],
  ['Administrasi Pemerintahan', 'Public administration', 7],
  ['Real Estat', 'Real estate', 6],
]

/** staple base prices (simulated): plausible 2026 consumer prices in DIY, chosen by GAMADA, rounded to Rp 50/100.
 *  Same commodity ids as the other packs (the world simulation adds market offsets and daily noise). */
export const PRICES = [
  ['beras-medium', 'Beras medium', 'Medium rice', 'kg', 13800],
  ['cabai-rawit', 'Cabai rawit merah', "Red bird's-eye chilli", 'kg', 54000],
  ['cabai-merah', 'Cabai merah keriting', 'Curly red chilli', 'kg', 45000],
  ['bawang-merah', 'Bawang merah', 'Shallot', 'kg', 37500],
  ['bawang-putih', 'Bawang putih bonggol', 'Garlic', 'kg', 37500],
  ['minyak-goreng', 'Minyak goreng kemasan', 'Packaged cooking oil', 'liter', 20500],
  ['gula-pasir', 'Gula pasir', 'Granulated sugar', 'kg', 18000],
  ['telur-ayam', 'Telur ayam ras', 'Chicken eggs', 'kg', 29000],
  ['daging-ayam', 'Daging ayam ras', 'Broiler chicken meat', 'kg', 37500],
]

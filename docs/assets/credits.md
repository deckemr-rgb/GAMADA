# Kredit aset foto (Tahap 13)

Dibangkitkan oleh `tools/media.mjs` (lajur C). Semua foto di `public/media/` adalah **ilustrasi buatan AI**
(Canva generate-image) untuk simulasi; tidak ada yang merupakan foto kejadian nyata. Setiap file membawa watermark
"SIMULASI" diagonal (opasitas ±0,22) dan chip label di sudut kanan bawah yang ditanam di piksel; SimPhoto juga
menampilkan chip "SIMULASI" + label di atas gambar. Metadata (EXIF/XMP) dibuang.

Aturan isi yang diperiksa visual per foto: tanpa wajah yang bisa dikenali, tanpa logo/merek, tanpa lambang daerah atau
stempel, tanpa plat nomor atau teks yang terbaca, tampilan sesuai region. Catatan pemeriksaan ulang (Tahap 13 bagian 3):
dua foto memuat sosok manusia kecil yang tidak bisa dikenali — `sw-air-rumah-bandung` (bingkai foto berisi potret
seseorang di atas lemari, ±10 px tinggi pada varian 960) dan `sp-pasar-lapak` (satu orang buram berbaju putih di lorong
jauh, tanpa wajah terlihat). Keduanya bukan orang nyata yang bisa dikenali; dibangkitkan ulang tanpa sosok/bingkai
saat kuota Canva kembali.

**Lisensi / pertanyaan pemilik:** gambar dibangkitkan di akun Canva milik pemilik proyek (konektor claude.ai Canva).
Pemilik perlu memastikan paket Canva-nya mengizinkan penggunaan komersial gambar hasil AI (Canva AI / Magic Media
terms) sebelum situs dipakai untuk penawaran berbayar. Sampai dikonfirmasi, perlakukan sebagai aset demo.

Membuat ulang: buka media id di Canva, `create-design` (referensi = media id, "single full-bleed photo, no text"),
`export-design` JPG q92 lebar 1600, simpan ke `.shots/t13-c/raw/<id>.jpg`, lalu `node tools/media.mjs --only <id>`.

### sw-genangan-bojonegoro
- Status: dipakai
- Grup/region: sapa-warga / bojonegoro
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhk0fwP8
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a village road in Bojonegoro, East Java, Indonesia flooded knee-deep with brown water near the Bengawan Solo river embankment, rice paddies on one side, teak trees and banana plants, simple brick houses with bamboo fences, overcast grey monsoon sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-air-rumah-bojonegoro
- Status: dipakai
- Grup/region: sapa-warga / bojonegoro
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbht3H1QU
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo: brown floodwater flowing onto the front terrace of a simple village house in Bojonegoro, East Java, Indonesia, ceramic tile floor, a plastic chair and rubber sandals floating, brick wall, potted plants, overcast daylight. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-surut-bojonegoro
- Status: dipakai
- Grup/region: sapa-warga / bojonegoro
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhqja00c
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a village road in Bojonegoro, East Java, Indonesia after a flood has receded, thin layer of drying mud on the asphalt, stacked sandbags along the roadside, rice paddies, teak and banana trees, brick houses with bamboo fences, clear blue sky with a few clouds. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-genangan-bandung
- Status: dipakai
- Grup/region: sapa-warga / bandung
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhlq9a8s
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a narrow dense residential alley (gang) in the Citarum river lowland of Bandung, West Java, Indonesia, flooded with brown water, closely packed two-storey concrete houses with tiled roofs, tangled overhead electric cables, potted plants, overcast sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-air-rumah-bandung
- Status: dipakai
- Grup/region: sapa-warga / bandung
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhjiorik
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo: brown floodwater entering the front room of an urban house in Bandung, West Java, Indonesia, seen through an open iron folding door, ceramic tile floor under water, a wooden cabinet, plastic stool, daylight. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-surut-bandung
- Status: dipakai
- Grup/region: sapa-warga / bandung
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbia-f1oQ
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: the same kind of narrow residential alley in Bandung, West Java, Indonesia after a flood receded, wet concrete path with a thin layer of mud, a garden hose spraying water, two-storey houses, overhead cables, bright overcast sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-genangan-padang
- Status: dipakai
- Grup/region: sapa-warga / padang
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhhfEsmk
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a flooded street in coastal Padang, West Sumatra, Indonesia, brown water covering the road, coconut palm trees, a row of low shophouses with corrugated zinc roofs and closed shutters with no signboards, humid overcast sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-air-rumah-padang
- Status: dipakai
- Grup/region: sapa-warga / padang
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhv0o7OA
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo: brown floodwater filling the front yard of a semi-permanent raised wooden stilt house in Padang, West Sumatra, Indonesia, wooden steps and pillars, banana plants and tropical shrubs, corrugated zinc roof, humid overcast daylight. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-surut-padang
- Status: dipakai
- Grup/region: sapa-warga / padang
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbiqjBKdk
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a street in coastal Padang, West Sumatra, Indonesia after a flood receded, wet asphalt with patches of mud, coconut palms, low shophouses with zinc roofs and closed shutters with no signboards, clearing sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-petugas
- Status: dipakai
- Grup/region: sapa-warga / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhu_wXqA
- Tanggal: 2026-11-21
- Prompt: "Realistic close-up photo of flood response equipment on a wet Indonesian village road: an unbranded portable water pump, a long blue hose, a row of sandbags, a worker's gloved hands and rubber boots only (no face, no head visible), muddy water. No people's faces, no text, no logos, no signs, no readable license plates"

### sw-lampu
- Status: dipakai
- Grup/region: sapa-warga / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhn8QD7Q
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo at night: a dark village road junction in rural Java, Indonesia, a street light on a concrete pole that is switched off, the road barely visible, one house with a warm lit window far in the distance, banana trees silhouetted, dim blue night sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-lubang
- Status: dipakai
- Grup/region: sapa-warga / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhm8R2mg
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo: a large pothole filled with rainwater in a cracked asphalt village road in Java, Indonesia, broken asphalt edges and gravel, green roadside grass and trees, daylight after rain. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-sesudah
- Status: dipakai
- Grup/region: sapa-warga / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbitfifzg
- Tanggal: 2026-11-21
- Prompt: "Realistic photo of a dry season village scene: an empty village road in Java, Indonesia with a newly patched asphalt section, fresh dark asphalt patch on old grey asphalt, roadside grass and trees, clear daylight. No people, no faces, no text, no logos, no signs, no readable license plates"

### sw-genangan
- Status: dipakai
- Grup/region: sapa-warga / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbil3-k0A
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo, eye level: a residential road in Indonesia flooded with brown water, simple houses, banana plants, overcast sky. No people, no faces, no text, no logos, no signs, no readable license plates"

### sg-cctv-sungai-normal-bojonegoro
- Status: dipakai
- Grup/region: siaga-wilayah / bojonegoro
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhorISzg
- Tanggal: 2026-11-21
- Prompt: "High-angle CCTV still image looking down from a bridge at the wide Bengawan Solo river in Bojonegoro, East Java, Indonesia, normal water level, calm brown-green water, vegetated riverbanks with bamboo and teak trees, grassy embankment, slightly soft surveillance camera look, daylight. No people, no faces, no text, no logos, no signs, no timestamp, no readable license plates"

### sg-cctv-sungai-siaga-bojonegoro
- Status: dipakai
- Grup/region: siaga-wilayah / bojonegoro
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhl-UlE0
- Tanggal: 2026-11-21
- Prompt: "High-angle CCTV still image looking down from a bridge at the wide Bengawan Solo river in Bojonegoro, East Java, Indonesia during a flood alert, fast high muddy brown water almost reaching the top of the grassy embankment, partly submerged bamboo and trees, heavy rain streaks, grey sky, slightly soft surveillance camera look. No people, no faces, no text, no logos, no signs, no timestamp, no readable license plates"

### sg-cctv-sungai-siaga-bandung
- Status: dipakai
- Grup/region: siaga-wilayah / bandung
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhsquxYg
- Tanggal: 2026-11-21
- Prompt: "High-angle CCTV still image looking down at an urban river in Bandung, West Java, Indonesia during a flood alert, high fast muddy brown water close to the top of concrete retaining walls, densely packed houses with tiled roofs on both banks, light rain, grey sky, slightly soft surveillance camera look. No people, no faces, no text, no logos, no signs, no timestamp, no readable license plates"

### sg-cctv-sungai-siaga-padang
- Status: dipakai
- Grup/region: siaga-wilayah / padang
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbirSyLMc
- Tanggal: 2026-11-21
- Prompt: "High-angle CCTV still image of a river mouth in coastal Padang, West Sumatra, Indonesia during a flood alert, high brown water, small unnamed wooden fishing boats moored, coconut palms, low houses with zinc roofs, rain, slightly soft surveillance camera look. No people, no faces, no text, no logos, no signs, no timestamp, no readable license plates"

### ri-bendungan-normal
- Status: dipakai
- Grup/region: radar-isu / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbiuT5oIk
- Tanggal: 2026-11-21
- Prompt: "Realistic photo of a generic concrete dam spillway in a green hilly area of Java, Indonesia, normal water level, a gentle flow over the spillway, calm reservoir, daylight. No people, no faces, no text, no logos, no signs, no readable license plates"

### tk-warung-etalase
- Status: dipakai
- Grup/region: toko-autopilot / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhkTpinQ
- Tanggal: 2026-11-21
- Prompt: "Realistic photo of the shelves of a small Indonesian neighbourhood grocery kiosk (warung kelontong): glass jars of snacks, stacked plain unbranded packets, bottles and sacks of rice, wooden shelves, warm daylight. All packaging plain with no brand names. No people, no faces, no text, no logos, no signs, no readable labels"

### tk-produk-keripik
- Status: dipakai
- Grup/region: toko-autopilot / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhtrIn8E
- Tanggal: 2026-11-21
- Prompt: "Realistic product photo: cassava chips in plain brown kraft paper stand-up pouches with no labels, a few chips spilled on a rustic wooden table, soft natural window light, Indonesian home industry style. No people, no faces, no text, no logos, no signs, no readable labels"

### tk-produk-batik
- Status: dipakai
- Grup/region: katalog-lokal / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbixU65PY
- Tanggal: 2026-11-21
- Prompt: "Realistic product photo: several folded batik cloths with generic floral and geometric patterns in brown, indigo and cream, stacked on a wooden table, soft natural light. No people, no faces, no text, no logos, no signs, no readable labels"

### tk-produk-kopi
- Status: dipakai
- Grup/region: katalog-lokal / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbjAeGdao
- Tanggal: 2026-11-21
- Prompt: "Realistic product photo: roasted coffee beans in an open plain kraft paper bag with no label, some beans spilled on a wooden table, a small wooden scoop, warm light. No people, no faces, no text, no logos, no signs, no readable labels"

### kl-karung-pasir
- Status: dipakai
- Grup/region: katalog-lokal / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhljbOwc
- Tanggal: 2026-11-21
- Prompt: "Realistic photo: a tall stack of filled plain white woven sandbags in a small Indonesian warehouse with a concrete floor, corrugated roof, daylight from an open door. No people, no faces, no text, no logos, no signs, no printed markings on the sacks"

### kl-pompa-air
- Status: dipakai
- Grup/region: katalog-lokal / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhnbZ3-8
- Tanggal: 2026-11-21
- Prompt: "Realistic product photo: a small portable gasoline water pump with a plain unbranded metal frame and a coiled suction hose, standing on a concrete floor in a simple Indonesian shop, daylight. No people, no faces, no text, no logos, no signs, no brand names, no stickers"

### kl-terpal
- Status: fallback SVG (belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai)
- Grup/region: katalog-lokal / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: —
- Canva media id: —
- Tanggal: 2026-11-21
- Prompt: "Realistic product photo: several rolls of plain blue plastic tarpaulin stacked on a concrete floor in a small Indonesian hardware shop, daylight. No people, no faces, no text, no logos, no signs, no readable labels"

### sp-pasar-cabai
- Status: dipakai
- Grup/region: sinyal-pasar / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhkRXFto
- Tanggal: 2026-11-21
- Prompt: "Realistic close-up photo: a heap of fresh red chili peppers on a traditional Indonesian market stall, woven bamboo trays, some green chilies and shallots beside, morning light. No people, no faces, no text, no logos, no signs, no price tags"

### sp-pasar-lapak
- Status: dipakai
- Grup/region: sinyal-pasar / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhpcTd1A
- Tanggal: 2026-11-21
- Prompt: "Realistic photo of an empty traditional Indonesian wet market aisle in the early morning: wooden and tiled stalls piled with fresh vegetables (cabbage, tomatoes, long beans, chilies), plastic baskets, tarpaulin roof, hanging bulbs, wet concrete floor, seen from behind the stalls with no shoppers. No people, no faces, no text, no logos, no signs, no price tags"

### sp-pasar-beras
- Status: fallback SVG (belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai)
- Grup/region: sinyal-pasar / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: —
- Canva media id: —
- Tanggal: 2026-11-21
- Prompt: "Realistic photo: open plain woven sacks of white rice at a traditional Indonesian market stall, a metal measuring scoop and a tin cup, wooden stall, morning light. No people, no faces, no text, no logos, no signs, no price tags, no printed markings on the sacks"

### ru-tempat-usaha
- Status: dipakai
- Grup/region: rapor-usaha / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhgCXGkI
- Tanggal: 2026-11-21
- Prompt: "Realistic smartphone photo of the front of a small one-room shop in an Indonesian town with its metal rolling door half open, painted plaster wall, a small tiled terrace and a potted plant, a motorbike parking area with no motorbikes, daylight. No signboard. No people, no faces, no text, no logos, no signs, no readable license plates"

### km-lokasi-usaha
- Status: dipakai
- Grup/region: kenal-mitra / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhvV9ReM
- Tanggal: 2026-11-21
- Prompt: "Realistic close-up photo of a home tempeh-making business in Indonesia: hands only (no face) arranging soybean tempeh wrapped in banana leaves on bamboo trays, a wooden table, steam, simple kitchen, natural light. No faces, no text, no logos, no signs"

### km-gudang
- Status: fallback SVG (belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai)
- Grup/region: kenal-mitra / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: —
- Canva media id: —
- Tanggal: 2026-11-21
- Prompt: "Realistic photo: a small storeroom of an Indonesian home business with neat stacks of plain brown cardboard boxes on wooden pallets, concrete floor, one window, daylight. No people, no faces, no text, no logos, no signs, no shipping labels"

### pm-ulasan-pesanan
- Status: tidak dipakai (cadangan untuk toko makanan; Pantau Merek kini memakai pm-ulasan-kemasan-rusak dan pm-ulasan-produk)
- Grup/region: pantau-merek / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhvib-r0
- Tanggal: 2026-11-21
- Prompt: "Realistic customer review photo taken with a phone: an Indonesian rice meal delivered in a plain brown paper food box, opened on a wooden table, with rice, fried chicken, sambal and vegetables, a plain paper bag beside it, home lighting. Plain packaging with no printing. No people, no faces, no text, no logos, no signs, no stickers"

### pm-ulasan-kemasan-rusak
- Status: dipakai
- Grup/region: pantau-merek / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600
- Canva media id: MAHbhgS60Bk
- Tanggal: 2026-11-21
- Prompt: "Realistic customer complaint photo taken with a phone: a plain brown cardboard delivery box that arrived dented and torn at one corner, with the plain kraft product pouch inside slightly crushed, on a tiled floor at home. Plain packaging with no printing. No people, no faces, no text, no logos, no signs, no shipping labels"

### pm-ulasan-produk
- Status: fallback SVG (belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai)
- Grup/region: pantau-merek / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: —
- Canva media id: —
- Tanggal: 2026-11-21
- Prompt: "Realistic customer review photo taken with a phone: a hand holding a plain kraft paper snack pouch with no label near a window, soft daylight, blurred home interior. No faces, no text, no logos, no signs, no readable labels"

### ie-panen-padi
- Status: fallback SVG (belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai)
- Grup/region: indeks-ekonomi / netral
- Label: Ilustrasi AI (chip "Ilustrasi AI · SIMULASI" + watermark SIMULASI diagonal di piksel)
- Sumber: —
- Canva media id: —
- Tanggal: 2026-11-21
- Prompt: "Realistic landscape photo: golden ripe rice paddies ready for harvest in Java, Indonesia, coconut palms and distant hills, small irrigation channel, clear morning light. No people, no faces, no text, no logos, no signs, no readable license plates"

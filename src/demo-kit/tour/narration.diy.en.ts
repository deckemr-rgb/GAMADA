/**
 * tour/narration.diy.en.ts — narration of "A Day in DIY" (Tahap 14, spec §9.3), chapters 1–20, ≤ 60 words each;
 * loaded only for ?region=diy. {placeholders} come from the world (world-steps.ts chapterFacts): river, volcano,
 * reservoir, market and unit names (Kemantren / Kapanewon, Mantri Pamong Praja / Panewu, Lurah) come from the pack.
 * Everything is SIMULATED. Officials are titles only (DIY Regional Secretary); the Governor appears only as the desk
 * the summary is sent to ({desk} = "Sent to the Governor's desk"), never quoted, deciding or greeting (contract §5).
 */
import type { Narration } from './types'

/** chapter titles in the chapter list, poster and document title (replace content/tour.ts for DIY) */
export const TITLES: Record<number, string> = {
  1: 'Heavy rain on the slopes of Merapi; the +6 h forecast; the Code riverbank on alert',
  2: 'Cold lahar and Kali Code flood warnings issued; sent to unit heads, ward heads and residents',
  3: 'The morning briefing assembles itself for the DIY Regional Secretary',
  4: 'Code riverbank residents send a voice note and photos; a ticket and a flood cluster',
  5: 'Coordination meeting; minutes and follow-ups written live; dispositions to agencies',
  6: 'The "Sermo reservoir burst" hoax rebutted with simulated data; the clarification goes out',
  7: 'Emergency water-pump package analysed: overpriced estimate and affiliated bidders',
  8: 'Sandbag and tarpaulin needs matched to badged local SMEs',
  9: 'A new SME passes KYB verification and earns its badge',
  10: 'A hardware store gets a tender alert, a win score, bid submitted',
  11: 'Demand forecast jumps; automatic PO to the supplier; the supplier replies',
  12: 'Sales chats scored; coaching for a new cashier',
  13: 'Stock purchase receipts become journal entries; tax status "ready"',
  14: 'The business score rises; the partner cooperative approves working capital',
  15: '"Slow delivery" complaints handled with bulk replies',
  16: '50 flood-aid applicants verified; duplicate ID numbers held',
  17: 'City market prices rise; traders and SMEs feel it; market operation',
  18: 'Impact of the flood and the market operation on local economies',
  19: "Closing the day: Ibu Siti's complaint traced across 6 products",
  20: "Summary: today's numbers, sent to the Governor's desk, take-home PDF",
}

const N: Narration = {
  1: {
    title: 'Heavy rain on the slopes of {volcano}',
    body: 'At six in the morning, heavy rain has been falling on the slopes of {volcano} since before dawn, and the rivers that rise there start to climb. Siaga Wilayah runs the six-hour forecast: {n} units along {river} ({kecs}) enter the watch zone, with rain peaking at {mm} mm/h (simulated).',
    happened: ['The +6 h rain forecast ran', '{n} units along {river} in the watch zone'],
    caps: ['It starts with the weather forecast', 'The +6 h forecast plays on the map', 'Map layers: rain, rivers, areas'],
  },
  2: {
    title: 'Cold lahar and flood warnings',
    body: 'At 06:20 cold lahar warnings for {lahar} go out for {laharUnits}, followed by a {river} flood warning for {Kw} {kec}. Siaga Wilayah sends it to {camat} unit heads ({kh}) and {k} ward heads ({dh}); {w} riverbank residents receive it on their phones. {r} recipients in total, all on the data trail.',
    happened: ['Cold lahar warnings for {lahar} issued', '{river} flood warning: {r} recipients', 'Sapa Warga shows it on a resident’s phone'],
    caps: ['Flood warning for {Kw} {kec} issued', 'Recipients: {kh} and {dh} in the zone', 'Send to {r} recipients', 'The warning on a resident’s phone'],
  },
  3: {
    title: 'The morning briefing for the {head}',
    body: 'At seven, Meja Pimpinan assembles the morning briefing for the {head}: {items} items from {products} products, each linked to its source. The question "which area is most at risk?" is answered with data; the answer points to {Kw} {kec}, with its sources.',
    happened: ['{items}-item briefing assembled', 'A data question answered with sources'],
    caps: ['Compose the morning briefing', 'Listen to the briefing', 'Ask: which area is most at risk?'],
  },
  4: {
    title: 'Reports from the {river} riverbank',
    body: 'Ibu Siti Aminah from {dw} {desa} on the {river} bank sends a voice note in the regional language; her neighbours send photos of the water over WhatsApp. Sapa Warga translates, opens ticket {code} and groups {k} flood complaints ({photos} with photos) into one cluster linked to the flood warning.',
    happened: ['Ticket {code} from a voice note', 'A cluster of {k} complaints, {photos} with photos', 'Flood confirmed by residents'],
    caps: ['A voice note in the regional language', 'Officer console: ticket {code}', 'A cluster of {k} complaints around {dw} {desa}'],
  },
  5: {
    title: 'Coordination meeting and dispositions',
    body: 'The {river} flood coordination meeting runs; minutes and {tasks} follow-ups are written during the meeting. The instruction from Meja Pimpinan on the complaint cluster becomes a letter and dispositions that go straight to {opd1} and {opd2}.',
    happened: ['Minutes and {tasks} follow-ups written', 'Dispositions to {opd1} and {opd2}'],
    caps: ['Play the meeting recording', 'The minutes write themselves', 'Follow-ups assigned to agencies'],
  },
  6: {
    title: 'The "{dam} burst" hoax',
    body: 'At ten, a "{dam} burst" story spreads: {posts} posts within minutes. Radar Isu flags it as a suspected hoax, the {dam} water level in Siaga Wilayah (simulated) contradicts it, the Comms Office confirms it, and the clarification goes out {m} minutes after the rumour was detected.',
    happened: ['{posts} rumour posts detected', 'Clarification out within {m} minutes', 'The "Merapi erupted big" rumour rebutted by status and sensors (simulated)'],
    caps: ['A burst of "{dam} burst" posts', 'Comms Office clarification published', 'Sentiment starts to recover'],
  },
  7: {
    title: 'The emergency pump package checked',
    body: 'Awas Belanja checks the emergency water-pump package: the estimate is {gap}% above market prices ({overpay} gap, simulated) and {aff} bidders are affiliated. The advice: correct the estimate and invite local SMEs through Katalog Lokal.',
    happened: ['Estimate {gap}% above market', '{aff} affiliated bidders', 'Local SMEs invited'],
    caps: ['Estimate versus market price', 'Run the package analysis', 'Advice: invite local SMEs'],
  },
  8: {
    title: 'Needs matched to local SMEs',
    body: 'The need for {bags} sandbags and {tarps} tarps for the {river} riverbank is matched to the local SMEs that fit best (the Verified and Tax Tidy badges count in the score): {matches} matches. The order goes to {biz}.',
    happened: ['{matches} SMEs matched', 'Order sent to {biz}'],
    caps: ['The SME matching board', 'Order sent to {biz}'],
  },
  9: {
    title: 'A new SME passes verification',
    body: '{owner}’s business, {biz}, is verified by Kenal Mitra: documents, location and owner all match. The Verified badge appears in Katalog Lokal at once; {verified} businesses are now verified.',
    happened: ['KYB for {biz} passed', 'Badge appears in Katalog Lokal'],
    caps: ['Start the KYB check', 'Check the business location', 'Approve the partner'],
  },
  10: {
    title: 'Emergency tender, bid sent',
    body: 'The hardware store gets an alert for an emergency sandbag and tarp tender worth {hps} (simulated). Its win score is {p}%; the bid document is assembled and sent without retyping any business data.',
    happened: ['Win score {p}%', 'Bid sent'],
    caps: ['Win score {p}%', 'Bid sent'],
  },
  11: {
    title: 'Demand jumps, automatic PO',
    body: 'Forecast demand for {item} jumps {x}% because of the flood. Toko Autopilot prepares PO {po}; it goes to {supplier}, and the supplier replies with a delivery time.',
    happened: ['{item} demand +{x}%', 'PO {po} sent', 'The supplier replied'],
    caps: ['Flood banner: demand is rising', 'The demand forecast chart', 'Send the PO to the supplier', 'The supplier’s reply arrives'],
  },
  12: {
    title: 'Coaching for a new cashier',
    body: 'Sales conversations are scored automatically, criterion by criterion. {agent}, a new cashier, gets coaching right at the moment that was missed, with example sentences.',
    happened: ['Problem moment marked', 'Coaching assigned to {agent}'],
    caps: ['The problem moment in the recording', 'Coaching assigned'],
  },
  13: {
    title: 'Receipt to ledger, tax ready',
    body: 'The stock purchase receipt from that PO becomes a balanced journal entry. Pajak Beres computes the income tax and marks this month’s tax status: ready to file.',
    happened: ['Receipt turned into a journal entry', 'Tax status: ready to file'],
    caps: ['Process the purchase receipt', 'This month’s tax is ready to file'],
  },
  14: {
    title: 'Business score up, capital approved',
    body: 'Tidy books and taxes raise the business score to {score} ({band}). The owner shares the data; {lender} reviews it and approves working capital of {plafon} (simulated).',
    happened: ['Business score {score} ({band})', 'Working capital {plafon} approved'],
    caps: ['The business score rises', 'The cooperative approves the capital'],
  },
  15: {
    title: 'Bulk replies to complaints',
    body: '"Slow delivery" complaints are up {x}% since the flood. Pantau Merek groups them; {n} empathetic replies go out at once, each naming the customer’s own order.',
    happened: ['Complaint spike +{x}%', '{n} replies sent'],
    caps: ['The "slow delivery" cluster', '{n} empathetic replies sent'],
  },
  16: {
    title: 'Bulk aid verification',
    body: '{n} flood-aid applicant files are checked in seconds; {d} pairs of duplicate ID numbers are held before any money goes out. Civil registration data stays with the regency or city registry office.',
    happened: ['{n} files checked', '{d} duplicate ID pairs held'],
    caps: ['Bulk mode', 'Process {n} files', '{d} duplicate ID pairs found'],
  },
  17: {
    title: 'Market prices rise, SMEs feel it',
    body: 'The flood disrupts supply: {komoditas} prices at {pasar} start to rise, and nearby traders and SMEs feel it. The early warning went out {days} days before the peak; a market operation is recommended, approved and running, cutting the spike’s peak by about {y}% (simulated).',
    happened: ['Early price warning for {komoditas}', 'Market operation running'],
    caps: ['Early price warning', 'Market operation running'],
  },
  18: {
    title: 'Impact on local economies',
    body: 'The flood lowers the economic index of {Kw} {kec} by about {d} points; the market operation holds the fall back. Areas with too few businesses are hidden to keep them anonymous.',
    happened: ['{Kw} {kec} index down {d} points', 'Market operation effect recorded'],
    caps: ['Local economic index map', 'Flood and programme impact recorded'],
  },
  19: {
    title: 'Closing the day and the data trail',
    body: 'The day closes at Meja Pimpinan. GAMADA Inti traces Ibu Siti’s complaint across six products, from a voice note to an order with a local SME; {events} events were recorded today.',
    happened: ['Complaint traced across {lanes} products', '{events} events recorded'],
    caps: ['The day’s summary at Meja Pimpinan', 'Play Ibu Siti’s data trail', 'Every node = one Audit Log row'],
  },
  20: {
    title: 'Today in {region}',
    body: 'One day, one world of data: cold lahar, the {river} flood, citizen reports, a hoax, procurement, small businesses and market prices all connect. Today’s summary: {desk}. Take the summary home or try the products yourself.',
    happened: [],
    caps: [],
  },
}
export default N

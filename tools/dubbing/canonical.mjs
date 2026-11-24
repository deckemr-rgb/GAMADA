import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { createServer } from 'vite'
import { splitSentences } from './scripts.mjs'

const output = process.argv[2] ?? '.shots/dubbing-kanonik.json'
const vite = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false } })
const load = (path) => vite.ssrLoadModule(`/src/${path}`)
const result = {}

function add(key, segments) {
  if (!segments.length || segments.some(({ text }) => /\{\w+\}/.test(text))) throw new Error(`Transkrip masih belum lengkap: ${key}`)
  result[key] = {
    transcript: segments.map(({ text }) => text),
    lines: segments.flatMap(({ text, speaker }, line) => splitSentences(text).map((sentence) => ({ speaker, text: sentence, line }))),
  }
}

try {
  const w = await load('demo-kit/world/index.ts')
  const [briefing, wording, bank, calls, catalog, meeting, route] = await Promise.all([
    load('demos/meja-pimpinan/data.ts'), load('demos/meja-pimpinan/briefing-recording.ts'), load('demo-kit/region/gov.ts'),
    load('demos/juara-jualan/clips.ts'), load('demo-kit/world/up/base.ts'), load('demos/naskah-pintar/model.ts'), load('demo-kit/tour/world-steps.ts'),
  ])
  await w.ensureEcosystem('usaha-pintar')
  await w.ensureEcosystem('pasar-daerah')
  for (const region of ['bojonegoro', 'diy']) {
    const pack = JSON.parse(readFileSync(`src/demo-kit/region/packs/${region}/pack.json`, 'utf8'))
    await w.loadWorld(pack, w.DEFAULT_SEED, { scope: 'tour', fresh: true })

    const initial = w.world.get()
    const minute = w.clock.get().minutes
    const items = briefing.mpBriefingItems(initial, minute)
    add(`demo/meja-pimpinan/id/${region}/briefing-pagi`, wording.briefingLines(bank.headTitle(pack).id, items, 'id'))
    meeting.setMeetingRegion(pack)
    const room = meeting.sampleMeeting(initial)
    add(`demo/naskah-pintar/id/${region}/rapat-banjir`, meeting.segmentsWith(meeting.meetingFacts(initial, room?.id, minute)).voice)

    await route.prepareThrough(12)
    const later = w.world.get()
    const known = [...w.rows(initial.calls), ...w.rows(later.calls)]
    for (const def of catalog.CALL_CLIPS) {
      const call = known.find((row) => row.transcript === def.key)
      if (!call) throw new Error(`Panggilan kanonik tidak ditemukan: ${region}/${def.key}`)
      const s = call.refId ? later : initial
      const clip = calls.buildClip(s, call, await calls.loadClips(call.industry))
      if (!clip) throw new Error(`Transkrip kanonik tidak ditemukan: ${region}/${def.key}`)
      add(`demo/juara-jualan/id/${region}/call-${def.key}`, clip.segments)
    }
  }
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n')
  console.log(`${Object.keys(result).length} naskah media kanonik disimpan di ${output}.`)
} finally {
  await vite.close()
}

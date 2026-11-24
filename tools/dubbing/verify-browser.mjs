import assert from 'node:assert/strict'
import { createServer as httpServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { build } from 'vite'

const key = 'tour/diy/id/ch-06'
const fixture = `.shots/dubbing-fixture/lokal/default/${key}`
const dub = JSON.parse(readFileSync(`${fixture}.json`, 'utf8'))
const aac = readFileSync(`${fixture}.m4a`)
const entry = 'gamada:dubbing-test'
const catalog = 'gamada:dubbing-fixture'
const script = `
  import { selectTourDub, syncTourDub, clearTourDub } from ${JSON.stringify(resolve('src/demo-kit/tour/dub.ts'))};
  import { tourStore } from ${JSON.stringify(resolve('src/demo-kit/tour/store.ts'))};
  const audio = window.Audio;
  window.Audio = class extends audio { constructor() { super(); window.testMedia = this; } };
  window.testDub = { selectTourDub, syncTourDub, clearTourDub, tourStore };
  document.querySelector('button').onclick = () => {
    selectTourDub('diy', 2026, 'id', 6, 20000);
    syncTourDub(0, true);
  };
`
const output = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, minify: false, rolldownOptions: { input: entry } },
  plugins: [{
    name: 'gamada-dub-fixture',
    enforce: 'pre',
    resolveId: (source) => {
      if (source === entry) return '\0' + entry
      if (source === './dub-catalog.json') return '\0' + catalog
    },
    load: (source) => {
      if (source === '\0' + entry) return script
      if (source === '\0' + catalog) return `export default ${JSON.stringify({ [key]: dub })}`
    },
  }],
})
const bundle = (Array.isArray(output) ? output[0] : output).output.find((file) => file.type === 'chunk' && file.isEntry)
assert.ok(bundle)
const html = '<!doctype html><meta charset="utf-8"><button type="button">Test audio</button><script type="module" src="/verify.js"></script>'
const server = httpServer((req, res) => {
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html'); res.end(html); return }
  if (req.url === '/verify.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.code); return }
  if (req.url === `/audio/${key}.opus`) {
    // Fail the first format to exercise the AAC fallback in a real browser.
    res.setHeader('Content-Type', 'audio/ogg'); res.end('invalid media fixture'); return
  }
  if (req.url === `/audio/${key}.m4a`) {
    res.setHeader('Content-Type', 'audio/mp4')
    res.setHeader('Accept-Ranges', 'bytes')
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
    if (!range) { res.setHeader('Content-Length', aac.length); res.end(aac); return }
    const start = Number(range[1])
    const end = range[2] ? Math.min(Number(range[2]), aac.length - 1) : aac.length - 1
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${aac.length}` }).end(); return }
    res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${aac.length}`, 'Content-Length': end - start + 1 })
    res.end(aac.subarray(start, end + 1))
    return
  }
  res.writeHead(204).end()
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  page.on('pageerror', (error) => console.error(error.message))
  page.on('console', (message) => { if (message.type() === 'error') console.error(message.text()) })
  page.setDefaultTimeout(10_000)
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => !!window.testDub)
  await page.getByRole('button', { name: 'Test audio' }).click()
  await page.waitForFunction(() => window.testMedia?.readyState >= 2 && window.testMedia.currentSrc.endsWith('.m4a'))
  for (const rate of [0.75, 1.5]) {
    const { startMs, endMs } = dub.cues[1]
    const target = startMs + Math.min(350, (endMs - startMs) / 2)
    await page.evaluate(({ rate, target }) => {
      const { syncTourDub, tourStore } = window.testDub
      tourStore.set({ rate, voiceVolume: 0.45 })
      syncTourDub(target, true)
    }, { rate, target })
    await page.waitForFunction(({ startMs, endMs }) => {
      const media = window.testMedia
      const elapsed = media.currentTime * 1000
      return !media.seeking && !media.paused && elapsed >= startMs && elapsed < endMs
    }, { startMs, endMs })
    const state = await page.evaluate((target) => {
      const { syncTourDub, tourStore } = window.testDub
      syncTourDub(target, false)
      return { cue: tourStore.get().voiceCue, paused: window.testMedia.paused, rate: window.testMedia.playbackRate, volume: window.testMedia.volume, drift: Math.abs(window.testMedia.currentTime * 1000 - target) }
    }, target)
    assert.equal(state.cue, dub.cues[1].text, JSON.stringify(state))
    assert.equal(state.paused, true)
    assert.equal(state.rate, rate)
    assert.equal(state.volume, 0.45)
    assert.ok(state.drift <= 300, `drift ${state.drift} ms`)
    console.log(`${rate}×: cue cocok, drift ${Math.round(state.drift)} ms, jeda dan volume benar.`)
  }
  const disabled = await page.evaluate(() => {
    const { selectTourDub, tourStore } = window.testDub
    selectTourDub('diy', 999, 'id', 6, 20000)
    return tourStore.get().voiceType === null && tourStore.get().voiceCue === null && window.testMedia.paused
  })
  assert.equal(disabled, true)
  console.log('Opus rusak jatuh ke AAC. Pindah seed menghapus player dan cue.')
} finally {
  await browser?.close()
  await new Promise((resolve) => server.close(resolve))
}

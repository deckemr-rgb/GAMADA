import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, copyFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { loadScripts, spokenText } from './scripts.mjs'

const { values: args } = parseArgs({ options: {
  mode: { type: 'string', default: 'check' }, provider: { type: 'string' }, voice: { type: 'string' },
  approval: { type: 'string' }, only: { type: 'string' }, extra: { type: 'string' }, wavs: { type: 'string' },
} })
const gapMs = 400
const scripts = loadScripts()
if (args.extra) {
  for (const [key, script] of Object.entries(JSON.parse(readFileSync(args.extra, 'utf8')))) {
    if (!/^demo\/(meja-pimpinan|juara-jualan|naskah-pintar)\/id\/(bojonegoro|diy)\/[a-z0-9-]+$/.test(key) || scripts.has(key)) throw new Error(`ID media kanonik tidak valid: ${key}`)
    if (!script.transcript?.length || !script.lines?.length || script.lines.some((line) => !line.text || typeof line.speaker !== 'string' || !Number.isInteger(line.line) || line.line < 0 || line.line >= script.transcript.length)) throw new Error(`Naskah media kanonik tidak valid: ${key}`)
    if (script.transcript.some((line, i) => typeof line !== 'string' || !script.lines.some((cue) => cue.line === i))) throw new Error(`Cue media kanonik kurang: ${key}`)
    scripts.set(key, script)
  }
}

if (args.mode === 'check') {
  const keys = [...scripts.keys()]
  console.log(`${keys.filter((key) => key.startsWith('tour/')).length} bab tur, ${new Set(keys.filter((key) => key.startsWith('demo/')).map((key) => key.split('/')[1])).size} produk, ${keys.length} trek termasuk variasi wilayah.`)
  process.exit(0)
}

const sample = args.mode === 'sample' || args.mode === 'fixture'
const fixture = args.mode === 'fixture'
if (!sample && args.mode !== 'production') throw new Error('Mode tersedia: check, fixture, sample, production.')
const approval = args.approval ? JSON.parse(readFileSync(args.approval, 'utf8')) : null
if (!sample && (!approval?.owner || !approval?.commercialLicense || !Array.isArray(approval.reviewers) || new Set(approval.reviewers.filter(Boolean)).size < 2 || approval.provider !== args.provider)) {
  throw new Error('Produksi membutuhkan catatan persetujuan pemilik, dua penutur asli, penyedia, dan lisensi komersial.')
}
const selected = [...scripts].filter(([key]) => (sample ? key.startsWith('tour/') && key.endsWith('/ch-06') : !args.only || key.startsWith(args.only)))
if (!selected.length) throw new Error('Tidak ada naskah yang cocok.')

const providers = {
  google: 'GOOGLE_TTS_ACCESS_TOKEN', azure: 'AZURE_SPEECH_KEY', elevenlabs: 'ELEVENLABS_API_KEY',
}
if (!fixture && !args.wavs && (!providers[args.provider] || !(process.env[providers[args.provider]]) || !(args.voice || approval?.voices?.narr))) {
  throw new Error('Pilih penyedia dan suara, lalu siapkan kredensial lokal sesuai dokumentasi. Belum ada permintaan sintesis yang dikirim.')
}
const safeId = (input) => /^[a-zA-Z0-9_-]+$/.test(input ?? '')
if (args.voice && !safeId(args.voice)) throw new Error('ID suara tidak valid.')

function run(bin, flags) {
  const result = spawnSync(bin, flags, { encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
  if (result.error || result.status !== 0) throw new Error(`${bin}: ${result.error?.message ?? result.stderr?.slice(-1400)}`)
  return result
}

async function request(url, headers, body) {
  const response = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(45_000) })
  if (!response.ok) throw new Error(`${args.provider}: HTTP ${response.status}. Periksa akses, kuota, dan ID suara.`)
  return response
}

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

async function synthesize(spoken, voice) {
  if (!safeId(voice)) throw new Error('ID suara tidak valid.')
  if (args.provider === 'google') {
    const response = await request('https://texttospeech.googleapis.com/v1/text:synthesize', {
      authorization: `Bearer ${process.env.GOOGLE_TTS_ACCESS_TOKEN}`, 'content-type': 'application/json',
      ...(process.env.GOOGLE_TTS_PROJECT ? { 'x-goog-user-project': process.env.GOOGLE_TTS_PROJECT } : {}),
    }, JSON.stringify({ input: { text: spoken }, voice: { languageCode: 'id-ID', name: voice }, audioConfig: { audioEncoding: 'LINEAR16' } }))
    return Buffer.from((await response.json()).audioContent, 'base64')
  }
  if (args.provider === 'azure') {
    const region = process.env.AZURE_SPEECH_REGION ?? 'southeastasia'
    if (!/^[a-z0-9]+$/.test(region)) throw new Error('Region Azure Speech tidak valid.')
    const response = await request(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY, 'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm', 'User-Agent': 'GAMADA-dubbing',
    }, `<speak version="1.0" xml:lang="id-ID"><voice name="${voice}">${escapeXml(spoken)}</voice></speak>`)
    return Buffer.from(await response.arrayBuffer())
  }
  const response = await request(`https://api.elevenlabs.io/v1/text-to-speech/${voice}`, {
    'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json', accept: 'audio/mpeg',
  }, JSON.stringify({ text: spoken, model_id: 'eleven_multilingual_v2', language_code: 'id' }))
  return Buffer.from(await response.arrayBuffer())
}

const catalogPath = 'src/demo-kit/media/dub-catalog.json'
const existing = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : {}
const temp = mkdtempSync(join(tmpdir(), 'gamada-dub-'))
const master = join(temp, 'master.wav')
const silence = join(temp, 'gap.wav')
const normalized = join(temp, 'normalized.wav')
const concatFile = join(temp, 'concat.txt')
const cache = new Map()
const output = sample ? resolve('.shots', fixture ? 'dubbing-fixture' : 'dubbing-sampel', args.provider ?? 'lokal', args.voice ?? 'default') : resolve('public/audio')
const transcode = (flags) => run('ffmpeg', ['-y', '-hide_banner', '-nostdin', ...flags])
const ffSeconds = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]).stdout.trim())
const measured = (file) => {
  const log = transcode(['-i', file, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json', '-f', 'null', '-']).stderr
  const json = log.match(/\{\s*"input_i"[^{}]+\}/)?.[0]
  if (!json) throw new Error('FFmpeg tidak memberi hasil pengukuran loudness.')
  return JSON.parse(json)
}
const clipId = (key) => key.split('/').at(-1)
const concatLine = (path) => `file '${path.replaceAll('\\', '/').replaceAll("'", "'\\''")}'`
const chapterSource = readFileSync('src/demo-kit/tour/chapters.ts', 'utf8')
const durations = new Map([...chapterSource.matchAll(/\bn:\s*(\d+).*?\bduration:\s*(\d+)/gs)].map((m) => [Number(m[1]), Number(m[2]) * 1000]))
durations.set(20, Number(chapterSource.match(/\bSUMMARY_SECONDS = (\d+)/)?.[1]) * 1000)

async function render(key, script, index) {
  const files = []
  const cues = []
  let time = 0
  for (const [i, line] of script.lines.entries()) {
    const input = join(temp, `raw-${index}-${i}.raw`)
    const wav = join(temp, `line-${index}-${i}.wav`)
    const voice = approval?.voices?.[line.speaker] ?? args.voice ?? approval?.voices?.narr
    const spoken = spokenText(line.text)
    if (fixture) {
      transcode(['-loglevel', 'error', '-f', 'lavfi', '-i', `sine=frequency=${530 + i * 45}:sample_rate=48000:duration=1.1`, '-ac', '1', wav])
    } else if (args.wavs) {
      transcode(['-loglevel', 'error', '-i', resolve(args.wavs, key, `${String(i + 1).padStart(2, '0')}.wav`), '-ar', '48000', '-ac', '1', wav])
    } else {
      const textKey = `${voice}\n${spoken}`
      if (!cache.has(textKey)) cache.set(textKey, await synthesize(spoken, voice))
      writeFileSync(input, cache.get(textKey))
      transcode(['-loglevel', 'error', '-i', input, '-ar', '48000', '-ac', '1', wav])
    }
    const length = Math.round(ffSeconds(wav) * 1000)
    if (!Number.isFinite(length) || length < 200) throw new Error(`Durasi kalimat terlalu pendek: ${key}/${i + 1}`)
    cues.push({ startMs: time, endMs: time + length, text: line.text, ...(line.line === undefined ? {} : { line: line.line }) })
    files.push(wav)
    if (i + 1 < script.lines.length) files.push(silence)
    time += length + gapMs
  }
  writeFileSync(concatFile, files.map(concatLine).join('\n') + '\n')
  transcode(['-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', concatFile, '-c:a', 'pcm_s16le', master])
  const m = measured(master)
  const filter = `loudnorm=I=-16:TP=-1.5:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
  transcode(['-loglevel', 'error', '-i', master, '-af', filter, '-ar', '48000', '-ac', '1', normalized])
  const opus = join(temp, `out-${index}.opus`)
  const aac = join(temp, `out-${index}.m4a`)
  transcode(['-loglevel', 'error', '-i', normalized, '-c:a', 'libopus', '-b:a', '56k', opus])
  transcode(['-loglevel', 'error', '-i', normalized, '-c:a', 'aac', '-b:a', '56k', '-movflags', '+faststart', aac])
  const durationMs = Math.round(ffSeconds(normalized) * 1000)
  const limit = key.startsWith('tour/') ? durations.get(Number(clipId(key).slice(3))) : Infinity
  if (!limit) throw new Error(`Batas durasi tidak ditemukan: ${key}`)
  if (durationMs > limit) throw new Error(`${key}: durasi ${durationMs} ms melebihi ${limit} ms.`)
  const lufs = [opus, aac].map((file) => Number(measured(file).input_i))
  if (lufs.some((v) => !Number.isFinite(v) || Math.abs(-16 - v) > 1)) throw new Error(`${key}: loudness ${lufs.join(', ')} LUFS.`)
  if ([opus, aac].some((file) => Math.abs(ffSeconds(file) * 1000 - cues.at(-1).endMs) > 100)) throw new Error(`${key}: cue terakhir meleset.`)
  return { key, opus, aac, track: { durationMs, voice: args.wavs ? 'human' : 'ai', cues, ...(script.transcript ? { transcript: script.transcript } : {}) }, lufs }
}

try {
  transcode(['-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', String(gapMs / 1000), silence])
  const rendered = []
  for (const [i, [key, script]] of selected.entries()) rendered.push(await render(key, script, i))
  for (const { key, opus, aac, track, lufs } of rendered) {
    const dest = join(output, key)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(opus, `${dest}.opus`)
    copyFileSync(aac, `${dest}.m4a`)
    writeFileSync(`${dest}.json`, JSON.stringify(track, null, 2) + '\n')
    existing[key] = track
    console.log(`${key}: ${track.durationMs} ms · ${lufs.join(' / ')} LUFS`)
  }
  if (!sample) writeFileSync(catalogPath, JSON.stringify(existing, null, 2) + '\n')
} finally {
  if (dirname(resolve(temp)) === resolve(tmpdir()) && basename(temp).startsWith('gamada-dub-')) rmSync(temp, { recursive: true, force: true })
}

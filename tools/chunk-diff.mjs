// node tools/chunk-diff.mjs [baseline=dist/assets] [candidate=.shots/t14-con/dist/assets]
// Tahap 14: gzip -9 per chunk name (hash stripped), baseline vs a private build; prints every chunk that changed + the total.
// Build the candidate with: npx vite build --outDir .shots/t14-<label>/dist --emptyOutDir (under the mutex; never into dist/).
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const [a = 'dist/assets', b = '.shots/t14-con/dist/assets'] = process.argv.slice(2)
const load = (dir) => {
  const m = new Map()
  for (const f of readdirSync(dir)) {
    if (!/\.(js|json)$/.test(f)) continue
    const key = f.replace(/-[A-Za-z0-9_-]{8}\.(js|json)$/, '.$1')
    const gz = gzipSync(readFileSync(`${dir}/${f}`), { level: 9 }).length
    m.set(key, (m.get(key) ?? 0) + gz)
  }
  return m
}
const A = load(a)
const B = load(b)
const keys = [...new Set([...A.keys(), ...B.keys()])].sort()
let tot = 0
for (const k of keys) {
  const d = (B.get(k) ?? 0) - (A.get(k) ?? 0)
  if (d !== 0) {
    console.log(`${String(d).padStart(7)}  ${k}  (${A.get(k) ?? '-'} → ${B.get(k) ?? '-'})`)
    tot += d
  }
}
console.log('total', tot)

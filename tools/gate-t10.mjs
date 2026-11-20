#!/usr/bin/env node
/**
 * tools/gate-t10.mjs — Tahap 10 old-name gate (spec docs/PROMPT-VSCODE-TAHAP9-16.md §5.2, plan docs/build/tahap10-plan.md).
 *
 * Runs the two §5.2 gates CASE-INSENSITIVELY (the spec's grep is case-sensitive, so "Sedang dibangun" or
 * "Now part of" would slip through):
 *   1. content: every text file under src public server/ai-proxy/prompts index.html tests, line by line, against
 *      CONTENT_TERMS (the §5.2 pattern + the task's extra phrases + spacing/EN variants from rencana §H);
 *   2. names:   every file and folder path under src public against PATH_TERMS (the §5.2 `find -iregex`).
 * Only the documented exceptions apply (EXCEPTIONS below, also listed in the Tahap 10 report):
 *   - redirect paths (karya/…, tools/…, panel/…) in the redirect sources and the redirect test;
 *   - `line-through` that is not decoration of an old name, per file with a maximum count.
 * (The fictional outlet "Lensa Kalangan" was renamed "Sorot Kalangan" in Tahap 10, so it needs no exception any more.)
 * Internal build-stage wording ("menyusul di tahap", "(demo tahap N)", "full demo coming", …) FAILS the gate since the
 * Tahap 10 fix round; the remaining advisory terms ("segera hadir", "coming soon", …) are printed as WARN only.
 *
 * Usage: node tools/gate-t10.mjs [--json]      exit 0 = clean, 1 = hits remain.
 * The term lists are exported for the DOM crawl in tests/e2e/tahap10/*.spec.ts, so the old names are written down
 * in ONE place outside the scanned folders (a test that spelled them out would trip this gate itself).
 * Regexes are written here with an editor on purpose: never pass them through a shell (\b would become a backspace).
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))

/** Retired product names (and spacing variants). Also used by the DOM crawl. */
export const OLD_NAME_TERMS = [
  { id: 'ScrapPulse', source: String.raw`scrap[\s_-]?pulse` },
  { id: 'KasirKu', source: String.raw`kasir[\s_-]?ku\b` },
  { id: 'GymKuy', source: String.raw`gym[\s_-]?kuy` },
  { id: 'Fokusin', source: String.raw`\bfokusin\b` },
  { id: 'Racunin', source: String.raw`\bracunin\b` },
  { id: 'Jajan.in', source: String.raw`\bjajan\.?in\b` },
  { id: 'SmartCast', source: String.raw`smart[\s_-]?cast` },
  { id: 'GoKantin', source: String.raw`gokantin|\bgo[\s_-]+kantin` },
  { id: 'Kopi Senja', source: String.raw`kopi[\s_-]?senja` },
  { id: 'Tiket.in', source: String.raw`\btiket\.?in\b` },
  { id: 'LENSA', source: String.raw`\blensa\b` },
  { id: 'PhoneFarm', source: String.raw`phone[\s_-]?farm` },
  { id: 'Sistem Automasi', source: String.raw`sistem[\s_-]?automasi` },
]

/** Phrases that explain an old name or leak internal build stages to visitors. Also used by the DOM crawl. */
export const OLD_PHRASE_TERMS = [
  { id: 'sedang dibangun', source: String.raw`sedang\s+dibangun` },
  { id: 'hadir di tahap', source: String.raw`hadir\s+di\s+tahap` },
  { id: 'formerly', source: String.raw`\bformerly\b` },
  { id: 'now part of', source: String.raw`now\s+part\s+of` },
  { id: 'dulu bernama', source: String.raw`dulu\s+bernama` },
  { id: 'kini bagian dari', source: String.raw`kini\s+bagian\s+dari` },
  { id: 'being built', source: String.raw`being\s+built` },
  { id: 'arrives in stage', source: String.raw`arrives\s+in\s+stage` },
  { id: 'portofolio lama', source: String.raw`portofolio\s+lama` },
  { id: 'earlier portfolio', source: String.raw`earlier\s+portfolio` },
  // internal build-stage wording shown to visitors (skeptic S2-3/S2-4, critic C8 of the Tahap 10 verification)
  { id: 'menyusul di tahap', source: String.raw`menyusul\s+di\s+tahap` },
  { id: '(demo tahap', source: String.raw`\(demo\s+tahap` },
  { id: 'later (demo) stage', source: String.raw`later\s+(?:demo\s+)?stage` },
  { id: '(stage N demo)', source: String.raw`\(stage\s+[^)]*demo\)` },
  { id: 'demo penuh menyusul', source: String.raw`demo\s+penuh\s+menyusul` },
  { id: 'full demo coming', source: String.raw`full\s+demo\s+coming` },
]

/** Source-only terms (class names, i18n keys, CSS): never visible as text, so not part of the DOM crawl. */
const CODE_TERMS = [
  { id: 'karya-merged', source: String.raw`karya-merged` },
  { id: 'nowPartOf', source: String.raw`nowPartOf` },
  { id: 'line-through', source: String.raw`line-through` },
  // the §5.2 pattern VERBATIM (case-sensitive, as the spec writes it; line-through is covered above): guarantees this
  // gate is a strict superset of the spec's grep, whatever word boundaries the case-insensitive terms use
  {
    id: '§5.2',
    flags: 'g',
    source: String.raw`ScrapPulse|KasirKu|GymKuy|Fokusin|Racunin|Jajan\.in|SmartCast|GoKantin|Kopi Senja|Tiket\.in|\bLENSA\b|PhoneFarm|Sistem Automasi|karya-merged|nowPartOf|sedang dibangun|hadir di tahap|formerly|now part of|dulu bernama`,
  },
]

export const CONTENT_TERMS = [...OLD_NAME_TERMS, ...OLD_PHRASE_TERMS, ...CODE_TERMS]

/** §5.2 `find src public -iregex ".*\(gymkuy\|…\|karya\).*"`, plus the dotted / dashed spellings. */
export const PATH_TERMS = [
  'gymkuy', 'fokusin', 'racunin', 'jajanin', 'jajan\\.in', 'smartcast', 'gokantin', 'kopi-senja', 'kopi_senja', 'tiketin',
  'tiket\\.in', 'lensa', 'phonefarm', 'phone-farm', 'kasirku', 'scrappulse', 'scrap-pulse', 'karya',
]

/** Advisory only (printed, never fails): "coming soon" wording that a later stage (T13) still has to rewrite. */
const ADVISORY_TERMS = [
  { id: 'segera hadir', source: String.raw`segera\s+hadir` },
  { id: 'coming soon', source: String.raw`coming\s+soon` },
  { id: 'fase berikutnya', source: String.raw`fase\s+berikutnya` },
  { id: 'later phase', source: String.raw`later\s+phase` },
]

/* ------------------------------------------------------------------------------------------------ exceptions */

/**
 * Phrases removed from every line / DOM text before matching (documented false positives). Empty since the Tahap 10
 * fix round: the only entry ("Lensa Kalangan", a fictional outlet) was renamed in world/texts.ts.
 * @type {{ source: string, why: string }[]}
 */
export const ALLOWED_PHRASES = []

/** Files whose redirect PATHS may name an old item (spec §5.2: "path redirect di router.tsx, routeLoaders.ts, tes redirect"). */
const REDIRECT_FILES = ['src/router.tsx', 'src/routeLoaders.ts', 'tests/e2e/tahap10/redirects.spec.ts']
/** A legacy URL path segment pair: karya/<x>, tools/<x>, panel/<x>. Only these tokens are excused, the rest of the line is still checked. */
const REDIRECT_PATH = String.raw`\b(?:karya|tools|panel)\/[a-z0-9._-]+`

/** Legitimate `line-through` (not decoration of an old name): file → max occurrences. */
const LINE_THROUGH_OK = {
  'src/demo-kit/ui/calendar.css': { max: 1, why: '.dk-cal-ev.is-done: a finished agenda item' },
  'src/demos/sapa-warga/sapa-warga.css': { max: 1, why: '.dk-sw-slot.is-full b: a fully booked service slot' },
}

export const EXCEPTIONS = {
  allowedPhrases: ALLOWED_PHRASES.map((p) => `${p.source}: ${p.why}`),
  redirectFiles: REDIRECT_FILES.map((f) => `${f}: redirect path tokens matching ${REDIRECT_PATH}`),
  lineThrough: Object.entries(LINE_THROUGH_OK).map(([f, v]) => `${f} (max ${v.max}): ${v.why}`),
}

/* ------------------------------------------------------------------------------------------------ matching */

const allowedRe = () => new RegExp(ALLOWED_PHRASES.length ? ALLOWED_PHRASES.map((p) => p.source).join('|') : '(?!)', 'gi')

/**
 * Every old-name / old-phrase hit in `text` (case-insensitive), after removing the allowed phrases.
 * Returns [{ id, match, at }] with a short context snippet. Used by the DOM crawl (names + phrases only).
 */
export function findOldNames(text, terms = [...OLD_NAME_TERMS, ...OLD_PHRASE_TERMS]) {
  const clean = String(text).replace(allowedRe(), (m) => ' '.repeat(m.length))
  const hits = []
  for (const t of terms) {
    const re = new RegExp(t.source, 'gi')
    for (const m of clean.matchAll(re)) {
      const i = m.index ?? 0
      hits.push({ id: t.id, match: m[0], at: clean.slice(Math.max(0, i - 40), i + m[0].length + 40).replace(/\s+/g, ' ').trim() })
    }
  }
  return hits
}

const TEXT_EXT = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'mts', 'cts', 'css', 'html', 'htm', 'json', 'md', 'txt', 'svg', 'xml', 'webmanifest',
  'yml', 'yaml', 'csv', 'glsl', 'vert', 'frag',
])
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.e2e', 'test-results'])

function walk(abs, out) {
  if (!existsSync(abs)) return out
  const st = statSync(abs)
  if (st.isFile()) {
    out.files.push(abs)
    return out
  }
  for (const name of readdirSync(abs)) {
    if (SKIP_DIRS.has(name)) continue
    const p = join(abs, name)
    const s = statSync(p)
    if (s.isDirectory()) {
      out.dirs.push(p)
      walk(p, out)
    } else out.files.push(p)
  }
  return out
}

const rel = (abs) => relative(ROOT, abs).split('\\').join('/')
const ext = (p) => {
  const i = p.lastIndexOf('.')
  return i < 0 || i < p.lastIndexOf('/') ? '' : p.slice(i + 1).toLowerCase()
}

/** Gate 1: content. Returns { fail: [...], warn: [...] } with "path:line: [term] text" entries. */
export function contentGate(roots = ['src', 'public', 'server/ai-proxy/prompts', 'index.html', 'tests']) {
  const fail = []
  const warn = []
  const lineThroughSeen = {}
  const redirectRe = new RegExp(REDIRECT_PATH, 'gi')
  const allowRe = allowedRe()
  for (const r of roots) {
    const { files } = walk(join(ROOT, r), { files: [], dirs: [] })
    for (const abs of files) {
      const path = rel(abs)
      if (!TEXT_EXT.has(ext(path))) continue
      const lines = readFileSync(abs, 'utf8').split(/\r?\n/)
      lines.forEach((raw, i) => {
        let line = raw.replace(allowRe, (m) => ' '.repeat(m.length))
        if (REDIRECT_FILES.includes(path)) line = line.replace(redirectRe, (m) => ' '.repeat(m.length))
        const ids = []
        for (const t of CONTENT_TERMS) {
          const re = new RegExp(t.source, t.flags ?? 'gi')
          for (const m of line.matchAll(re)) {
            if (/^line-through$/i.test(m[0]) && LINE_THROUGH_OK[path]) {
              // the verbatim §5.2 term does not include line-through, so each occurrence is counted once
              lineThroughSeen[path] = (lineThroughSeen[path] ?? 0) + 1
              if (lineThroughSeen[path] <= LINE_THROUGH_OK[path].max) continue
            }
            if (!ids.includes(t.id)) ids.push(t.id)
          }
        }
        if (ids.length) fail.push(`${path}:${i + 1}: [${ids.join(', ')}] ${raw.trim().slice(0, 160)}`)
        for (const t of ADVISORY_TERMS) {
          if (new RegExp(t.source, 'i').test(line)) warn.push(`${path}:${i + 1}: [${t.id}] ${raw.trim().slice(0, 160)}`)
        }
      })
    }
  }
  return { fail, warn }
}

/** Gate 2: file and folder names under src and public (case-insensitive, no exceptions). */
export function pathGate(roots = ['src', 'public']) {
  const re = new RegExp(PATH_TERMS.join('|'), 'i')
  const out = []
  for (const r of roots) {
    const { files, dirs } = walk(join(ROOT, r), { files: [], dirs: [] })
    for (const abs of [...dirs, ...files]) {
      const path = rel(abs)
      if (re.test(path)) out.push(path)
    }
  }
  return out.sort()
}

function main() {
  const json = process.argv.includes('--json')
  const { fail, warn } = contentGate()
  const paths = pathGate()
  if (json) {
    console.log(JSON.stringify({ content: fail, paths, advisory: warn, exceptions: EXCEPTIONS }, null, 2))
  } else {
    console.log('gate-t10 · 1/2 content (case-insensitive) over src public server/ai-proxy/prompts index.html tests')
    for (const h of fail) console.log(`  FAIL ${h}`)
    console.log(`  → ${fail.length} hit(s)`)
    console.log('gate-t10 · 2/2 file and folder names over src public')
    for (const p of paths) console.log(`  FAIL ${p}`)
    console.log(`  → ${paths.length} hit(s)`)
    if (warn.length) {
      console.log(`advisory (does not fail; later-stage wording): ${warn.length}`)
      for (const w of warn) console.log(`  WARN ${w}`)
    }
    console.log('documented exceptions:')
    for (const e of [...EXCEPTIONS.redirectFiles, ...EXCEPTIONS.lineThrough, ...EXCEPTIONS.allowedPhrases]) console.log(`  - ${e}`)
    console.log(fail.length + paths.length === 0 ? 'gate-t10: PASS (empty)' : 'gate-t10: FAIL')
  }
  process.exitCode = fail.length + paths.length === 0 ? 0 : 1
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()

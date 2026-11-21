/**
 * Motion CSS bridge self-test (Tahap 13, contract docs/build/tahap13-contract.md §4). Run from the repo root:
 *   npx tsx src/lib/__tests__/motion-css.selftest.ts          → fails when motion-tokens.css differs from CSS_MOTION
 *   npx tsx src/lib/__tests__/motion-css.selftest.ts --write  → regenerates src/demo-kit/ui/motion-tokens.css
 */
import { CSS_MOTION } from '../motion'

const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as {
  readFileSync(p: URL, enc: 'utf8'): string
  writeFileSync(p: URL, s: string): void
}
const { argv, exit } = (globalThis as unknown as { process: { argv: string[]; exit(n: number): never } }).process
const FILE = new URL('../../demo-kit/ui/motion-tokens.css', import.meta.url)
const NL = String.fromCharCode(10)

const ms = (s: number) => `${Math.round(s * 1000)}ms`
/** CSS names are kebab-case: scrollTo → scroll-to */
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
export function renderCss(): string {
  const lines = [
    '/*',
    ' * GENERATED from CSS_MOTION in src/lib/motion.ts — do not edit by hand. Regenerate and check:',
    ' *   npx tsx src/lib/__tests__/motion-css.selftest.ts --write',
    ' * Use in touched CSS only: transition: transform var(--dur-panel) var(--ease-out), opacity var(--dur-panel) var(--ease-out);',
    ' * Reduced motion keeps the same names: components shorten to --dur-fade themselves (motionMode()).',
    ' */',
    ':root {',
    ...Object.entries(CSS_MOTION.dur).map(([k, v]) => `  --dur-${kebab(k)}: ${ms(v)};`),
    ...Object.entries(CSS_MOTION.ease).map(([k, v]) => `  --ease-${kebab(k)}: cubic-bezier(${v.split(',').join(', ')});`),
    '}',
    '',
  ]
  return lines.join(NL)
}

const want = renderCss()
if (argv.includes('--write')) {
  fs.writeFileSync(FILE, want)
  console.log('wrote src/demo-kit/ui/motion-tokens.css')
  exit(0)
}
const norm = (s: string) => s.split(String.fromCharCode(13)).join('')
const have = (() => {
  try {
    return norm(fs.readFileSync(FILE, 'utf8'))
  } catch {
    return ''
  }
})()
const vars = (s: string) => new Map([...s.matchAll(/--((?:dur|ease)-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
const a = vars(want)
const b = vars(have)
let fails = 0
for (const [k, v] of a) if (b.get(k) !== v) (fails++, console.error(`✗ --${k}: css ${b.get(k) ?? '(missing)'} ≠ motion.ts ${v}`))
for (const k of b.keys()) if (!a.has(k)) (fails++, console.error(`✗ --${k} is in the css but not in CSS_MOTION`))
if (!fails && have !== want) (fails++, console.error('✗ motion-tokens.css is not the generated text (run with --write)'))
console.log(fails ? `✗ motion css bridge: ${fails} difference(s)` : `✓ motion css bridge: ${a.size} custom properties match CSS_MOTION`)
exit(fails ? 1 : 0)

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { tourScripts } from './tour.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const prop = (node, name) => node.properties?.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === name)?.initializer
const literal = (node) => node && ts.isStringLiteralLike(node) ? node.text : undefined

export const pronunciation = {
  Bojonegoro: 'Bo-jo-ne-go-ro', Beringharjo: 'Be-ring-har-jo', Gendol: 'Gen-dol',
  'Kulon Progo': 'Ku-lon Pro-go', Gunungkidul: 'Gunung Kidul', kapanewon: 'ka-pa-ne-won',
  kalurahan: 'ka-lu-ra-han', Sermo: 'Ser-mo', BPBD: 'be-pe-be-de', OPD: 'o-pe-de',
  UMKM: 'u-em-ka-em', DIY: 'de-i-ye', AI: 'a-i', Kominfo: 'Ko-min-fo',
  PUPR: 'pe-u-pe-er', NIK: 'en-i-ka', KYB: 'ka-ye-be', PO: 'pesanan pembelian',
}

const ban = /\b(sih|lho|dong|yang mana|dengan demikian|hal ini|selain itu|memungkinkan|memastikan|solusi|inovatif|terintegrasi|canggih|revolusioner|mulus|di era digital|pernahkah anda|tentu saja|mari kita jelajahi)\b/i

export function splitSentences(text) {
  return text.trim().split(/(?<=[.!?])\s+(?=[“"'A-ZÀ-Ö])/u).flatMap((sentence) => {
    if (sentence.trim().split(/\s+/).length <= 18) return [sentence]
    return sentence.split(/;\s+|(?<=\w),\s+(?=lalu\b|setelah itu\b|jadi\b|karena itu\b)/iu).map((part) => {
      const s = part.trim()
      return s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.')
    })
  }).filter(Boolean)
}

function storyLines(slug) {
  const path = join(root, 'src', 'demos', slug, 'story.ts')
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  const lines = []
  function visit(node) {
    if (ts.isObjectLiteralExpression(node) && literal(prop(node, 'k')) === 'say') {
      const id = literal(prop(node, 'audio'))
      const text = literal(prop(prop(node, 'text') ?? {}, 'id'))
      if (!id || !text) throw new Error(`Slot suara ${slug} di baris ${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} harus memiliki ID dan teks Indonesia.`)
      const speaker = literal(prop(node, 'speaker')) ?? 'narr'
      lines.push({ id, speaker, text })
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return lines
}

export function loadScripts() {
  const scripts = new Map()
  for (const [region, chapters] of Object.entries(tourScripts)) {
    if (chapters.length !== 20) throw new Error(`${region}: jumlah bab harus 20.`)
    chapters.forEach((lines, i) => {
      const key = `tour/${region}/id/ch-${String(i + 1).padStart(2, '0')}`
      const sentences = lines.flatMap(splitSentences)
      for (const line of sentences) {
        if (ban.test(line) || line.split(/\s+/).length > 18 || /\d|[{}]/.test(line)) throw new Error(`${key}: ${line}`)
      }
      scripts.set(key, { lines: sentences.map((text) => ({ speaker: 'narr', text })) })
    })
  }
  for (const slug of readdirSync(join(root, 'src', 'demos'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    let lines
    try { lines = storyLines(slug) } catch (error) { if (error.code === 'ENOENT') continue; throw error }
    for (const { id, speaker, text } of lines) {
      for (const region of ['bojonegoro', 'diy']) {
        const local = region === 'diy' ? text.replace(/Kepala Daerah/g, 'Sekda DIY').replace(/\bBupati\b/g, 'Sekda DIY') : text
        const key = `demo/${slug}/id/${region}/${id}`
        if (scripts.has(key)) throw new Error(`Slot suara ganda: ${key}`)
        scripts.set(key, { lines: splitSentences(local).map((text) => ({ speaker, text })) })
      }
    }
  }
  return scripts
}

export function spokenText(text) {
  const words = Object.entries(pronunciation).reduce((value, [written, spoken]) => value.replace(new RegExp(`\\b${written}\\b`, /^[A-Z]+$/.test(written) ? 'g' : 'gi'), spoken), text)
  return words.replace(/\b(Rp\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(\s*%)?/giu, (_all, rp, whole, fraction, pct) => {
    const number = Number(whole.replaceAll('.', ''))
    const digits = (s) => [...s].map((d) => small[Number(d)]).join(' ')
    const value = Number.isSafeInteger(number) && !/^0\d/.test(whole) ? count(number) : digits(whole.replaceAll('.', ''))
    return value + (fraction ? ` koma ${digits(fraction)}` : '') + (rp ? ' rupiah' : '') + (pct ? ' persen' : '')
  })
}

const small = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
function count(n) {
  if (n < 12) return small[n]
  if (n < 20) return `${count(n - 10)} belas`
  for (const [unit, word, one] of [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1000, 'ribu', 'seribu'], [100, 'ratus', 'seratus'], [10, 'puluh']]) {
    if (n < unit) continue
    const leading = Math.floor(n / unit)
    const rest = n % unit
    return (leading === 1 && one ? one : `${count(leading)} ${word}`) + (rest ? ` ${count(rest)}` : '')
  }
}

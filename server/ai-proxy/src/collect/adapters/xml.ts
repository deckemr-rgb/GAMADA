/**
 * collect/adapters/xml.ts — a small, tolerant RSS 2.0 / RSS 1.0 / Atom reader written by hand (no dependency).
 *
 * It reads only what the collector stores (spec §7.3): title, link, the short `<description>` / `<summary>` and the
 * date. `content:encoded` and Atom `<content>` (full article text) are never read. Malformed markup is tolerated:
 * an unmatched close tag is ignored and an unclosed element ends at its parent's end.
 *
 * This file has no runtime imports on purpose, so tools/radar-netcheck.mjs can load it with Node's type stripping.
 */

export interface XNode {
  /** element name as written, with its namespace prefix ('dc:date'); '#doc' for the root */
  name: string
  attrs: Record<string, string>
  children: XNode[]
  /** concatenated text and CDATA of this element (entities decoded), without the children's text */
  text: string
}

export interface FeedItem {
  title: string
  link: string
  /** raw `<description>` / `<summary>` (may hold HTML); '' when absent */
  description: string
  /** the date string as published (pubDate / dc:date / published / updated); null when absent */
  published: string | null
  guid: string | null
}
export interface Feed {
  format: 'rss' | 'rdf' | 'atom'
  title: string
  /** channel `<language>`, lower case ('id', 'en-us'); null when absent */
  language: string | null
  items: FeedItem[]
}

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', bull: '•', middot: '·', copy: '©',
  reg: '®', trade: '™', eacute: 'é', egrave: 'è', agrave: 'à', ouml: 'ö', uuml: 'ü', auml: 'ä', deg: '°',
}

/** decode XML / common HTML entities; unknown named entities are kept as written */
export function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return ''
      // control characters never reach the store
      if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) return ''
      return String.fromCodePoint(code)
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m
  })
}

function parseAttrs(src: string): Record<string, string> {
  const out: Record<string, string> = {}
  const re = /([^\s=/]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const k = m[1]
    if (k) out[k] = decodeEntities(m[3] ?? m[4] ?? m[5] ?? '')
  }
  return out
}

/** parse an XML document into a light tree; never throws on malformed input */
export function parseXml(src: string): XNode {
  const root: XNode = { name: '#doc', attrs: {}, children: [], text: '' }
  const stack: XNode[] = [root]
  const top = () => stack[stack.length - 1] ?? root
  let i = 0
  const n = src.length
  while (i < n) {
    const lt = src.indexOf('<', i)
    if (lt < 0) {
      top().text += decodeEntities(src.slice(i))
      break
    }
    if (lt > i) top().text += decodeEntities(src.slice(i, lt))
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4)
      i = end < 0 ? n : end + 3
    } else if (src.startsWith('<![CDATA[', lt)) {
      const end = src.indexOf(']]>', lt + 9)
      top().text += src.slice(lt + 9, end < 0 ? n : end)
      i = end < 0 ? n : end + 3
    } else if (src.startsWith('<?', lt)) {
      const end = src.indexOf('?>', lt + 2)
      i = end < 0 ? n : end + 2
    } else if (src.startsWith('<!', lt)) {
      const end = src.indexOf('>', lt + 2)
      i = end < 0 ? n : end + 1
    } else if (src.startsWith('</', lt)) {
      const end = src.indexOf('>', lt + 2)
      const name = src.slice(lt + 2, end < 0 ? n : end).trim()
      // pop to the nearest open element of that name; an unmatched close tag is ignored
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k]?.name === name) {
          stack.length = k
          break
        }
      }
      i = end < 0 ? n : end + 1
    } else {
      // open tag: find its end outside quotes
      let j = lt + 1
      let q: string | null = null
      while (j < n) {
        const c = src[j]
        if (q) {
          if (c === q) q = null
        } else if (c === '"' || c === "'") q = c
        else if (c === '>') break
        j++
      }
      const raw = src.slice(lt + 1, j)
      const selfClose = raw.endsWith('/')
      const body = selfClose ? raw.slice(0, -1) : raw
      const sp = body.search(/\s/)
      const name = (sp < 0 ? body : body.slice(0, sp)).trim()
      if (!name || !/^[A-Za-z_]/.test(name)) {
        // a stray '<' in text
        top().text += '<'
        i = lt + 1
        continue
      }
      const node: XNode = { name, attrs: sp < 0 ? {} : parseAttrs(body.slice(sp)), children: [], text: '' }
      top().children.push(node)
      if (!selfClose) stack.push(node)
      i = j + 1
    }
  }
  return root
}

const localName = (name: string) => {
  const c = name.indexOf(':')
  return c < 0 ? name : name.slice(c + 1)
}
const child = (el: XNode, name: string): XNode | undefined => el.children.find((c) => c.name === name)
const childLocal = (el: XNode, name: string): XNode | undefined => el.children.find((c) => localName(c.name) === name && !c.name.startsWith('content:'))
const textOf = (el: XNode | undefined): string => (el ? el.text.trim() : '')

function findFirst(el: XNode, pred: (x: XNode) => boolean, depth = 0): XNode | undefined {
  if (pred(el)) return el
  if (depth > 4) return undefined
  for (const c of el.children) {
    const hit = findFirst(c, pred, depth + 1)
    if (hit) return hit
  }
  return undefined
}

function rssItem(it: XNode): FeedItem {
  const link = textOf(child(it, 'link')) || child(it, 'link')?.attrs.href || ''
  const guidEl = child(it, 'guid')
  const guid = textOf(guidEl) || null
  const permaGuid = guid && guidEl?.attrs.isPermaLink !== 'false' && /^https?:\/\//.test(guid) ? guid : ''
  return {
    title: textOf(child(it, 'title')),
    link: link || permaGuid,
    description: textOf(child(it, 'description')),
    published: textOf(child(it, 'pubDate')) || textOf(child(it, 'dc:date')) || null,
    guid,
  }
}

function atomItem(e: XNode): FeedItem {
  const links = e.children.filter((c) => c.name === 'link')
  const alt = links.find((l) => !l.attrs.rel || l.attrs.rel === 'alternate') ?? links[0]
  return {
    title: textOf(child(e, 'title')),
    link: alt?.attrs.href ?? textOf(alt),
    // Atom <content> is the full text and is never read; only the summary
    description: textOf(child(e, 'summary')),
    published: textOf(child(e, 'published')) || textOf(child(e, 'updated')) || null,
    guid: textOf(child(e, 'id')) || null,
  }
}

/** read a feed; throws Error('not a feed') when the document is no RSS / RDF / Atom (e.g. an HTML error page) */
export function parseFeed(src: string): Feed {
  const doc = parseXml(src)
  const atom = findFirst(doc, (x) => localName(x.name) === 'feed')
  if (atom && atom.children.some((c) => c.name === 'entry')) {
    return {
      format: 'atom',
      title: textOf(child(atom, 'title')),
      language: (atom.attrs['xml:lang'] ?? '').toLowerCase() || null,
      items: atom.children.filter((c) => c.name === 'entry').map(atomItem),
    }
  }
  const rss = findFirst(doc, (x) => x.name === 'rss')
  const rdf = findFirst(doc, (x) => localName(x.name) === 'RDF')
  const channel = rss ? child(rss, 'channel') : rdf ? childLocal(rdf, 'channel') : undefined
  if (!channel && !rdf) {
    if (atom) return { format: 'atom', title: textOf(child(atom, 'title')), language: null, items: [] }
    throw new Error('not a feed')
  }
  // RSS 2.0 items live in <channel>; RSS 1.0 (RDF) items are siblings of <channel>
  const holder = rss ? channel : rdf
  const items = (holder?.children ?? []).filter((c) => c.name === 'item')
  const lang = textOf(channel ? child(channel, 'language') : undefined) || textOf(channel ? child(channel, 'dc:language') : undefined)
  return {
    format: rss ? 'rss' : 'rdf',
    title: textOf(channel ? child(channel, 'title') : undefined),
    language: lang ? lang.toLowerCase() : null,
    items: items.map(rssItem),
  }
}

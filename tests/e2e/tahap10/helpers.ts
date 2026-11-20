/**
 * Tahap 10 helpers: read everything a visitor can see or hear on the rendered page (text nodes incl. closed menus and
 * dropdown panels, document.title, meta description / Open Graph, aria-label, title, alt, placeholder) and match it
 * against the retired names and phrases. The term list lives in tools/gate-t10.mjs (outside the folders that gate
 * scans), so no spec spells an old name out.
 */
import type { Page } from '@playwright/test'
// @ts-ignore plain ESM tool without type declarations (tests are not part of tsc's include)
import { findOldNames } from '../../../tools/gate-t10.mjs'

export interface OldNameHit {
  id: string
  match: string
  at: string
}

/** Text of the rendered page as the visitor gets it (CSS text-transform ignored: textContent, not innerText). */
export function visibleCorpus(page: Page): Promise<string> {
  return page.evaluate(() => {
    const parts: string[] = [document.title]
    for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"]')) {
      parts.push(m.content)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        const tag = n.parentElement?.tagName
        return tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
      },
    })
    for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.nodeValue ?? '')
    for (const el of document.body.querySelectorAll('[aria-label], [title], [alt], [placeholder], [aria-description], [aria-roledescription]')) {
      for (const a of ['aria-label', 'title', 'alt', 'placeholder', 'aria-description', 'aria-roledescription']) {
        const v = el.getAttribute(a)
        if (v) parts.push(v)
      }
    }
    return parts.join('\n')
  })
}

/** Old names / phrases on the current page, case-insensitive (empty = clean). */
export async function oldNameHits(page: Page): Promise<OldNameHit[]> {
  return findOldNames(await visibleCorpus(page)) as OldNameHit[]
}

/** "label: [term] …context…" lines for an assertion message. */
export const describeHits = (label: string, hits: OldNameHit[]): string[] => hits.map((h) => `${label}: [${h.id}] …${h.at}…`)

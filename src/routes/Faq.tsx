/**
 * /faq — every shared FAQ entry (content/faq.ts) in the shared Accordion, plus the "ask us directly" WhatsApp card.
 * Item ids are the bare entry ids, so /faq#biaya deep-links and opens that answer (the home preview prefixes its ids
 * with `faq-`, so the two never collide). Copy: t.pages.faq (hero) and t.home.faqPreview (ask card), ID + EN.
 */
import { useMemo } from 'react'
import { useI18n } from '../lib/i18n'
import { faqFor } from '../content/faq'
import { waLink } from '../content/site'
import PageShell from '../components/PageShell'
import Accordion, { type AccordionItem } from '../components/ui/Accordion'
import { ButtonLink, WaIcon } from '../components/ui/Button'
import '../styles/sections/faq-preview.css'

export default function Faq() {
  const { t, lang } = useI18n()
  const p = t.pages.faq
  const ask = t.home.faqPreview

  const items = useMemo<AccordionItem[]>(
    () =>
      faqFor(lang).map((e) => ({
        id: e.id,
        q: e.q,
        a: (
          <>
            {e.a.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </>
        ),
      })),
    [lang],
  )

  return (
    <PageShell eyebrow={p.eyebrow} title={p.title} lead={p.lead}>
      <div className="faq-page">
        <div className="faq-page-list">
          <Accordion items={items} />
        </div>
        <aside className="faqp-ask faq-page-ask" aria-labelledby="faq-ask-title">
          <svg className="faqp-ask-art" viewBox="0 0 160 80" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
            <circle cx="112" cy="50" r="20" />
            <path d="M0 80c26-18 50-26 76-22s40 12 58 8 18-8 26-8v22H0Z" />
            <path d="M40 80c22-10 44-14 66-10s34 6 54 2v8H40Z" />
          </svg>
          <h2 id="faq-ask-title" className="faqp-ask-title">
            {ask.askTitle}
          </h2>
          <p className="faqp-ask-body">{ask.askBody}</p>
          <ButtonLink href={waLink(ask.askPrefill)} variant="wa" icon={<WaIcon />}>
            {ask.askCta}
            <span className="sr-only"> {ask.newTab}</span>
          </ButtonLink>
        </aside>
      </div>
    </PageShell>
  )
}

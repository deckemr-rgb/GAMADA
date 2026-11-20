/** Home section copy: scenes (EN). Must have exactly the shape of the Indonesian copy in ./scenes.ts. */
import type { scenes as idCopy } from './scenes'

export const scenes: typeof idCopy = {
  hero: {
    name: 'Explore',
    badge: 'An AI product ecosystem for local governments and businesses',
    title: 'Ideas, made real.',
    body: 'GAMADA Inti and 17 AI products in three ecosystems help local governments and businesses work from the same regional data, from the first idea to everyday use.',
    ctaPrimary: 'Consult on WhatsApp',
    ctaSecondary: 'See the ecosystem demos',
    demoNote: 'Interactive demos · try them right in your browser',
    waPrefill: 'Hi GAMADA, I have a project idea and would like a free consultation.',
  },
  tranquility: {
    name: 'Tranquility',
    eyebrow: 'A calm, transparent process',
    title: 'Tranquility',
    body: 'No drama and no hidden costs. You see progress every week, try the demo yourself, and always know what we are working on.',
    cta: 'Read the FAQ',
  },
  biodiversity: {
    name: 'Biodiversity',
    eyebrow: 'A product ecosystem',
    title: 'Biodiversity',
    body: 'Local government, business and the local market connected like a living forest. One foundation, three ecosystems, 17 AI products.',
    cta: 'Explore the ecosystem',
  },
}

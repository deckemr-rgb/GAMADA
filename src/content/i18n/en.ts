/** en.ts — English copy. Must satisfy the shape of id.ts (type-checked). */
import type { Dict } from './id'
import { scenes } from './home/scenes.en'
import { stats } from './home/stats.en'
import { about } from './home/about.en'
import { services } from './home/services.en'
import { portfolio } from './home/portfolio.en'
import { ecosystem } from './home/ecosystem.en'
import { security } from './home/security.en'
import { why } from './home/why.en'
import { testimonials } from './home/testimonials.en'
import { faqPreview } from './home/faqPreview.en'
import { contact } from './home/contact.en'

export const en: Dict = {
  langName: 'English',
  meta: {
    siteTitle: 'GAMADA — AI product ecosystem for local governments and businesses',
    description:
      'GAMADA Inti and 17 AI products in 3 ecosystems: Satu Daerah for local governments, Usaha Pintar for businesses and Pasar Daerah bridging the two. Every demo runs right in your browser.',
  },
  a11y: {
    skip: 'Skip to main content',
    home: 'GAMADA, go to home',
    mainNav: 'Main navigation',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    menu: 'Menu',
    language: 'Language',
    readingProgress: 'Reading progress',
    loading: 'Loading page',
    sound: 'Sound',
    soundOn: '(on)',
    soundOff: '(off)',
    sceneNav: 'Scene navigation',
    goToScene: 'Go to scene',
    langFailed: 'That language could not be loaded. Check your connection and try again.',
  },
  error: {
    title: 'Oops, this page failed to load.',
    body: 'The connection may have dropped or the site was just updated. Please reload the page.',
    reload: 'Reload',
    home: 'Go home',
  },
  preloader: {
    caption: 'AI product ecosystem',
    loading: 'Loading GAMADA',
    skip: 'Click to skip',
  },
  nav: {
    services: 'Services & Products',
    eco: 'Ecosystem',
    ecoMenu: 'Open the Ecosystem menu',
    faq: 'FAQ',
    cta: 'Free Consultation',
    menuNote: 'Indonesia · remote friendly',
  },
  wa: {
    tooltip: 'Chat with us',
    label: 'Chat with GAMADA on WhatsApp (new tab)',
    prefill: 'Hi GAMADA, I would like to consult about my project.',
  },
  footer: {
    blurb:
      'An AI product ecosystem for local governments and businesses in Indonesia. One foundation, three ecosystems, and every product can be tried right in the browser before it is installed.',
    servicesTitle: 'Services',
    services: [
      { label: 'Services & Products', to: '/#layanan' },
      { label: 'All ecosystems', to: '/ekosistem' },
    ],
    ecoTitle: 'Ecosystem',
    github: 'GitHub',
    contactTitle: 'Contact',
    whatsapp: 'WhatsApp',
    location: 'Indonesia — remote friendly',
    rights: 'All rights reserved.',
    ecosystem: 'Part of the ecosystem',
    sceneLabel: 'Night illustration: hill silhouettes and fireflies',
  },
  home: {
    scenes,
    stats,
    about,
    services,
    portfolio,
    ecosystem,
    security,
    why,
    testimonials,
    faqPreview,
    contact,
  },
  pages: {
    backHome: 'Back to home',
    faq: {
      title: 'Frequently asked questions',
      eyebrow: 'FAQ',
      lead: 'How the ecosystem works, cost and installation time, ongoing support and data security.',
    },
    notFound: {
      title: 'The trail got lost in the dark',
      eyebrow: '404',
      lead: 'The page you are looking for does not exist or has moved. Follow the fireflies home.',
      cta: 'Go back home',
    },
  },
}

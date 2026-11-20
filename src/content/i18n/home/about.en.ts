/** Home section copy: about (EN). Must have exactly the shape of the Indonesian copy in ./about.ts. */
import type { about as idCopy } from './about'

export const about: typeof idCopy = {
  eyebrow: 'GAMADA at a glance',
  title: 'We build digital tools that people actually use.',
  lead: "GAMADA builds an ecosystem of AI products for local governments and businesses in Indonesia. From citizen complaint desks and regional monitoring to a shop till, every product shares the same regional data, so decisions come faster and repetitive work stops eating your team's time.",
  body: 'The way we work is simple. We listen to the problem first, then put a clickable prototype in front of you as early as we can. From there the system grows step by step, and you always know where things stand.',
  facts: [
    { title: 'Try it before you decide', text: 'The demos on this site run right in your browser. They are not just pictures.' },
    { title: 'Made for local business', text: 'Indonesian, rupiah and WhatsApp flows are part of the plan from day one.' },
    { title: 'Replies within {h} hours', text: 'Tell us what you need on WhatsApp and we will help you map out the first step.' },
  ],
  figureLabel:
    'Illustration of three ecosystem interfaces: the Toko Autopilot POS module, the status of 20 districts in Siaga Wilayah and the Sapa Warga complaint queue.',
  caption: 'Interface illustrations, not real data.',
  mock: {
    pos: {
      url: 'toko-autopilot · pos module',
      title: "Today's summary",
      today: 'Today',
      kpis: [
        { label: 'Orders', value: '128' },
        { label: 'Revenue', value: 'Rp 4.2M' },
        { label: 'Out of stock', value: '3' },
      ],
      chart: 'Sales, last 7 days',
      days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    },
    region: {
      url: 'siaga-wilayah · illustration',
      title: 'Districts',
      ok: 'normal',
      alert: 'alert',
      quiet: 'no report',
    },
    tickets: {
      url: 'sapa-warga · illustration',
      title: 'Citizen reports',
      jobs: [
        { name: 'Pothole on the main road', status: 'Resolved' },
        { name: 'Street light out', status: 'In progress' },
        { name: 'Rubbish piling up at the market', status: 'New' },
        { name: 'Blocked drain', status: 'New' },
      ],
    },
  },
}

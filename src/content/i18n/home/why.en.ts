/** Home section copy: why (EN). Must have exactly the shape of the Indonesian copy in ./why.ts. */
import type { why as idCopy } from './why'

export const why: typeof idCopy = {
  eyebrow: 'Why GAMADA',
  title: 'The groundwork that keeps services running.',
  lead: 'A good-looking screen is only the start. These are the six principles every product in the GAMADA ecosystem holds to, from a district office to a shop in the market.',
  features: [
    {
      key: 'ecosystem',
      title: 'One connected ecosystem',
      text: 'Citizen complaints, early warnings, the shop till and leadership reports share one account and one data layer in GAMADA Inti. Enter data once and it shows up in every product that needs it.',
    },
    {
      key: 'security',
      title: 'Security & compliance',
      text: 'Role-based access, encryption and regular backups. Customer data is handled with Indonesia’s Personal Data Protection Law in mind.',
    },
    {
      key: 'ops',
      title: 'Lighter day-to-day work',
      text: 'Repetitive manual tasks move into the system, so officers and business teams can focus on serving citizens and customers.',
    },
    {
      key: 'insight',
      title: 'Decisions backed by data',
      text: 'Dashboards that answer real questions: which districts are affected, which prices are rising, which stock is running low.',
    },
    {
      key: 'scale',
      title: 'Start with one product',
      text: 'Install one product first, then add products, users and regions without rebuilding from scratch.',
    },
    {
      key: 'local',
      title: 'Close by & locally rooted',
      text: 'A team based in Indonesia, support over WhatsApp in plain language, and local payments like QRIS from day one.',
    },
  ],
  ecoNodes: ['Citizens', 'Leaders', 'Business', 'SMEs'],
  ecoCenter: 'Data',
  localChips: ['Indonesian team', 'WhatsApp support', 'QRIS & bank transfer', 'WIB · WITA · WIT'],
  statsTitle: 'Proof you can try, not just promises.',
  tourChapters: 'Chapters in the tour "A Day in {region}"',
  regions: 'Sample regions on real maps',
  roles: 'Roles you can try',
  responseHours: 'Maximum reply time',
  hoursSuffix: ' h',
}

/** Home section copy: portfolio (EN). Must have exactly the shape of the Indonesian copy in ./portfolio.ts. */
import type { portfolio as idCopy } from './portfolio'

export const portfolio: typeof idCopy = {
  eyebrow: 'Featured demos',
  title: 'One featured demo from each ecosystem.',
  lead: 'The data in every demo is simulated, but the flow is the same as the product we install.',
  tags: {
    live: 'Interactive demo',
  },
  items: {
    'sapa-warga': 'Citizen complaints from WhatsApp are clustered automatically, then each ticket moves to done and the citizen is kept informed.',
    'toko-autopilot': 'Checkout, stock and supplier POs that read the flood warning: the demand forecast changes before the shelves run empty.',
    'katalog-lokal': 'Government purchasing needs matched to verified local SMEs, with price comparisons included.',
  },
  try: 'Try the demo',
  detail: 'Details',
  all: 'See all three ecosystems',
}

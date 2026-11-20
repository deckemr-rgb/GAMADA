/** Home section copy: testimonials (EN). Must have exactly the shape of the Indonesian copy in ./testimonials.ts. */
import type { testimonials as idCopy } from './testimonials'

export const testimonials: typeof idCopy = {
  eyebrow: 'What it feels like',
  title: 'What using the GAMADA ecosystem feels like.',
  lead: 'The three stories below, one from each ecosystem, are illustrations we wrote to show the outcomes we aim for. None of them is a real client review.',
  label: 'Illustration, not a real client review',
  carouselLabel: 'Illustrative testimonials',
  slideOf: (n: number, total: number) => `${n} of ${total}`,
  prev: 'Previous testimonial',
  next: 'Next testimonial',
  goTo: (n: number) => `Show testimonial ${n}`,
  pause: 'Pause autoplay',
  play: 'Resume autoplay',
  hint: 'Swipe, or use the arrow keys',
  status: (n: number, total: number, who: string) => `Testimonial ${n} of ${total}: ${who}`,
  items: [
    {
      icon: 'phone',
      service: 'Satu Daerah · Sapa Warga',
      quote:
        'We used to copy the same complaint from many citizens out of WhatsApp groups one by one. Now they gather into one ticket, field officers know where to go straight away, and citizens hear back until it is fixed.',
      role: 'Regency complaints officer',
      place: 'East Java',
    },
    {
      icon: 'cup',
      service: 'Usaha Pintar · Toko Autopilot',
      quote:
        'I used to log coffee bean stock in a notebook and it was off almost every week. Now the till, the stock and supplier POs talk to each other, so I check the daily report on my phone before closing up.',
      role: 'Coffee shop owner',
      place: 'Yogyakarta',
    },
    {
      icon: 'bag',
      service: 'Pasar Daerah · Katalog Lokal',
      quote:
        'A small catering business like ours rarely heard about what government offices needed. Now the requests reach the catalogue, our business is already verified, and we can put in our own price.',
      role: 'Catering business owner',
      place: 'Makassar',
    },
  ],
}

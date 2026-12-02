// ============================================================
// Search extras for the workshop pages (SEO plan, 29 Nov 2026).
//
// Per workshop: the title and description Google shows, a "good to know"
// facts row, FAQs (also sent to Google as FAQPage structured data) and
// the related workshops to link to. A workshop without an entry here
// keeps the page exactly as before.
//
// Wording rule: traditional use only, never medical claims.
// Prices come from the price list so they follow any future change.
// ============================================================

import { listPrices, baht } from '@/lib/price-list';

export interface WorkshopFaq { q: string; a: string }
export interface WorkshopFact { label: string; value: string }
export interface WorkshopSeo {
  title: string;            // full <title>, brand included
  description: string;      // meta description, ~150 characters
  facts: WorkshopFact[];
  faqs: WorkshopFaq[];
  related: { slug: string; name: string; why: string }[];
}

export const WORKSHOP_ADDRESS = '44/3 Si Phum Soi 9, Chiang Mai Old City';

export function workshopSeo(slug: string): WorkshopSeo | null {
  const p = listPrices();
  switch (slug) {
    case 'ya-dom-inhaler':
      return {
        title: 'Ya Dom Workshop Chiang Mai – Make Your Own Thai Herbal Inhaler | Uri Herbs',
        description: `Make your own Ya Dom, the Thai herbal inhaler, in a 1-hour hands-on class in Chiang Mai Old City. 15+ herbs and oils, ${baht(p.single)}, daily 11:00 and 16:00.`,
        facts: [
          { label: 'Duration', value: '1 hour' },
          { label: 'Price', value: `${baht(p.single)} per person` },
          { label: 'Start times', value: 'Daily 11:00 and 16:00' },
          { label: 'Where', value: 'Si Phum Soi 9, Old City' },
          { label: 'You take home', value: 'Your own Ya Dom jar + recipe' },
          { label: 'Age', value: '12+' },
        ],
        faqs: [
          {
            q: 'What is Ya Dom?',
            a: 'Ya Dom (ยาดม) is the small Thai herbal inhaler you see in every market and 7-Eleven in Thailand. Thai families have carried it for generations for a fresh, cooling scent on hot days and long journeys. In this workshop you blend your own.',
          },
          {
            q: 'How long is the Ya Dom workshop and how much does it cost?',
            a: `It takes 1 hour and costs ${baht(p.single)} per person, including a welcome herbal tea and your finished jar. You can also combine it with a second workshop (2 hours, ${baht(p.combo)}) or do all three herbal workshops (3 hours, ${baht(p.journey)}).`,
          },
          {
            q: 'What time does it start?',
            a: 'Every day at 11:00 and 16:00, Sundays included. You can book online up to 1 hour before the start.',
          },
          {
            q: 'Where is the workshop?',
            a: `At Uri Herbs Workshop, ${WORKSHOP_ADDRESS}. Search "Uri Herbs Workshop" in Google Maps for directions.`,
          },
          {
            q: 'Do I need any experience?',
            a: 'No. Your instructor introduces each herb, you smell them one by one, then mix and adjust your blend until you like it.',
          },
          {
            q: 'Is it a good activity for couples, friends or groups?',
            a: 'Yes. Most of our guests come solo or as a couple, and groups are welcome. For a group of your own, ask about a private session.',
          },
          {
            q: 'Is there a minimum age?',
            a: 'The minimum age is 12. Guests aged 12 to 17 join together with an adult.',
          },
          {
            q: 'How do I pay, and can I cancel?',
            a: 'Pay online by card or PayPal when you book, or pay on arrival in cash (THB), PromptPay or WeChat Pay. Cancellations 48 hours or more before your workshop get a full refund.',
          },
        ],
        related: [
          { slug: 'tea-blending', name: 'Herbal Tea Blending', why: 'Add it before your Ya Dom for a 2-hour combo' },
          { slug: 'herbal-massage-ball', name: 'Herbal Massage Ball', why: 'Add it after your Ya Dom for a 2-hour combo' },
        ],
      };
    default:
      return null;
  }
}

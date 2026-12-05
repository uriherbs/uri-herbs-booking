// ============================================================
// src/components/home/VisitUs.tsx
// ============================================================
// Small "Visit us" strip at the bottom of the homepage (just above
// the footer): address, opening hours, Google Maps link. Address and
// hours come from src/lib/shop-info.ts, the same source as the
// LocalBusiness schema.
// ============================================================

import { C, FONT_DISPLAY, FONT_BODY } from '@/lib/theme';
import { SHOP_ADDRESS_LINE, SHOP_CLOSES, SHOP_MAPS_URL, SHOP_OPENS, WORKSHOPS_FROM } from '@/lib/shop-info';

const PinSVG = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={C.sage} strokeWidth="1.8" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

const ClockSVG = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={C.sage} strokeWidth="1.8" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export function VisitUs() {
  const row: React.CSSProperties = { display: 'flex', gap: 10, alignItems: 'flex-start', fontFamily: FONT_BODY, fontSize: 15, lineHeight: 1.6, color: C.bark };
  return (
    <section aria-labelledby="visit-us-heading" style={{ maxWidth: 1080, margin: '0 auto', padding: '0 20px 56px' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            .home-visit { display: grid; gap: 18px; align-items: center; background: ${C.white}; border: 1px solid ${C.sand}; border-radius: 20px; padding: 24px; }
            @media (min-width: 780px) { .home-visit { grid-template-columns: auto 1fr 1fr auto; gap: 28px; padding: 22px 28px; } }
          `,
        }}
      />
      <div className="home-visit">
        <h2 id="visit-us-heading" style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 24, color: C.forest }}>
          Visit us
        </h2>
        <div style={row}>
          <PinSVG />
          <span>{SHOP_ADDRESS_LINE}</span>
        </div>
        <div style={row}>
          <ClockSVG />
          <span>
            Open daily {SHOP_OPENS}–{SHOP_CLOSES}, including Sunday
            <br />
            <span style={{ fontSize: 13.5, color: C.barkLight }}>Workshops {WORKSHOPS_FROM}–{SHOP_CLOSES}</span>
          </span>
        </div>
        <a
          href={SHOP_MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-block', justifySelf: 'start', whiteSpace: 'nowrap',
            padding: '11px 20px', borderRadius: 999, border: `1.5px solid ${C.sage}`,
            fontFamily: FONT_BODY, fontSize: 14, fontWeight: 700, color: C.sageDark, textDecoration: 'none',
          }}
        >
          Open in Google Maps
        </a>
      </div>
    </section>
  );
}

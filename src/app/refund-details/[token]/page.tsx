'use client';

// ============================================================
// /refund-details/[token]: PromptPay refund bank details
// ============================================================
// Linked from the cancellation email of a PromptPay booking (Omise
// can't refund PromptPay; the shop refunds by bank transfer). The token
// is the booking's secret cancel_token. The server re-checks that the
// booking really is a cancelled, paid PromptPay booking owed a refund.
// ============================================================

import { useEffect, useState } from 'react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { RefundBankDetailsForm } from '@/components/RefundBankDetailsForm';
import { C, FONT_BODY, FONT_DISPLAY } from '@/lib/theme';

type Info = { booking_ref: string; first_name: string; amount_thb: number; eligible: boolean };

export default function RefundDetailsPage({ params }: { params: { token: string } }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`/api/bookings/refund-details?token=${encodeURIComponent(params.token)}`, { cache: 'no-store' })
      .then(async (r) => { if (!r.ok) throw new Error(); setInfo(await r.json()); })
      .catch(() => setError(true));
  }, [params.token]);

  const note: React.CSSProperties = {
    fontFamily: FONT_BODY, fontSize: 14, color: C.bark, lineHeight: 1.6,
    background: '#FBEFEA', border: '1px solid #EBC8BC', borderRadius: 12, padding: '12px 14px', marginTop: 16,
  };

  return (
    <div style={{ minHeight: '100vh', background: C.parchment, display: 'flex', flexDirection: 'column' }}>
      <SiteHeader />
      <main style={{ flex: 1, width: '100%', maxWidth: 520, margin: '0 auto', padding: '32px 16px 48px' }}>
        <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 32, color: C.forest, margin: 0 }}>Your refund</h1>
        {!info && !error && <p style={{ fontFamily: FONT_BODY, color: C.barkLight, marginTop: 16 }}>Loading…</p>}
        {error && <div style={note}>We couldn&rsquo;t find this booking. Please use the link in your email, or contact us.</div>}
        {info && (
          <>
            <p style={{ fontFamily: FONT_BODY, fontSize: 15, color: C.forest, marginTop: 14, lineHeight: 1.6 }}>
              {info.first_name ? `Hi ${info.first_name}, ` : ''}booking <strong>{info.booking_ref}</strong> ·
              refund of <strong>฿{Number(info.amount_thb).toLocaleString()}</strong>
            </p>
            {info.eligible
              ? <RefundBankDetailsForm token={params.token} />
              : <div style={note}>This booking isn&rsquo;t waiting for a PromptPay refund. If you think this is wrong, please contact us.</div>}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

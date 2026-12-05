// ============================================================
// POST /api/payments/omise/create-charge
// ============================================================
// Called when the customer picks PromptPay / WeChat Pay / Alipay on /book.
// Creates an Omise charge with a QR source for the booking's price as
// stored in the database (bookings.total_price_thb, set by
// create_booking()/apply_coupon()) — never an amount from the browser.
//
// Body: { booking_id, source_type?: 'promptpay' | 'wechat_pay_mpm' | 'alipayplus_mpm' }
// (must also be switched on — src/lib/omise-methods.ts)
//
// The QR's expiry is kept INSIDE the booking's 30-minute hold
// (expire_pending_bookings cancels pending bookings after 30 min), so
// a customer can't pay a QR for a booking that has already been freed.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { thbToSatang } from '@/lib/stripe-server';
import { OMISE_SOURCES, createQrCharge, isOmiseCheckoutEnabled, retrieveCharge } from '@/lib/omise-server';
import { OMISE_QR_METHODS, enabledOmiseQrMethods } from '@/lib/omise-methods';
import { chargeState, settleOmiseCharge } from '@/lib/omise-settle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HOLD_SAFE_MINUTES = 28; // booking hold is 30 min; leave a margin
const MIN_USEFUL_SECONDS = 120;

function qrUrl(bookingId: string, chargeId: string) {
  return `/api/payments/omise/qr?booking_id=${encodeURIComponent(bookingId)}&charge_id=${encodeURIComponent(chargeId)}`;
}

function chargeResponse(bookingId: string, charge: any, amountThb: number) {
  return NextResponse.json({
    charge_id: charge.id,
    amount_thb: amountThb,
    expires_at: charge.expires_at,
    qr_url: qrUrl(bookingId, charge.id),
    status: 'pending',
  });
}

export async function POST(request: NextRequest) {
  try {
    return await handle(request);
  } catch (err: any) {
    console.error('Omise create-charge failed:', { message: err?.message, code: err?.code, status: err?.status });
    return NextResponse.json(
      { error: "Couldn't create the QR code. Please try again or choose another payment method.", detail: { message: err?.message, code: err?.code } },
      { status: 502 }
    );
  }
}

async function handle(request: NextRequest): Promise<NextResponse> {
  if (!isOmiseCheckoutEnabled()) {
    return NextResponse.json({ error: 'QR payment is not available right now.' }, { status: 503 });
  }

  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request body' }, { status: 400 }); }

  const bookingId = typeof body.booking_id === 'string' ? body.booking_id : '';
  const sourceType = typeof body.source_type === 'string' ? body.source_type : 'promptpay';
  const cfg = OMISE_SOURCES[sourceType];
  if (!bookingId) return NextResponse.json({ error: 'booking_id is required' }, { status: 400 });
  const switchedOn = enabledOmiseQrMethods().some(m => OMISE_QR_METHODS[m].sourceType === sourceType);
  if (!cfg || !switchedOn) return NextResponse.json({ error: 'This payment method is not available.' }, { status: 400 });

  const db = getServiceClient();
  const { data: booking, error } = await db
    .from('bookings')
    .select('id, booking_ref, status, total_price_thb, created_at, payment_method, payment_provider_ref')
    .eq('id', bookingId)
    .single();
  if (error || !booking) return NextResponse.json({ error: 'Booking not found' }, { status: 404 });

  if (booking.status !== 'pending_payment') {
    return NextResponse.json({ error: 'This booking is no longer awaiting payment. Please start a new booking.' }, { status: 409 });
  }
  if (!booking.total_price_thb || booking.total_price_thb <= 0) {
    return NextResponse.json({ error: 'This booking has an invalid price. Please contact us.' }, { status: 500 });
  }

  const now = Date.now();

  // Re-use the QR we already made for this booking (page refresh, tapping
  // PromptPay again) if it's still live and for the current price.
  // Otherwise a customer could end up holding two valid QR codes.
  if (booking.payment_method === cfg.paymentMethod && String(booking.payment_provider_ref || '').startsWith('chrg_')) {
    try {
      const prev = await retrieveCharge(booking.payment_provider_ref);
      const state = chargeState(prev);
      if (state === 'successful') {
        const { result } = await settleOmiseCharge(db, prev);
        return NextResponse.json({ charge_id: prev.id, status: result });
      }
      const left = new Date(prev.expires_at).getTime() - now;
      if (state === 'pending' && prev.amount === thbToSatang(booking.total_price_thb) && left > 60_000) {
        return chargeResponse(booking.id, prev, booking.total_price_thb);
      }
    } catch (err: any) {
      console.warn('Omise: could not re-use previous charge, creating a new one:', err?.message);
    }
  }

  const holdEnds = new Date(booking.created_at).getTime() + HOLD_SAFE_MINUTES * 60_000;
  const expiresAt = Math.min(now + cfg.maxQrMinutes * 60_000, holdEnds);
  if (expiresAt - now < MIN_USEFUL_SECONDS * 1000) {
    return NextResponse.json(
      { error: 'The 30-minute hold on your time slot is almost over. Please go back and start the booking again.' },
      { status: 409 }
    );
  }

  const charge = await createQrCharge({
    sourceType,
    amountThb: booking.total_price_thb,
    expiresAt: new Date(expiresAt),
    bookingId: booking.id,
    bookingRef: booking.booking_ref,
  });

  // Not the "paid" write — only confirm_booking_payment() does that.
  await db
    .from('bookings')
    .update({ payment_method: cfg.paymentMethod, payment_provider_ref: charge.id })
    .eq('id', booking.id)
    .eq('status', 'pending_payment');

  return chargeResponse(booking.id, charge, booking.total_price_thb);
}

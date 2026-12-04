// ============================================================
// POST /api/payments/omise/create-charge
// ============================================================
// Called from the Payment step when the customer picks a QR method
// (PromptPay / WeChat Pay / Alipay+). Creates an Omise charge for the
// booking's ALREADY-COMPUTED price (bookings.total_price_thb — never
// an amount from the client) and returns where to load the QR image.
//
// Body: { booking_id, method: 'promptpay' | 'wechat_pay' | 'alipay' }
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { createQrCharge, expireCharge, isOmiseConfigured, isOmiseQrMethod, OmiseError } from '@/lib/omise-server';
import { enabledOmiseQrMethods } from '@/lib/omise-methods';

export const runtime = 'nodejs';

// How long a QR stays scannable. Shorter than the 30-min
// pending_payment hold (expire_pending_bookings), so a QR can never be
// paid after its slot was released.
const QR_TTL_MINUTES = 15;

export async function POST(request: NextRequest) {
  try {
    return await handle(request);
  } catch (err: any) {
    console.error('Omise create-charge: unhandled error', err);
    return NextResponse.json(
      { error: "Couldn't create the QR code. Please try again.", detail: { name: err?.name, message: err?.message } },
      { status: 502 }
    );
  }
}

async function handle(request: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const bookingId = typeof body.booking_id === 'string' ? body.booking_id : '';
  const method = body.method;
  if (!bookingId || !isOmiseQrMethod(method)) {
    return NextResponse.json({ error: 'booking_id and a valid method are required' }, { status: 400 });
  }
  if (!enabledOmiseQrMethods().includes(method)) {
    return NextResponse.json({ error: 'This payment method is not available right now.' }, { status: 400 });
  }
  if (!isOmiseConfigured()) {
    console.error('OMISE_SECRET_KEY is not configured');
    return NextResponse.json({ error: 'QR payment is not available right now.' }, { status: 500 });
  }

  const db = getServiceClient();
  const { data: booking, error: fetchError } = await db
    .from('bookings')
    .select('id, booking_ref, status, total_price_thb, payment_method, payment_provider_ref, agency_id, payment_status')
    .eq('id', bookingId)
    .single();

  if (fetchError || !booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const agencyUnpaid = booking.status === 'confirmed' && booking.agency_id && booking.payment_status === 'unpaid';
  if (booking.status !== 'pending_payment' && !agencyUnpaid) {
    return NextResponse.json(
      { error: 'This booking is no longer awaiting payment. Please start a new booking.' },
      { status: 409 }
    );
  }

  if (!booking.total_price_thb || booking.total_price_thb <= 0) {
    console.error(`Booking ${booking.booking_ref} has an invalid price:`, booking.total_price_thb);
    return NextResponse.json({ error: 'This booking has an invalid price. Please contact us.' }, { status: 500 });
  }

  // A previous QR for this booking (customer switched method or asked
  // for a new code) — expire it so only the newest one can be paid.
  if (booking.payment_method === 'omise' && booking.payment_provider_ref?.startsWith('chrg_')) {
    await expireCharge(booking.payment_provider_ref);
  }

  try {
    const expiresAt = new Date(Date.now() + QR_TTL_MINUTES * 60_000);
    const charge = await createQrCharge({
      method,
      amountThb: booking.total_price_thb,
      description: `Uri Herbs Workshop — ${booking.booking_ref}`,
      metadata: { booking_id: booking.id, booking_ref: booking.booking_ref },
      expiresAt,
    });

    // Not the "paid" write — only confirm_booking_payment() sets that.
    // This just links the charge to the booking so /status and the
    // webhook can verify they belong together.
    await db
      .from('bookings')
      .update({ payment_method: 'omise', payment_provider_ref: charge.id })
      .eq('id', booking.id)
      .eq('status', booking.status);

    return NextResponse.json({
      charge_id: charge.id,
      qr_url: `/api/payments/omise/qr?booking_id=${encodeURIComponent(booking.id)}&charge_id=${encodeURIComponent(charge.id)}`,
      expires_at: charge.expires_at || expiresAt.toISOString(),
      amount_thb: booking.total_price_thb,
    });
  } catch (err: any) {
    const detail = err instanceof OmiseError ? { message: err.message, code: err.code, status: err.status } : { message: err?.message };
    console.error('Omise create-charge failed:', detail);
    return NextResponse.json({ error: "Couldn't create the QR code. Please try again.", detail }, { status: 502 });
  }
}

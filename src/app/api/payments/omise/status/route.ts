// ============================================================
// POST /api/payments/omise/status
// ============================================================
// Polled every few seconds by the QR panel on /book while the code is
// on screen. Asks Omise (with our secret key) for the charge's real
// status and, the moment it's 'successful', confirms the booking —
// so the customer lands on the confirmation screen right after paying
// in their app, even if Omise's webhook is slow.
//
// Body: { booking_id, charge_id }
// Returns: { status: 'pending' | 'successful' | 'failed' | 'expired', booking_ref? }
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { getCharge } from '@/lib/omise-server';
import { confirmBookingFromOmiseCharge } from '@/lib/omise-confirm';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const bookingId = typeof body.booking_id === 'string' ? body.booking_id : '';
  const chargeId = typeof body.charge_id === 'string' ? body.charge_id : '';
  if (!bookingId || !chargeId) {
    return NextResponse.json({ error: 'booking_id and charge_id are required' }, { status: 400 });
  }

  const db = getServiceClient();
  const { data: booking } = await db
    .from('bookings')
    .select('id, booking_ref, status, payment_status, payment_provider_ref')
    .eq('id', bookingId)
    .maybeSingle();
  if (!booking || booking.payment_provider_ref !== chargeId) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
  }
  if (booking.payment_status === 'paid') {
    return NextResponse.json({ status: 'successful', booking_ref: booking.booking_ref });
  }

  try {
    const charge = await getCharge(chargeId);
    if (charge?.metadata?.booking_id !== booking.id) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    }
    const result = await confirmBookingFromOmiseCharge(db, charge);
    switch (result.state) {
      case 'confirmed':
        return NextResponse.json({ status: 'successful', booking_ref: result.bookingRef });
      case 'pending':
        return NextResponse.json({ status: 'pending' });
      case 'failed':
        return NextResponse.json({ status: charge.status === 'expired' ? 'expired' : 'failed', reason: result.reason });
      case 'mismatch':
        return NextResponse.json({ status: 'failed', reason: 'amount_mismatch' });
      default:
        // Paid, but the booking couldn't be confirmed (e.g. the slot
        // was already released) — the owner must refund manually.
        return NextResponse.json({ status: 'paid_unconfirmed' });
    }
  } catch (err: any) {
    console.error('Omise status check failed:', err?.message);
    // Transient — the client just polls again.
    return NextResponse.json({ status: 'pending' });
  }
}

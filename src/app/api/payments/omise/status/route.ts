// ============================================================
// GET /api/payments/omise/status?booking_id=…&charge_id=…
// ============================================================
// Polled every few seconds by the QR screen on /book. Re-fetches the
// charge from the Omise API (never trusts the browser) and, once Omise
// says 'successful', confirms the booking — the same settle step the
// webhook runs, so whichever arrives first wins and the other is a
// no-op.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { isOmiseConfigured } from '@/lib/omise-server';
import { settleOmiseCharge } from '@/lib/omise-settle';
import { loadChargeForBooking } from '../shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isOmiseConfigured()) return NextResponse.json({ error: 'Not available' }, { status: 503 });
  const sp = request.nextUrl.searchParams;
  try {
    const loaded = await loadChargeForBooking(sp.get('booking_id') || '', sp.get('charge_id') || '');
    if ('error' in loaded) return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    const { result, bookingRef } = await settleOmiseCharge(loaded.db, loaded.charge);
    return NextResponse.json(
      { status: result, booking_ref: bookingRef ?? null },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('Omise status check failed:', err?.message);
    // Temporary — the page just keeps polling.
    return NextResponse.json({ status: 'pending', error: 'Could not check payment right now.' }, { status: 200 });
  }
}

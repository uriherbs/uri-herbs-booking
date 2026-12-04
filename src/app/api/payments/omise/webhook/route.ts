// ============================================================
// POST /api/payments/omise/webhook
// ============================================================
// Omise sends events here (e.g. 'charge.complete'). The body is NEVER
// trusted: we only take the charge id from it, re-fetch that charge
// from the Omise API with our secret key, and act on what Omise
// returns. Backstop for a customer who paid and then closed the page
// before the status poll saw it.
//
// Setup: add https://<site>/api/payments/omise/webhook in the Omise
// dashboard (Settings → Webhooks). Test mode and live mode each have
// their own webhook setting.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { isOmiseConfigured, retrieveCharge } from '@/lib/omise-server';
import { settleOmiseCharge } from '@/lib/omise-settle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!isOmiseConfigured()) {
    console.error('Omise webhook received but OMISE keys are not configured');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  let event: any;
  try { event = await request.json(); } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }); }

  const key = String(event?.key || '');
  const chargeId = String(event?.data?.id || '');
  if (!key.startsWith('charge.') || !/^chrg_[A-Za-z0-9_]+$/.test(chargeId)) {
    return NextResponse.json({ received: true, ignored: true });
  }

  let charge: any;
  try {
    charge = await retrieveCharge(chargeId); // the only source we trust
  } catch (err: any) {
    console.error(`Omise webhook: could not re-fetch ${chargeId}:`, err?.message);
    return NextResponse.json({ error: 'Could not verify charge' }, { status: 502 }); // Omise retries
  }

  // Not one of our booking charges (e.g. created by hand in the dashboard).
  if (!charge?.metadata?.booking_id) return NextResponse.json({ received: true, ignored: true });

  const db = getServiceClient();

  // Audit trail, best-effort. Stores the RE-FETCHED charge, not the
  // webhook body. (Needs 'omise' in payment_events_provider_check —
  // see supabase/migrations/20261204_payment_events_omise.sql.)
  if (typeof event?.id === 'string') {
    const { error } = await db.from('payment_events').insert({
      id: event.id, provider: 'omise', event_type: key, payload: charge,
    });
    if (error && error.code !== '23505') console.warn('Omise webhook: payment_events insert skipped:', error.message);
  }

  try {
    const { result, bookingRef } = await settleOmiseCharge(db, charge);
    return NextResponse.json({ received: true, result, booking_ref: bookingRef ?? null });
  } catch (err: any) {
    console.error('Omise webhook handler error:', err?.message);
    return NextResponse.json({ received: true });
  }
}

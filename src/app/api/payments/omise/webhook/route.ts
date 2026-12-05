// ============================================================
// POST /api/payments/omise/webhook
// ============================================================
// Omise sends events here (e.g. 'charge.complete'). The body is NEVER
// trusted: we only take the charge id from it, re-fetch that charge
// from the Omise API with our secret key, and act on what Omise
// returns. Backstop for a customer who paid and then closed the page
// before the status poll saw it.
//
// Setup: Omise dashboard, LIVE mode → Settings → Webhooks →
// https://www.uriherbs.com/api/payments/omise/webhook (with "www", the
// address the site is served on). Test mode has its own, separate
// webhook setting.
//
// Every delivery leaves a payment_events row (provider 'omise'), also
// when the charge can't be verified, so "no rows" really means "Omise
// never called us". GET on this address is a quick check page.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { isOmiseConfigured, retrieveCharge } from '@/lib/omise-server';
import { settleOmiseCharge } from '@/lib/omise-settle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function keyMode(): 'test' | 'live' | null {
  const k = process.env.OMISE_SECRET_KEY?.trim();
  if (!k) return null;
  return k.startsWith('skey_test_') ? 'test' : 'live';
}

// Open in a browser to check the address works (no redirect, keys set).
export async function GET() {
  return NextResponse.json(
    { webhook: 'ready', method: 'POST', keys_configured: isOmiseConfigured(), key_mode: keyMode() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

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

  const db = getServiceClient();
  const eventId = typeof event?.id === 'string' && event.id ? event.id : `omise_${chargeId}_${key}`;
  // Audit trail, best-effort. Upsert so a later verified delivery
  // replaces an earlier "unverified" row for the same event.
  const record = async (eventType: string, payload: any, bookingId?: string | null) => {
    const { error } = await db.from('payment_events').upsert(
      { id: eventId, provider: 'omise', event_type: eventType, payload, booking_id: bookingId || null },
      { onConflict: 'id' }
    );
    if (error) console.warn('Omise webhook: payment_events write skipped:', error.message);
  };

  // A test-mode event sent to a live deployment (or the reverse) can
  // never be verified here: record it and answer 200 so Omise stops retrying.
  const mode = keyMode();
  const eventIsTest = chargeId.startsWith('chrg_test_');
  if ((mode === 'live' && eventIsTest) || (mode === 'test' && !eventIsTest)) {
    await record(`${key} (ignored: ${eventIsTest ? 'test' : 'live'} event, ${mode} keys)`, { charge_id: chargeId });
    return NextResponse.json({ received: true, ignored: true });
  }

  let charge: any;
  try {
    charge = await retrieveCharge(chargeId); // the only source we trust
  } catch (err: any) {
    console.error(`Omise webhook: could not re-fetch ${chargeId}:`, err?.message);
    await record(`${key} (unverified)`, { charge_id: chargeId, error: String(err?.message || 'fetch failed') });
    return NextResponse.json({ error: 'Could not verify charge' }, { status: 502 }); // Omise retries
  }

  // Stores the RE-FETCHED charge, never the webhook body.
  const bookingId = typeof charge?.metadata?.booking_id === 'string' ? charge.metadata.booking_id : null;
  await record(key, charge, bookingId);

  // Not one of our booking charges (e.g. created by hand in the dashboard).
  if (!bookingId) return NextResponse.json({ received: true, ignored: true });

  try {
    const { result, bookingRef } = await settleOmiseCharge(db, charge);
    return NextResponse.json({ received: true, result, booking_ref: bookingRef ?? null });
  } catch (err: any) {
    console.error('Omise webhook handler error:', err?.message);
    return NextResponse.json({ received: true });
  }
}

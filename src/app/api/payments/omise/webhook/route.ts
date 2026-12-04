// ============================================================
// POST /api/payments/omise/webhook
// ============================================================
// Omise calls this on charge events. Backstop for the /status poll:
// if the customer paid and then closed the tab, this still confirms
// the booking and sends the emails.
//
// Setup: in the Omise Dashboard → Webhooks, set the endpoint to
//   https://www.uriherbs.com/api/payments/omise/webhook
//
// Trust model: the payload is NOT trusted. We take only the charge id
// from it and re-fetch that charge from Omise's API with our secret
// key; that fetched charge is what confirms the booking. If
// OMISE_WEBHOOK_SECRET is also set, the HMAC signature is checked too.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { getCharge, isOmiseConfigured, verifyWebhookSignature } from '@/lib/omise-server';
import { confirmBookingFromOmiseCharge } from '@/lib/omise-confirm';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  if (!isOmiseConfigured()) {
    console.error('Omise webhook: OMISE_SECRET_KEY is not configured');
    return NextResponse.json({ error: 'Not configured' }, { status: 500 });
  }

  const rawBody = await request.text();
  const ok = await verifyWebhookSignature(
    rawBody,
    request.headers.get('omise-signature'),
    request.headers.get('omise-signature-timestamp')
  );
  if (!ok) {
    console.error('Omise webhook: bad signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const db = getServiceClient();

  // Audit trail + duplicate-delivery guard (same table as Stripe/PayPal).
  if (event?.id) {
    const { error: insertError } = await db.from('payment_events').insert({
      id: event.id,
      provider: 'omise',
      event_type: event.key || 'unknown',
      payload: event,
    });
    if (insertError?.code === '23505') {
      return NextResponse.json({ received: true, duplicate: true });
    }
    if (insertError) console.error('Omise webhook: payment_events insert failed:', insertError.message);
  }

  const chargeId: string | undefined = event?.data?.object === 'charge' ? event.data.id : undefined;
  if (!chargeId) return NextResponse.json({ received: true });

  try {
    const charge = await getCharge(chargeId);
    const result = await confirmBookingFromOmiseCharge(db, charge);
    if (result.state === 'error') {
      console.error(`Omise webhook: charge ${chargeId} paid but booking not confirmed:`, result.reason);
    }
  } catch (err: any) {
    console.error('Omise webhook handler error:', err?.message);
    // Non-2xx so Omise retries — the charge fetch is what failed, and a
    // retry can genuinely succeed.
    return NextResponse.json({ error: 'Temporary failure' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

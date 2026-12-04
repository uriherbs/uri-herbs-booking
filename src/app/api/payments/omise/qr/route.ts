// ============================================================
// GET /api/payments/omise/qr?booking_id=…&charge_id=…
// ============================================================
// Serves the QR image for a pending Omise charge. Omise's image URL
// can require secret-key auth, so the browser loads it through here
// instead. Only works for the charge currently linked to that booking.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { fetchQrImage, getCharge, qrDownloadUri } from '@/lib/omise-server';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get('booking_id') || '';
  const chargeId = request.nextUrl.searchParams.get('charge_id') || '';
  if (!bookingId || !chargeId) return new NextResponse('Missing parameters', { status: 400 });

  const db = getServiceClient();
  const { data: booking } = await db
    .from('bookings')
    .select('id, payment_provider_ref')
    .eq('id', bookingId)
    .maybeSingle();
  if (!booking || booking.payment_provider_ref !== chargeId) {
    return new NextResponse('Not found', { status: 404 });
  }

  try {
    const charge = await getCharge(chargeId);
    if (charge?.metadata?.booking_id !== booking.id) return new NextResponse('Not found', { status: 404 });
    const uri = qrDownloadUri(charge);
    if (!uri) return new NextResponse('QR not available', { status: 404 });
    const img = await fetchQrImage(uri);
    return new NextResponse(img.body, {
      status: 200,
      headers: { 'Content-Type': img.contentType, 'Cache-Control': 'private, max-age=900' },
    });
  } catch (err: any) {
    console.error('Omise QR proxy failed:', err?.message);
    return new NextResponse('QR not available', { status: 502 });
  }
}

// ============================================================
// GET /api/payments/omise/qr?booking_id=…&charge_id=…
// ============================================================
// Serves the QR image of an Omise charge (PNG in test mode, SVG in
// live mode). Proxied through our server so the image works the same
// whether or not Omise's download link needs our secret key.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { fetchQrImage, isOmiseConfigured, qrDownloadUri } from '@/lib/omise-server';
import { loadChargeForBooking } from '../shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isOmiseConfigured()) return new NextResponse('Not available', { status: 503 });
  const sp = request.nextUrl.searchParams;
  try {
    const loaded = await loadChargeForBooking(sp.get('booking_id') || '', sp.get('charge_id') || '');
    if ('error' in loaded) return new NextResponse(loaded.error, { status: loaded.status });
    const uri = qrDownloadUri(loaded.charge);
    if (!uri) return new NextResponse('No QR code on this payment', { status: 404 });
    const img = await fetchQrImage(uri);
    return new NextResponse(img.body, {
      headers: { 'Content-Type': img.contentType, 'Cache-Control': 'private, max-age=600' },
    });
  } catch (err: any) {
    console.error('Omise QR fetch failed:', err?.message);
    return new NextResponse('Could not load QR code', { status: 502 });
  }
}

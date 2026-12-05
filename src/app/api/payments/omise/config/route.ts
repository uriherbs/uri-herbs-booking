// ============================================================
// GET /api/payments/omise/config
// ============================================================
// Tells /book which Omise QR methods to show, checked LIVE on the server
// (not baked into the page at build time, so no rebuild is needed
// after adding or changing keys in Vercel).
//
// Also a quick check page for the owner: open it in a browser to see
// which Omise keys this deployment can see. Shows only yes/no and
// test/live mode — never the keys themselves.
// ============================================================

import { NextResponse } from 'next/server';
import { isOmiseCheckoutEnabled, omiseLiveAllowed } from '@/lib/omise-server';
import { enabledOmiseQrMethods } from '@/lib/omise-methods';

export const dynamic = 'force-dynamic';

function modeOf(key: string | undefined, testPrefix: string, livePrefix: string) {
  if (!key) return null;
  if (key.startsWith(testPrefix)) return 'test';
  if (key.startsWith(livePrefix)) return 'live';
  return 'unrecognised';
}

export async function GET() {
  const pub = process.env.NEXT_PUBLIC_OMISE_PUBLIC_KEY?.trim();
  const sec = process.env.OMISE_SECRET_KEY?.trim();
  return NextResponse.json(
    {
      // false when only LIVE keys are set and OMISE_ALLOW_LIVE isn't
      // 'true' (test mode only until go-live).
      enabled: isOmiseCheckoutEnabled(),
      methods: isOmiseCheckoutEnabled() ? enabledOmiseQrMethods() : [],
      live_allowed: omiseLiveAllowed(),
      public_key_set: !!pub,
      public_key_mode: modeOf(pub, 'pkey_test_', 'pkey_'),
      secret_key_set: !!sec,
      secret_key_mode: modeOf(sec, 'skey_test_', 'skey_'),
      vercel_env: process.env.VERCEL_ENV || null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

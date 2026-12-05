// ============================================================
// Omise (Opn Payments) server client  (server-only — never import
// from a 'use client' component)
// ============================================================
// The only file that reads OMISE_SECRET_KEY. Uses Omise's REST API
// directly with fetch (no SDK dependency): HTTP Basic auth with the
// secret key as the username and an empty password, form-encoded
// bodies. Docs: https://docs.omise.co/charges-api
//
// QR-style sources (PromptPay, WeChat Pay MPM, Alipay+ MPM) all work
// the same way: create a charge with source[type]=<type>, show
// charge.source.scannable_code.image, wait for status 'successful'.
// Which of them /book shows is set by NEXT_PUBLIC_OMISE_QR_METHODS
// (src/lib/omise-methods.ts).
//
// TEST MODE ONLY until the owner says go-live: new QR charges are only
// created with TEST keys (skey_test_ / pkey_test_). Live keys are
// ignored for new charges unless OMISE_ALLOW_LIVE=true is set in that
// Vercel environment. Status checks / webhooks still work with any key
// so a payment that is already in progress can finish.
// ============================================================

import { thbToSatang } from '@/lib/stripe-server';

const OMISE_API = 'https://api.omise.co';

export interface OmiseSourceConfig {
  // Stored in bookings.payment_method
  paymentMethod: string;
  // Longest life we give one QR code (Omise's own max is 24 h).
  maxQrMinutes: number;
}

// Keyed by Omise source[type]. WeChat Pay / Alipay+ are Omise's
// Merchant-Presented Mode sources (customer scans a QR on our page).
export const OMISE_SOURCES: Record<string, OmiseSourceConfig> = {
  promptpay: { paymentMethod: 'omise_promptpay', maxQrMinutes: 15 },
  wechat_pay_mpm: { paymentMethod: 'omise_wechat_pay_mpm', maxQrMinutes: 15 },
  alipayplus_mpm: { paymentMethod: 'omise_alipayplus_mpm', maxQrMinutes: 15 },
};

// Keys exist (enough to look up / settle an existing charge).
export function isOmiseConfigured(): boolean {
  return !!process.env.OMISE_SECRET_KEY?.trim() && !!process.env.NEXT_PUBLIC_OMISE_PUBLIC_KEY?.trim();
}

export function omiseKeysAreTest(): boolean {
  const sec = process.env.OMISE_SECRET_KEY?.trim() || '';
  const pub = process.env.NEXT_PUBLIC_OMISE_PUBLIC_KEY?.trim() || '';
  return sec.startsWith('skey_test_') && pub.startsWith('pkey_test_');
}

export function omiseLiveAllowed(): boolean {
  return process.env.OMISE_ALLOW_LIVE?.trim().toLowerCase() === 'true';
}

// May /book offer Omise QR and create NEW charges? Test keys always;
// live keys only once OMISE_ALLOW_LIVE=true (go-live, with the owner).
export function isOmiseCheckoutEnabled(): boolean {
  return isOmiseConfigured() && (omiseKeysAreTest() || omiseLiveAllowed());
}

function authHeader(): string {
  const key = process.env.OMISE_SECRET_KEY?.trim();
  if (!key) throw new Error('OMISE_SECRET_KEY is not configured');
  return 'Basic ' + Buffer.from(`${key}:`).toString('base64');
}

export class OmiseError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function omiseFetch(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(`${OMISE_API}${path}`, {
    ...init,
    headers: { Authorization: authHeader(), ...(init.headers || {}) },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.object === 'error') {
    throw new OmiseError(data?.message || `Omise request failed (${res.status})`, res.status, data?.code);
  }
  return data;
}

export interface CreateQrChargeInput {
  sourceType: string; // key of OMISE_SOURCES
  amountThb: number;
  expiresAt: Date;
  bookingId: string;
  bookingRef: string;
}

export async function createQrCharge(input: CreateQrChargeInput): Promise<any> {
  const body = new URLSearchParams();
  body.set('amount', String(thbToSatang(input.amountThb))); // THB → satang
  body.set('currency', 'THB');
  body.set('source[type]', input.sourceType);
  body.set('expires_at', input.expiresAt.toISOString());
  body.set('description', `Uri Herbs Workshop — ${input.bookingRef}`);
  body.set('metadata[booking_id]', input.bookingId);
  body.set('metadata[booking_ref]', input.bookingRef);
  return omiseFetch('/charges', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
}

export async function retrieveCharge(chargeId: string): Promise<any> {
  if (!/^chrg_[A-Za-z0-9_]+$/.test(chargeId)) throw new OmiseError('Invalid charge id', 400);
  return omiseFetch(`/charges/${chargeId}`);
}

// The QR image's download link (served by Omise). We proxy it through
// our own route so the browser never needs anything from Omise directly.
export function qrDownloadUri(charge: any): string | null {
  return charge?.source?.scannable_code?.image?.download_uri || null;
}

export async function fetchQrImage(downloadUri: string): Promise<{ body: ArrayBuffer; contentType: string }> {
  const url = new URL(downloadUri);
  if (url.hostname !== 'api.omise.co') throw new Error('Unexpected QR host');
  const res = await fetch(url.toString(), { headers: { Authorization: authHeader() }, cache: 'no-store' });
  if (!res.ok) throw new Error(`QR download failed (${res.status})`);
  return { body: await res.arrayBuffer(), contentType: res.headers.get('content-type') || 'image/png' };
}

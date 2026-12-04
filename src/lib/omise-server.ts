// ============================================================
// Omise Server Client  (server-only — never import from a
// 'use client' component)
// ============================================================
// Omise (Opn Payments) powers the QR payment options on /book:
// PromptPay (Thai banking apps), WeChat Pay and Alipay+ — the methods
// Stripe/PayPal can't take from Thai locals and Chinese visitors.
//
// No SDK: Omise's REST API is small and form-encoded, so this file
// wraps the three calls we need with plain fetch() + HTTP Basic auth
// (secret key as the username, empty password — Omise's documented
// scheme). OMISE_SECRET_KEY is only ever read here.
//
// All three QR methods use the same flow: create a charge with a
// `source[type]`, Omise returns a QR image, the customer scans it in
// their app, and the charge flips from 'pending' to 'successful'.
// ============================================================

const OMISE_API = 'https://api.omise.co';

// Omise source types for "customer scans a QR shown on our page".
// `wechat_pay_mpm` / `alipayplus_mpm` are Omise's Merchant-Presented
// Mode (C scan B) sources — the QR equivalents of PromptPay.
export const OMISE_QR_TYPES = {
  promptpay: 'promptpay',
  wechat_pay: 'wechat_pay_mpm',
  alipay: 'alipayplus_mpm',
} as const;

export type OmiseQrMethod = keyof typeof OMISE_QR_TYPES;

export function isOmiseQrMethod(v: unknown): v is OmiseQrMethod {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(OMISE_QR_TYPES, v);
}

export function isOmiseConfigured(): boolean {
  return !!process.env.OMISE_SECRET_KEY;
}

function authHeader(): string {
  const key = process.env.OMISE_SECRET_KEY;
  if (!key) throw new Error('OMISE_SECRET_KEY is not configured');
  return 'Basic ' + Buffer.from(`${key}:`).toString('base64');
}

export class OmiseError extends Error {
  code?: string;
  status?: number;
  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'OmiseError';
    this.code = code;
    this.status = status;
  }
}

async function omiseRequest(path: string, init: { method?: string; form?: Record<string, string> } = {}): Promise<any> {
  const res = await fetch(`${OMISE_API}${path}`, {
    method: init.method || (init.form ? 'POST' : 'GET'),
    headers: {
      Authorization: authHeader(),
      ...(init.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: init.form ? new URLSearchParams(init.form).toString() : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.object === 'error') {
    // Omise errors look like { object: 'error', code, message } — safe
    // to surface (they describe the request, never a secret).
    throw new OmiseError(data?.message || `Omise request failed (${res.status})`, data?.code, res.status);
  }
  return data;
}

// THB is 2-decimal on Omise too: amounts are in satang (฿1,840 → 184000).
export function thbToSatang(amountThb: number): number {
  return Math.round(amountThb * 100);
}

export interface CreateQrChargeParams {
  method: OmiseQrMethod;
  amountThb: number;
  description: string;
  metadata: Record<string, string>;
  expiresAt: Date;
}

export async function createQrCharge(p: CreateQrChargeParams): Promise<any> {
  const form: Record<string, string> = {
    amount: String(thbToSatang(p.amountThb)),
    currency: 'THB',
    'source[type]': OMISE_QR_TYPES[p.method],
    description: p.description,
    // QR stops being payable here — kept shorter than the booking's
    // own 30-min pending_payment hold so a customer can never pay a
    // QR for a slot that was already released.
    expires_at: p.expiresAt.toISOString(),
  };
  for (const [k, v] of Object.entries(p.metadata)) form[`metadata[${k}]`] = v;
  return omiseRequest('/charges', { form });
}

export async function getCharge(chargeId: string): Promise<any> {
  if (!/^chrg_[A-Za-z0-9_]+$/.test(chargeId)) throw new OmiseError('Invalid charge id', 'invalid_charge');
  return omiseRequest(`/charges/${chargeId}`);
}

// Stops a pending QR from being paid (e.g. customer switches method).
export async function expireCharge(chargeId: string): Promise<void> {
  if (!/^chrg_[A-Za-z0-9_]+$/.test(chargeId)) return;
  await omiseRequest(`/charges/${chargeId}/expire`, { method: 'POST' }).catch(() => {});
}

// The QR image URL Omise returns can require secret-key auth to
// download, so /api/payments/omise/qr proxies it through this.
export async function fetchQrImage(downloadUri: string): Promise<{ body: ArrayBuffer; contentType: string }> {
  const url = new URL(downloadUri);
  if (url.hostname !== 'api.omise.co') throw new OmiseError('Unexpected QR host');
  const res = await fetch(url.toString(), { headers: { Authorization: authHeader() }, cache: 'no-store' });
  if (!res.ok) throw new OmiseError(`QR download failed (${res.status})`);
  return { body: await res.arrayBuffer(), contentType: res.headers.get('content-type') || 'image/png' };
}

export function qrDownloadUri(charge: any): string | null {
  return charge?.source?.scannable_code?.image?.download_uri || null;
}

// ── Webhook signature (optional, extra layer) ──
// Omise signs webhooks with HMAC-SHA256 when a webhook secret is set
// in the dashboard: signature = HMAC(base64decode(secret),
// `${timestamp}.${rawBody}`), hex, in Omise-Signature (two
// comma-separated values during secret rotation). Our webhook does
// NOT trust the payload either way — it re-fetches the charge from
// Omise's API with our secret key — so this is defence in depth.
export async function verifyWebhookSignature(rawBody: string, signatureHeader: string | null, timestamp: string | null): Promise<boolean> {
  const secret = process.env.OMISE_WEBHOOK_SECRET;
  if (!secret) return true; // not configured → rely on the API re-fetch
  if (!signatureHeader || !timestamp) return false;
  const { createHmac, timingSafeEqual } = await import('crypto');
  const expected = createHmac('sha256', Buffer.from(secret, 'base64')).update(`${timestamp}.${rawBody}`).digest('hex');
  return signatureHeader.split(',').map(s => s.trim()).some(sig => {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

// ============================================================
// /api/bookings/refund-details: PromptPay refund bank details
// ============================================================
// Omise cannot refund PromptPay (Omise email, 5 Dec 2026), so the shop
// refunds by bank transfer. This route collects the customer's bank
// name / account name / account number for that transfer.
//
// GET  ?token=<cancel_token>  → { booking_ref, first_name, amount_thb, eligible }
// POST { token, bank_name, account_name, account_number, note? }
//      → emails the details to the shop (and a masked receipt to the
//        customer). NOTHING is written to the database: the details
//        exist only in that one owner email, which the owner deletes
//        once the transfer is done.
//
// Eligible: a cancelled, paid PromptPay booking that is owed a refund
// (cancelled by the shop, or by the customer 48h+ before the start).
// Authorization is the booking's secret cancel_token, as on /cancel.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';
import { FREE_CANCEL_HOURS, workshopStart } from '@/lib/cancel-policy';
import { isPromptPay } from '@/lib/payment-methods';
import { OWNER_EMAIL, SHOP_NAME, escapeHtml, sendEmailViaResend } from '@/lib/notifications';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(token: string) {
  const db = getServiceClient();
  const { data } = await db
    .from('bookings')
    .select('id, booking_ref, customer_name, customer_email, customer_phone, slot_date, start_time, total_price_thb, payment_method, payment_status, payment_provider_ref, status, cancelled_at, cancelled_by')
    .eq('cancel_token', token)
    .maybeSingle();
  return data;
}

function isEligible(b: any): boolean {
  if (!b || b.status !== 'cancelled' || b.payment_status !== 'paid' || !isPromptPay(b.payment_method)) return false;
  if (b.cancelled_by === 'staff') return true;
  if (!b.cancelled_at) return false;
  const hours = (workshopStart(b.slot_date, b.start_time).getTime() - new Date(b.cancelled_at).getTime()) / 36e5;
  return hours >= FREE_CANCEL_HOURS;
}

function clean(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max) : '';
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || '';
  if (!UUID_RE.test(token)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const b = await load(token);
  if (!b) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json(
    {
      booking_ref: b.booking_ref,
      first_name: String(b.customer_name || '').split(' ')[0],
      amount_thb: b.total_price_thb,
      eligible: isEligible(b),
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  const rate = await checkRateLimit('refund-details', getClientIp(request), { maxHits: 5, windowSeconds: 60 * 60 });
  if (!rate.allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'invalid_request' }, { status: 400 }); }

  const token = clean(body.token, 64);
  const bankName = clean(body.bank_name, 80);
  const accountName = clean(body.account_name, 120);
  const accountNumber = clean(body.account_number, 40).replace(/[\s-]/g, '');
  const note = clean(body.note, 500);
  if (!UUID_RE.test(token)) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!bankName || !accountName || !/^[0-9]{6,20}$/.test(accountNumber)) {
    return NextResponse.json({ error: 'invalid_details' }, { status: 400 });
  }

  const b = await load(token);
  if (!b) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!isEligible(b)) return NextResponse.json({ error: 'not_eligible' }, { status: 409 });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error(`refund-details: RESEND_API_KEY not configured (${b.booking_ref})`);
    return NextResponse.json({ error: 'send_failed' }, { status: 500 });
  }

  const amount = `฿${Number(b.total_price_thb).toLocaleString()}`;
  const masked = `••••${accountNumber.slice(-4)}`;
  const e = escapeHtml;

  try {
    await sendEmailViaResend(
      {
        to: OWNER_EMAIL,
        replyTo: b.customer_email || undefined,
        subject: `REFUND DUE — PromptPay bank transfer · ${b.booking_ref} · ${amount}`,
        html: `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:20px;">
  <h2 style="color:#8A4B3C;margin:0 0 6px;">PromptPay refund: bank details</h2>
  <p style="font-size:14px;color:#2D4639;margin:0 0 14px;"><strong>PromptPay — refund by bank transfer, not in Omise.</strong> Omise cannot refund PromptPay.</p>
  <table style="font-size:14px;color:#2D4639;border-collapse:collapse;width:100%;">
    <tr><td style="padding:6px 0;color:#8A7668;">Booking</td><td>${e(b.booking_ref)}</td></tr>
    <tr><td style="padding:6px 0;color:#8A7668;">Amount to transfer</td><td><strong>${amount}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#8A7668;">Customer</td><td>${e(b.customer_name || '')}${b.customer_phone ? ` · ${e(b.customer_phone)}` : ''}</td></tr>
    <tr><td style="padding:6px 0;color:#8A7668;">Bank</td><td><strong>${e(bankName)}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#8A7668;">Account name</td><td><strong>${e(accountName)}</strong></td></tr>
    <tr><td style="padding:6px 0;color:#8A7668;">Account number</td><td><strong>${e(accountNumber)}</strong></td></tr>
    ${note ? `<tr><td style="padding:6px 0;color:#8A7668;">Note</td><td>${e(note)}</td></tr>` : ''}
    <tr><td style="padding:6px 0;color:#8A7668;">Omise charge</td><td style="font-size:12px;">${e(b.payment_provider_ref || '')}</td></tr>
  </table>
  <p style="font-size:12px;color:#8A7668;margin-top:16px;">These bank details are NOT saved on the website. They exist only in this email. Please delete this email once the transfer is done.</p>
</div>`.trim(),
        text: `REFUND DUE — PromptPay bank transfer (NOT in Omise; Omise cannot refund PromptPay)

Booking: ${b.booking_ref}
Amount to transfer: ${amount}
Customer: ${b.customer_name || ''}${b.customer_phone ? ` · ${b.customer_phone}` : ''}
Bank: ${bankName}
Account name: ${accountName}
Account number: ${accountNumber}
${note ? `Note: ${note}\n` : ''}Omise charge: ${b.payment_provider_ref || ''}

These bank details are NOT saved on the website. Please delete this email once the transfer is done.`,
      },
      apiKey
    );
  } catch (err: any) {
    console.error(`refund-details: owner email failed for ${b.booking_ref}:`, err?.message);
    return NextResponse.json({ error: 'send_failed' }, { status: 500 });
  }

  // Receipt for the customer: masked account number only.
  if (b.customer_email) {
    await sendEmailViaResend(
      {
        to: b.customer_email,
        replyTo: OWNER_EMAIL,
        subject: `We received your refund details — ${b.booking_ref} · ${SHOP_NAME}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:20px;color:#2D4639;font-size:14px;line-height:1.6;">
<p>Thank you. We received your bank details for the refund of <strong>${amount}</strong> (booking ${e(b.booking_ref)}).</p>
<p>${e(bankName)} · ${e(accountName)} · ${masked}</p>
<p>We will send the refund by bank transfer. If anything above is wrong, just reply to this email.</p>
<p>— ${SHOP_NAME}</p></div>`,
        text: `Thank you. We received your bank details for the refund of ${amount} (booking ${b.booking_ref}).\n\n${bankName} · ${accountName} · ${masked}\n\nWe will send the refund by bank transfer. If anything above is wrong, just reply to this email.\n\n— ${SHOP_NAME}`,
      },
      apiKey
    ).catch((err: any) => console.error(`refund-details: customer receipt failed for ${b.booking_ref}:`, err?.message));
  }

  return NextResponse.json({ ok: true, masked_account: masked });
}

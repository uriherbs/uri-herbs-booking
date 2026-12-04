// ============================================================
// Confirm a booking from an Omise charge  (server-only)
// ============================================================
// Shared by the two places that can learn an Omise QR was paid:
//   • /api/payments/omise/status  — the /book page polls this while
//     the QR is on screen, so the customer moves on within seconds;
//   • /api/payments/omise/webhook — Omise's charge.complete event, the
//     backstop if the customer closed the tab right after paying.
// Both always pass a charge fetched from Omise's own API with our
// secret key — never one from a request body — so a forged request
// can't confirm a booking. confirm_booking_payment() is idempotent:
// whichever path runs second just sees the booking already confirmed.
// ============================================================

import { thbToSatang } from './omise-server';
import { sendBookingConfirmationEmails, sendPaymentMismatchEmail } from './notifications';
import { sendAgencyPaidEmail } from './agency-emails';
import { syncBookingToCalendar } from './google-calendar';

export type OmiseConfirmResult =
  | { state: 'confirmed'; bookingRef: string }
  | { state: 'pending' }
  | { state: 'failed'; reason: string }
  | { state: 'mismatch' }
  | { state: 'error'; reason: string };

export async function confirmBookingFromOmiseCharge(db: any, charge: any): Promise<OmiseConfirmResult> {
  const status: string = charge?.status;
  if (status === 'pending') return { state: 'pending' };
  if (status !== 'successful') {
    // 'failed' / 'expired' / 'reversed' — booking stays pending_payment;
    // the customer can generate a new QR or pick another method.
    return { state: 'failed', reason: charge?.failure_message || status || 'unknown' };
  }

  const bookingRef: string | undefined = charge?.metadata?.booking_ref;
  if (!bookingRef) {
    console.error('Omise charge succeeded with no booking_ref in metadata:', charge?.id);
    return { state: 'error', reason: 'missing booking_ref' };
  }

  // Never confirm for less than the booking's current total (a coupon
  // could have been changed after this QR was generated).
  const { data: priced } = await db
    .from('bookings')
    .select('total_price_thb, payment_status, payment_provider_ref')
    .eq('booking_ref', bookingRef)
    .maybeSingle();
  // Already recorded as paid by this same charge (the poll and the
  // webhook both land here) — nothing left to do.
  if (priced?.payment_status === 'paid' && priced?.payment_provider_ref === charge.id) {
    return { state: 'confirmed', bookingRef };
  }
  const paidSatang = Number(charge.amount ?? 0);
  if (priced && paidSatang < thbToSatang(priced.total_price_thb)) {
    console.error(`Omise amount mismatch for ${bookingRef}: paid ${paidSatang} satang, total ${priced.total_price_thb} THB`);
    await sendPaymentMismatchEmail({
      bookingRef, provider: 'Omise', paidThb: paidSatang / 100, expectedThb: priced.total_price_thb, providerRef: charge.id,
    }).catch(() => {});
    return { state: 'mismatch' };
  }

  const { data, error } = await db.rpc('confirm_booking_payment', {
    p_booking_ref: bookingRef,
    p_payment_method: 'omise',
    p_payment_provider_ref: charge.id,
  });

  if (error) {
    // e.g. BOOKING_NOT_PAYABLE — the 30-min expiry already cancelled it.
    // Real money arrived for a released slot: needs a manual refund.
    console.error(`confirm_booking_payment (omise) failed for ${bookingRef}:`, error.message);
    return { state: 'error', reason: error.message };
  }

  const row = data?.[0];
  if (row?.booking_id) {
    // Same follow-ups as the Stripe webhook. Each email is claimed
    // atomically inside these helpers, so a race between the poll and
    // the webhook can't send anything twice.
    await sendBookingConfirmationEmails(db, row.booking_id).catch((err: any) =>
      console.error(`sendBookingConfirmationEmails threw for ${bookingRef}:`, err?.message)
    );
    await syncBookingToCalendar(db, row.booking_id);
    await sendAgencyPaidEmail(db, row.booking_id).catch((err: any) =>
      console.error(`sendAgencyPaidEmail threw for ${bookingRef}:`, err?.message)
    );
  }
  return { state: 'confirmed', bookingRef: row?.booking_ref || bookingRef };
}

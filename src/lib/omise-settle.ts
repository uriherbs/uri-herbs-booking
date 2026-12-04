// ============================================================
// Omise — settle a charge against its booking (server-only)
// ============================================================
// Shared by the status-poll route and the webhook route. Both always
// pass a charge object they just RE-FETCHED from the Omise API by id
// (never a webhook body or anything from the browser), so the status
// and amount here are Omise's own.
//
// Same rules as the Stripe/PayPal paths:
//   • confirm only when Omise says status === 'successful'
//   • refuse to confirm if paid < booking total → email the shop
//   • confirm via confirm_booking_payment() (idempotent), then the
//     idempotent sendBookingConfirmationEmails + calendar sync
// ============================================================

import { thbToSatang } from '@/lib/stripe-server';
import { OMISE_SOURCES } from '@/lib/omise-server';
import { sendBookingConfirmationEmails, sendPaymentMismatchEmail, sendPaymentNeedsAttentionEmail } from '@/lib/notifications';
import { sendAgencyPaidEmail } from '@/lib/agency-emails';
import { syncBookingToCalendar } from '@/lib/google-calendar';

export type SettleResult =
  | 'pending'      // not paid yet — keep waiting
  | 'expired'      // QR timed out — customer can get a new one
  | 'failed'       // Omise says failed — customer can try again
  | 'confirmed'    // paid and booking confirmed
  | 'mismatch'     // paid less than the booking total — shop emailed, NOT confirmed
  | 'needs_staff'; // paid, but booking couldn't be confirmed — shop emailed

export function chargeState(charge: any): 'pending' | 'expired' | 'failed' | 'successful' {
  if (charge?.status === 'successful' && charge?.paid) return 'successful';
  if (charge?.status === 'expired' || charge?.expired) return 'expired';
  if (charge?.status === 'pending') return 'pending';
  return 'failed'; // failed, reversed, or anything unexpected
}

export function methodForCharge(charge: any): string {
  const type = String(charge?.source?.type || 'unknown');
  return OMISE_SOURCES[type]?.paymentMethod || `omise_${type}`;
}

export async function settleOmiseCharge(db: any, charge: any): Promise<{ result: SettleResult; bookingRef?: string }> {
  const state = chargeState(charge);
  if (state !== 'successful') return { result: state };

  const bookingId = charge?.metadata?.booking_id;
  const paidThb = Number(charge.amount || 0) / 100;
  if (!bookingId) {
    console.error('Omise: successful charge with no booking_id in metadata:', charge.id);
    return { result: 'needs_staff' };
  }

  const { data: booking } = await db
    .from('bookings')
    .select('id, booking_ref, status, total_price_thb, payment_status, payment_provider_ref')
    .eq('id', bookingId)
    .maybeSingle();
  if (!booking) {
    console.error(`Omise: successful charge ${charge.id} for unknown booking ${bookingId}`);
    return { result: 'needs_staff' };
  }
  const ref = booking.booking_ref;

  // Already confirmed by THIS charge (webhook and poll both arrive) → done.
  if (booking.status === 'confirmed' && booking.payment_status === 'paid') {
    if (booking.payment_provider_ref !== charge.id) {
      // Paid twice (e.g. an old QR and a new one). Keep the booking as it
      // is and tell the shop to refund the extra payment.
      await sendPaymentNeedsAttentionEmail({
        bookingRef: ref, provider: 'Omise', paidThb, providerRef: charge.id,
        problem: `this booking was already paid (${booking.payment_provider_ref || 'other payment'}). This looks like a second payment — please refund it.`,
      });
    }
    return { result: 'confirmed', bookingRef: ref };
  }

  if (String(charge.currency).toLowerCase() !== 'thb' || Number(charge.amount || 0) < thbToSatang(booking.total_price_thb)) {
    console.error(`Omise amount mismatch for ${ref}: paid ${charge.amount} ${charge.currency}, total ${booking.total_price_thb} THB`);
    await sendPaymentMismatchEmail({ bookingRef: ref, provider: 'Omise', paidThb, expectedThb: booking.total_price_thb, providerRef: charge.id });
    return { result: 'mismatch', bookingRef: ref };
  }

  const { data, error } = await db.rpc('confirm_booking_payment', {
    p_booking_ref: ref,
    p_payment_method: methodForCharge(charge),
    p_payment_provider_ref: charge.id,
  });

  if (error) {
    // e.g. BOOKING_NOT_PAYABLE: the 30-min cleanup already cancelled the
    // booking. Money arrived but we can't honour it automatically.
    console.error(`confirm_booking_payment failed for ${ref}:`, error.message);
    await sendPaymentNeedsAttentionEmail({
      bookingRef: ref, provider: 'Omise', paidThb, providerRef: charge.id,
      problem: `the payment succeeded but the booking could not be confirmed (${error.message}).`,
    });
    return { result: 'needs_staff', bookingRef: ref };
  }

  const confirmedId = data?.[0]?.booking_id;
  if (confirmedId) {
    // Best-effort — a failed email must never undo a real payment.
    await sendBookingConfirmationEmails(db, confirmedId).catch((err: any) =>
      console.error(`sendBookingConfirmationEmails threw for ${ref}:`, err?.message)
    );
    await syncBookingToCalendar(db, confirmedId);
    await sendAgencyPaidEmail(db, confirmedId).catch((err: any) =>
      console.error(`sendAgencyPaidEmail threw for ${ref}:`, err?.message)
    );
  }
  return { result: 'confirmed', bookingRef: ref };
}

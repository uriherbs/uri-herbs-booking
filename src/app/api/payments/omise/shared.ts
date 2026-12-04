// Shared helpers for the /api/payments/omise/* routes (server-only).
import { getServiceClient } from '@/lib/supabase';
import { retrieveCharge } from '@/lib/omise-server';

// Loads a charge from Omise and checks it really belongs to this
// booking (via the metadata WE set when creating it). booking_id is a
// UUID only the customer's own browser knows.
export async function loadChargeForBooking(bookingId: string, chargeId: string) {
  if (!bookingId || !chargeId) return { error: 'booking_id and charge_id are required', status: 400 } as const;
  const charge = await retrieveCharge(chargeId);
  if (charge?.metadata?.booking_id !== bookingId) {
    return { error: 'Payment does not match this booking.', status: 400 } as const;
  }
  return { charge, db: getServiceClient() } as const;
}

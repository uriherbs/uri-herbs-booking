-- Allow Omise webhook events in the payment_events audit log.
-- Applied to Supabase on 2026-12-04 (owner approved).
alter table public.payment_events drop constraint if exists payment_events_provider_check;
alter table public.payment_events add constraint payment_events_provider_check
  check (provider = any (array['stripe'::text, 'paypal'::text, 'omise'::text]));

-- Allow Omise webhook events in the payment_events audit log.
-- NOT applied yet — needs the owner's OK. The Omise code works
-- without it (the audit insert is best-effort and just logs a warning).
alter table public.payment_events drop constraint if exists payment_events_provider_check;
alter table public.payment_events add constraint payment_events_provider_check
  check (provider = any (array['stripe'::text, 'paypal'::text, 'omise'::text]));

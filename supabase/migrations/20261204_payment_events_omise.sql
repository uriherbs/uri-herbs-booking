-- Allow Omise webhook events in the payment audit table.
-- (Without this, Omise webhooks still confirm bookings — the insert just
-- fails and is logged — but there is no audit row / duplicate guard.)
alter table public.payment_events drop constraint if exists payment_events_provider_check;
alter table public.payment_events
  add constraint payment_events_provider_check
  check (provider = any (array['stripe'::text, 'paypal'::text, 'omise'::text]));

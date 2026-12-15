-- OTA bookings: record what the travel site actually pays the shop.
--
-- Same meaning as agency bookings already use:
--   total_price_thb  = what the shop receives (the platform's net payout)
--   retail_price_thb = what the guest paid on the platform (gross)
-- When the net amount is not known for a platform, net_unknown = true and
-- total_price_thb is 0, so no made-up price is counted as income.
--
-- Existing rows are NOT changed by this migration.

alter table public.bookings
  add column if not exists net_unknown boolean not null default false;

comment on column public.bookings.net_unknown is
  'OTA booking whose net payout is not known yet: total_price_thb is 0 and must be shown as "unknown", not as income.';

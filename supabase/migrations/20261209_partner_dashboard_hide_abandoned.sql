-- ============================================================
-- Partner dashboard: hide abandoned checkouts (owner, 2026-12-09)
-- ============================================================
-- Problem: a customer (or a test) who opens a booking with a partner's
-- code and leaves the online payment page creates a booking that is
-- later auto-cancelled. It never was a real sale, but it showed on the
-- partner's dashboard as a "Cancelled" row.
--
-- Owner's rule:
--   * paid online, not yet attended         -> Pending  (state 'upcoming')
--   * pay on arrival (payment_method later) -> Pending  (state 'upcoming')
--   * guest arrived                         -> Earned   (state 'came')
--   * still waiting for online payment      -> hidden   (unchanged)
--   * cancelled after it was a real booking -> shown as Cancelled, no commission
--     (paid online, or confirmed pay-on-arrival)
--   * cancelled without ever being paid/confirmed (abandoned checkout) -> hidden  (NEW)
--
-- Only change vs. the live function: the extra condition in the WHERE of CTE b.
-- ============================================================

CREATE OR REPLACE FUNCTION public.partner_dashboard(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_p record; v_today date := (now() at time zone 'Asia/Bangkok')::date; v_out jsonb;
begin
  select * into v_p from partners where dashboard_token = p_token and is_active;
  if not found then return null; end if;
  with b as (
    select bk.slot_date, bk.num_participants, bk.total_price_thb, bk.status::text as status,
           bk.attendance_status, bk.is_private, pk.name as package_name, upper(c.code) as code,
           date_trunc('month', bk.slot_date)::date as month,
           case
             when bk.status::text = 'cancelled' then 'cancelled'
             when bk.status::text not in ('confirmed', 'completed', 'no_show') then 'pending'
             when bk.attendance_status = 'arrived' then 'came'
             when bk.attendance_status = 'no_show' then 'no_show'
             when bk.slot_date >= v_today then 'upcoming'
             else 'not_marked'
           end as state,
           round(bk.total_price_thb * v_p.commission_pct / 100.0)::int as commission
    from bookings bk
    join coupons c on c.id = bk.coupon_id
    join packages pk on pk.id = bk.package_id
    where c.partner_id = v_p.id
      and bk.status::text <> 'pending_payment'
      -- NEW: a cancelled booking is shown only if it had been a real booking
      and (bk.status::text <> 'cancelled' or bk.paid_at is not null or coalesce(bk.payment_method, '') = 'later')
  )
  select jsonb_build_object(
    'partner', jsonb_build_object('name', v_p.name, 'handle', v_p.handle, 'commission_pct', v_p.commission_pct),
    'codes', coalesce((select jsonb_agg(jsonb_build_object(
                'code', upper(c.code), 'discount_type', c.discount_type, 'discount_value', c.discount_value,
                'valid_until', c.valid_until, 'active', c.is_active) order by c.created_at)
              from coupons c where c.partner_id = v_p.id), '[]'::jsonb),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object(
                'date', b.slot_date, 'package', b.package_name, 'guests', b.num_participants,
                'private', b.is_private, 'code', b.code, 'state', b.state,
                'commission', case when b.state = 'came' then b.commission else 0 end,
                'expected', case when b.state in ('upcoming', 'not_marked') then b.commission else 0 end)
                order by b.slot_date desc)
              from (select * from b order by slot_date desc limit 100) b), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(m order by m->>'month' desc) from (
                select jsonb_build_object(
                  'month', b.month,
                  'bookings', count(*) filter (where b.state <> 'cancelled'),
                  'guests', coalesce(sum(b.num_participants) filter (where b.state <> 'cancelled'), 0),
                  'came_guests', coalesce(sum(b.num_participants) filter (where b.state = 'came'), 0),
                  'earned', coalesce(sum(b.commission) filter (where b.state = 'came'), 0),
                  'expected', coalesce(sum(b.commission) filter (where b.state in ('upcoming', 'not_marked')), 0),
                  'paid_at', (select pp.paid_at from partner_payouts pp where pp.partner_id = v_p.id and pp.month = b.month),
                  'paid_amount', (select pp.amount_thb from partner_payouts pp where pp.partner_id = v_p.id and pp.month = b.month)
                ) as m
                from b group by b.month) x), '[]'::jsonb)
  ) into v_out;
  return v_out;
end;
$function$;

-- ============================================================
-- Guest health & allergy questionnaire (owner request 2026-12-15)
-- ============================================================
-- Replaces the systeme.io questionnaire guests reach by scanning the
-- QR code in the workshop (uriherbs.com/health).
--
-- This is health data (PDPA "sensitive personal data"):
--   - RLS on; NO insert/select policy for anon. The form posts to
--     /api/health-form, which writes with the service role.
--   - Only active admin_staff (is_admin()) can read or delete rows.
--   - Never copied into leads / marketing. The optional newsletter
--     tick adds only name + email to leads, in the API route.
--   - Rows are deleted automatically 30 days after they are sent
--     (pg_cron job "purge-health-forms").
-- ============================================================

create table if not exists public.health_forms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  workshop_date date not null,
  language text not null default 'en',
  name text not null,
  age int,
  country text,
  phone text,
  email text,
  medical_condition boolean not null,
  medical_details text,
  blood_pressure_sugar boolean not null,
  blood_details text,
  allergies boolean not null,
  allergy_details text,
  ingredient_sensitivity boolean not null,
  ingredients text[] not null default '{}',
  ingredient_details text,
  heard_from text,
  waiver_accepted boolean not null,
  waiver_text text,
  newsletter_opt_in boolean not null default false
);

create index if not exists health_forms_workshop_date_idx on public.health_forms (workshop_date);

alter table public.health_forms enable row level security;

drop policy if exists "Admins read health forms" on public.health_forms;
create policy "Admins read health forms" on public.health_forms
  for select using (is_admin());

drop policy if exists "Admins delete health forms" on public.health_forms;
create policy "Admins delete health forms" on public.health_forms
  for delete using (is_admin());

create or replace function public.purge_old_health_forms(keep_days int default 30)
returns int
language sql
security definer
set search_path = public, pg_temp
as $$
  with gone as (
    delete from public.health_forms
    where created_at < now() - make_interval(days => keep_days)
    returning 1
  )
  select count(*)::int from gone;
$$;

revoke all on function public.purge_old_health_forms(int) from public, anon, authenticated;

-- Daily at 00:45 Chiang Mai time (17:45 UTC).
select cron.unschedule('purge-health-forms')
where exists (select 1 from cron.job where jobname = 'purge-health-forms');
select cron.schedule('purge-health-forms', '45 17 * * *', $$select public.purge_old_health_forms(30);$$);

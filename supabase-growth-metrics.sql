-- ============================================================================
-- Canoodle — growth metrics (read-only)
--
-- Paste into the SQL Editor and click Run whenever you want the numbers.
-- It only reads data that's already in the database - no tracking SDK, no
-- extra data collected - and leaves out the sample accounts.
--
-- One row per sign-up week (most recent first):
--   signups          new real accounts that week
--   tagged_partner   % who tagged a partner on at least one pin
--   invites_sent     partner invites those accounts sent
--   invites_used     % of those invites a partner signed up and used
--   second_pin_14d   % who logged a second pin within 14 days of their
--                    first (only counts accounts whose first pin is at
--                    least 14 days old, so recent weeks aren't unfairly low)
-- ============================================================================

with real_users as (
  select id, date_trunc('week', coalesce(created_at, now()))::date as signup_week
  from public.profiles
  where not is_sample
),
first_pins as (
  select user_id,
         min(timestamp) as first_ts,
         (array_agg(timestamp order by timestamp))[2] as second_ts
  from public.pins
  group by user_id
),
per_user as (
  select
    u.id,
    u.signup_week,
    exists (select 1 from public.shag_authentications s where s.from_user_id = u.id) as tagged,
    (select count(*) from public.partner_invites i where i.from_user_id = u.id) as invites,
    (select count(*) from public.partner_invites i where i.from_user_id = u.id and i.accepted_by is not null) as invites_accepted,
    f.first_ts <= (extract(epoch from now()) * 1000)::bigint - 14 * 86400000::bigint as pin_eligible,
    f.second_ts <= f.first_ts + 14 * 86400000::bigint as second_pin_soon
  from real_users u
  left join first_pins f on f.user_id = u.id
)
select
  signup_week,
  count(*) as signups,
  round(100.0 * count(*) filter (where tagged) / nullif(count(*), 0)) as tagged_partner_pct,
  sum(invites) as invites_sent,
  round(100.0 * sum(invites_accepted) / nullif(sum(invites), 0)) as invites_used_pct,
  round(100.0 * count(*) filter (where pin_eligible and second_pin_soon)
        / nullif(count(*) filter (where pin_eligible), 0)) as second_pin_14d_pct
from per_user
group by signup_week
order by signup_week desc;

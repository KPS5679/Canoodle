-- ============================================================================
-- Shagg — rate limits and report alerts
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- 1. RATE LIMITS
--    A per-user counter (fixed time windows) checked on every insert that a
--    user could spam: messages, group messages, posts, pins, friend requests,
--    partner tags, reports, plus comments and likes inside their functions.
--    Limits are well above normal use. Going over raises an error whose
--    message starts with "rate_limited:" - the app shows a friendly "slow
--    down" message for it.
--
-- 2. REPORT ALERTS
--    Every new report sends an email to the support inbox through Resend
--    (https://resend.com), straight from the database via pg_net. It stays
--    switched off until you store two secrets in Supabase Vault:
--
--      select vault.create_secret('re_your_resend_api_key', 'resend_api_key');
--      select vault.create_secret('shagg.app.support@gmail.com', 'report_alert_email');
--
--    With Resend's test sender (onboarding@resend.dev) the alert address must
--    be the email your Resend account is registered with. Once you verify
--    your own domain in Resend, change ALERT_FROM below to an address on it.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Rate limits
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limits (
  user_id text not null,
  action text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (user_id, action, window_start)
);
-- No policies: only the SECURITY DEFINER function below touches it.
alter table public.rate_limits enable row level security;

create or replace function public.check_rate_limit(p_action text, p_max int, p_window_seconds int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  bucket timestamptz;
  used int;
begin
  -- Server-side jobs and the SQL editor have no user; never limit those.
  if uid is null then
    return;
  end if;

  bucket := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into rate_limits (user_id, action, window_start, count)
    values (uid, p_action, bucket, 1)
    on conflict (user_id, action, window_start)
    do update set count = rate_limits.count + 1
    returning count into used;

  if used > p_max then
    raise exception 'rate_limited: You''re doing that too often. Please wait a moment and try again.';
  end if;

  -- Housekeeping: drop this user's expired windows as we go.
  delete from rate_limits where user_id = uid and window_start < now() - interval '2 days';
end;
$$;
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;

-- Trigger wrapper: arguments are pairs of (action, max, window seconds).
create or replace function public.rate_limit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  i int := 0;
begin
  while i + 2 < tg_nargs loop
    perform public.check_rate_limit(tg_argv[i], tg_argv[i + 1]::int, tg_argv[i + 2]::int);
    i := i + 3;
  end loop;
  return new;
end;
$$;

drop trigger if exists rate_limit_messages on public.messages;
create trigger rate_limit_messages before insert on public.messages
  for each row execute function public.rate_limit_trigger('message_minute', '30', '60', 'message_day', '1000', '86400');

drop trigger if exists rate_limit_group_messages on public.group_messages;
create trigger rate_limit_group_messages before insert on public.group_messages
  for each row execute function public.rate_limit_trigger('group_message_minute', '30', '60', 'group_message_day', '1000', '86400');

drop trigger if exists rate_limit_posts on public.posts;
create trigger rate_limit_posts before insert on public.posts
  for each row execute function public.rate_limit_trigger('post_10min', '10', '600', 'post_day', '50', '86400');

drop trigger if exists rate_limit_pins on public.pins;
create trigger rate_limit_pins before insert on public.pins
  for each row execute function public.rate_limit_trigger('pin_hour', '30', '3600');

drop trigger if exists rate_limit_friend_requests on public.friend_requests;
create trigger rate_limit_friend_requests before insert on public.friend_requests
  for each row execute function public.rate_limit_trigger('friend_request_hour', '30', '3600');

drop trigger if exists rate_limit_shag_authentications on public.shag_authentications;
create trigger rate_limit_shag_authentications before insert on public.shag_authentications
  for each row execute function public.rate_limit_trigger('tag_hour', '20', '3600');

drop trigger if exists rate_limit_reports on public.reports;
create trigger rate_limit_reports before insert on public.reports
  for each row execute function public.rate_limit_trigger('report_hour', '10', '3600');

-- Comments and likes live inside posts, so limit them in their functions.
-- (Same bodies as migration 11, plus the rate-limit check.)
create or replace function public.add_post_comment(p_post_id text, p_comment jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  author profiles;
  body text := btrim(coalesce(p_comment->>'content', ''));
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if length(body) = 0 or length(body) > 1000 then
    raise exception 'comment must be 1-1000 characters';
  end if;
  if not exists (
    select 1 from posts po
    where po.id = p_post_id
      and (po.user_id = uid or not po.is_hidden)
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = po.user_id and b.blocked_id = uid)
           or (b.blocker_id = uid and b.blocked_id = po.user_id)
      )
  ) then
    raise exception 'post not found';
  end if;
  perform public.check_rate_limit('comment_minute', 20, 60);

  select * into author from profiles where id = uid;

  update posts
    set comments = coalesce(comments, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'id', 'comment-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8),
      'userId', uid,
      'username', author.username,
      'profileImage', author.profile_image,
      'content', body,
      'timestamp', (extract(epoch from clock_timestamp()) * 1000)::bigint
    ))
    where id = p_post_id;
end;
$$;
grant execute on function public.add_post_comment(text, jsonb) to authenticated;

create or replace function public.toggle_post_like(p_post_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (
    select 1 from posts po
    where po.id = p_post_id
      and (po.user_id = uid or not po.is_hidden)
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = po.user_id and b.blocked_id = uid)
           or (b.blocker_id = uid and b.blocked_id = po.user_id)
      )
  ) then
    raise exception 'post not found';
  end if;
  perform public.check_rate_limit('like_minute', 120, 60);

  if exists (select 1 from posts where id = p_post_id and uid = any(liked_by)) then
    update posts set liked_by = array_remove(liked_by, uid), likes = greatest(0, likes - 1)
      where id = p_post_id;
  else
    update posts set liked_by = array_append(liked_by, uid), likes = likes + 1
      where id = p_post_id;
  end if;
end;
$$;
grant execute on function public.toggle_post_like(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Report alerts
-- ---------------------------------------------------------------------------
create extension if not exists pg_net;

create or replace function public.send_report_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Resend's shared test sender; replace once you verify your own domain.
  alert_from constant text := 'Shagg Reports <onboarding@resend.dev>';
  api_key text;
  alert_to text;
  reporter_name text;
  reported_name text;
  what text;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key';
  select decrypted_secret into alert_to from vault.decrypted_secrets where name = 'report_alert_email';
  -- Not configured yet: report still saves, just no email.
  if api_key is null or alert_to is null then
    return new;
  end if;

  select username into reporter_name from profiles where id = new.reporter_id;
  select username into reported_name from profiles where id = new.reported_id;
  what := case
    when new.content_type is not null then initcap(new.content_type) || ' ' || new.content_id || ' (hidden pending review)'
    else 'User account'
  end;

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || api_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', alert_from,
      'to', jsonb_build_array(alert_to),
      'subject', 'New report: ' || coalesce(new.reason, 'no reason given'),
      'text',
        'A new report needs review.' || E'\n\n' ||
        'Reported: ' || what || E'\n' ||
        'Reported user: ' || coalesce(reported_name, '?') || ' (' || new.reported_id || ')' || E'\n' ||
        'Reported by: ' || coalesce(reporter_name, '?') || ' (' || new.reporter_id || ')' || E'\n' ||
        'Reason: ' || coalesce(new.reason, '') || E'\n' ||
        'Details: ' || coalesce(nullif(new.details, ''), '-') || E'\n\n' ||
        'Review it in Supabase: Table Editor > reports. To restore hidden content, set is_hidden = false on the pin or post.'
    )
  );
  return new;
exception when others then
  -- Never let an email problem block the report itself.
  return new;
end;
$$;

drop trigger if exists send_report_alert on public.reports;
create trigger send_report_alert after insert on public.reports
  for each row execute function public.send_report_alert();

notify pgrst, 'reload schema';

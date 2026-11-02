-- ============================================================================
-- Canoodle — partner invites
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Run it BEFORE installing the app build that has "Invite your partner".
--
-- What this adds:
--   A user whose partner isn't on Canoodle yet can send them an invite code
--   (optionally for one pin). When the partner signs up and enters the code,
--   accept_partner_invite():
--     - sends them a friend request from the inviter (unless they're
--       already friends or a request is already waiting), and
--     - if the invite was for a pin, tags them on it, so they're asked to
--       confirm it - exactly as if the inviter had tagged them in the app.
--   Codes are single-use and expire after 14 days.
-- ============================================================================

create table if not exists public.partner_invites (
  code text primary key default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  from_user_id text not null references public.profiles(id) on delete cascade,
  pin_id text references public.pins(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_by text references public.profiles(id) on delete set null,
  accepted_at timestamptz
);
create index if not exists partner_invites_from_user_idx on public.partner_invites (from_user_id, created_at);
alter table public.partner_invites enable row level security;

-- The inviter can see and create their own invites. Nobody can read anyone
-- else's, so codes can't be listed; accepting goes through the function below.
drop policy if exists "partner_invites_select_own" on public.partner_invites;
create policy "partner_invites_select_own" on public.partner_invites
  for select to authenticated using (from_user_id = auth.uid()::text);

drop policy if exists "partner_invites_insert_own" on public.partner_invites;
create policy "partner_invites_insert_own" on public.partner_invites
  for insert to authenticated
  with check (
    from_user_id = auth.uid()::text
    and accepted_by is null
    and accepted_at is null
    and (pin_id is null or exists (
      select 1 from public.pins p
      where p.id = pin_id and p.user_id = auth.uid()::text
        and p.is_authenticated = false and p.is_single_player = false
    ))
  );

-- Server-set fields can't be chosen by the client, and invites are limited
-- to 20 a day per user.
create or replace function public.check_partner_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.code := default_partner_invite_code();
  new.created_at := now();
  new.expires_at := now() + interval '14 days';
  if (select count(*) from partner_invites
      where from_user_id = new.from_user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited: You''ve sent a lot of invites today. Please try again tomorrow.';
  end if;
  return new;
end;
$$;

create or replace function public.default_partner_invite_code()
returns text
language sql
as $$
  select upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
$$;

drop trigger if exists check_partner_invite on public.partner_invites;
create trigger check_partner_invite
  before insert on public.partner_invites
  for each row execute function public.check_partner_invite();

-- ---------------------------------------------------------------------------
-- accept_partner_invite(code) -> { from_username, tagged_pin }
-- ---------------------------------------------------------------------------
create or replace function public.accept_partner_invite(p_code text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  inv partner_invites%rowtype;
  inviter profiles%rowtype;
  tagged boolean := false;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into inv from partner_invites
    where code = upper(trim(p_code))
    for update;
  if not found or inv.accepted_by is not null or inv.expires_at < now() then
    raise exception 'invite_invalid: This invite code isn''t valid or has already been used.';
  end if;
  if inv.from_user_id = uid then
    raise exception 'invite_own: That''s your own invite - send it to your partner.';
  end if;
  if exists (
    select 1 from blocks b
    where (b.blocker_id = inv.from_user_id and b.blocked_id = uid)
       or (b.blocker_id = uid and b.blocked_id = inv.from_user_id)
  ) then
    raise exception 'invite_invalid: This invite code isn''t valid or has already been used.';
  end if;

  select * into inviter from profiles where id = inv.from_user_id;

  update partner_invites set accepted_by = uid, accepted_at = now() where code = inv.code;

  -- Friend request from the inviter, unless already connected.
  if not exists (
    select 1 from friendships f
    where (f.user_id = uid and f.friend_id = inv.from_user_id)
       or (f.user_id = inv.from_user_id and f.friend_id = uid)
  ) and not exists (
    select 1 from friend_requests r
    where r.status = 'pending'
      and ((r.from_user_id = uid and r.to_user_id = inv.from_user_id)
        or (r.from_user_id = inv.from_user_id and r.to_user_id = uid))
  ) then
    insert into friend_requests (id, from_user_id, to_user_id, from_username, from_profile_image, status, timestamp)
      values (
        'req-invite-' || inv.code,
        inv.from_user_id, uid, inviter.username, inviter.profile_image, 'pending',
        (extract(epoch from now()) * 1000)::bigint
      );
  end if;

  -- Tag the new partner on the pin, if it can still be tagged.
  if inv.pin_id is not null and exists (
    select 1 from pins p
    where p.id = inv.pin_id and p.user_id = inv.from_user_id
      and p.is_authenticated = false and p.is_single_player = false
  ) and not exists (
    select 1 from shag_authentications s where s.pin_id = inv.pin_id and s.status = 'pending'
  ) then
    insert into shag_authentications (id, pin_id, from_user_id, to_user_id, status, timestamp)
      values (
        'shagauth-invite-' || inv.code,
        inv.pin_id, inv.from_user_id, uid, 'pending',
        (extract(epoch from now()) * 1000)::bigint
      );
    tagged := true;
  end if;

  return json_build_object('from_username', inviter.username, 'tagged_pin', tagged);
end;
$$;
revoke all on function public.accept_partner_invite(text) from public, anon;
grant execute on function public.accept_partner_invite(text) to authenticated;

-- ============================================================================
-- Shagg — authenticated shags
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- What this adds:
--   1. A `shag_authentications` table: when you drop a Standard (non–Single
--      Player) pin, you can tag another user as the other party. That
--      creates a pending row here, mirroring friend_requests but scoped to
--      one pin instead of the relationship between two accounts. The
--      tagged user accepts or rejects it.
--   2. `pins.is_authenticated` / `authenticated_by` / `authenticated_at`,
--      set only by the accept_shag_authentication() function below — never
--      writable directly by either client.
--   3. `profiles.authenticated_shags_count`, incremented atomically inside
--      accept_shag_authentication() (NOT client-maintained like
--      shags_count/single_player_count are today — the caller accepting a
--      tag isn't the profile being incremented, so this can't safely be a
--      client read-modify-write).
--   4. get_global_rankings() now ranks Standard-mode by
--      authenticated_shags_count instead of shags_count — global rankings
--      only count shags the other party actually confirmed. Single Player
--      rankings are untouched (no partner to confirm a solo entry).
--      get_friends_rankings() is UNCHANGED on purpose: it already sums
--      shags_count (every shag, authenticated or not), which is exactly
--      "combined total" for the friends view.
--   5. block_user() now also cancels any pending shag_authentications
--      between the two people, same as it already does for friend_requests.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. pins + profiles columns
-- ---------------------------------------------------------------------------

alter table public.pins
  add column if not exists is_authenticated boolean not null default false;
alter table public.pins
  add column if not exists authenticated_by text references public.profiles(id);
alter table public.pins
  add column if not exists authenticated_at timestamptz;

alter table public.profiles
  add column if not exists authenticated_shags_count integer not null default 0;

-- ---------------------------------------------------------------------------
-- 2. shag_authentications table + RLS
-- ---------------------------------------------------------------------------

create table if not exists public.shag_authentications (
  id text primary key,
  pin_id text not null references public.pins(id) on delete cascade,
  from_user_id text not null references public.profiles(id) on delete cascade,
  to_user_id text not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  timestamp bigint not null
);
alter table public.shag_authentications enable row level security;

-- Only one pending tag per pin at a time - the owner can retry with a
-- different person (or the same one) after a rejection, but can't spam
-- multiple simultaneous requests on one pin.
create unique index if not exists shag_auth_pin_pending_uidx
  on public.shag_authentications (pin_id)
  where status = 'pending';

drop policy if exists "shag_auth_select_involved" on public.shag_authentications;
create policy "shag_auth_select_involved" on public.shag_authentications
  for select to authenticated
  using (from_user_id = auth.uid()::text or to_user_id = auth.uid()::text);

-- Insert: only the pin's real owner can tag someone on it, never yourself,
-- never on an already-authenticated pin, and never across a block in
-- either direction. (No check for "already pending" here - the unique
-- index above is the actual guard; let a duplicate insert fail loudly.)
drop policy if exists "shag_auth_insert_own" on public.shag_authentications;
create policy "shag_auth_insert_own" on public.shag_authentications
  for insert to authenticated
  with check (
    from_user_id = auth.uid()::text
    and to_user_id <> auth.uid()::text
    and exists (select 1 from public.pins p where p.id = pin_id and p.user_id = auth.uid()::text and p.is_authenticated = false)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = to_user_id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = to_user_id)
    )
  );

-- Update: the tagged recipient may only ever flip status to 'rejected'
-- directly. Accepting goes through accept_shag_authentication() below,
-- since it has to also write pins + profiles rows the recipient doesn't
-- own - a plain UPDATE policy can't do that atomically or safely.
drop policy if exists "shag_auth_update_recipient" on public.shag_authentications;
create policy "shag_auth_update_recipient" on public.shag_authentications
  for update to authenticated
  using (to_user_id = auth.uid()::text and status = 'pending')
  with check (to_user_id = auth.uid()::text and status = 'rejected');

-- ---------------------------------------------------------------------------
-- 3. accept_shag_authentication() (SECURITY DEFINER)
-- ---------------------------------------------------------------------------

create or replace function public.accept_shag_authentication(p_request_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req record;
  uid text := auth.uid()::text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into req from shag_authentications where id = p_request_id;
  if not found then
    raise exception 'shag authentication request not found';
  end if;
  if req.to_user_id <> uid then
    raise exception 'not authorized to accept this request';
  end if;
  if req.status <> 'pending' then
    raise exception 'request is no longer pending';
  end if;

  update shag_authentications set status = 'accepted' where id = p_request_id;

  update pins
    set is_authenticated = true, authenticated_by = uid, authenticated_at = now()
    where id = req.pin_id;

  update profiles
    set authenticated_shags_count = authenticated_shags_count + 1
    where id = req.from_user_id;
end;
$$;
grant execute on function public.accept_shag_authentication(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. get_global_rankings(): authenticated-only for Standard mode
-- ---------------------------------------------------------------------------

create or replace function public.get_global_rankings(p_single_player boolean default false, p_limit int default 50)
returns table (id text, username text, profile_image text, count int)
language sql
stable
as $$
  select p.id, p.username, p.profile_image,
    (case when p_single_player then p.single_player_count else p.authenticated_shags_count end)::int as count
  from public.profiles p
  where p.privacy_mode = 'public'
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p.id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = p.id)
    )
  order by count desc
  limit p_limit;
$$;
grant execute on function public.get_global_rankings(boolean, int) to authenticated;

-- get_friends_rankings() is intentionally left as-is (still shags_count) -
-- see the file header above.

-- ---------------------------------------------------------------------------
-- 5. block_user(): also cancel pending shag_authentications
-- ---------------------------------------------------------------------------

create or replace function public.block_user(p_user_id text)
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
  if uid = p_user_id then
    raise exception 'cannot block yourself';
  end if;

  insert into blocks (id, blocker_id, blocked_id)
    values ('block-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8), uid, p_user_id)
    on conflict (blocker_id, blocked_id) do nothing;

  delete from friendships
    where (user_id = uid and friend_id = p_user_id) or (user_id = p_user_id and friend_id = uid);

  update friend_requests set status = 'rejected'
    where status = 'pending'
      and ((from_user_id = uid and to_user_id = p_user_id) or (from_user_id = p_user_id and to_user_id = uid));

  update shag_authentications set status = 'rejected'
    where status = 'pending'
      and ((from_user_id = uid and to_user_id = p_user_id) or (from_user_id = p_user_id and to_user_id = uid));
end;
$$;
grant execute on function public.block_user(text) to authenticated;

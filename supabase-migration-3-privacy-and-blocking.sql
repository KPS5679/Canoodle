-- ============================================================================
-- Shagg — three-tier privacy (Public / Friends / Secret Diary) + block/report
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- What this does:
--   1. Replaces the boolean `is_private` with a three-way `privacy_mode`
--      ('public' | 'friends' | 'secret'), backfilled from the old flag.
--      - public:  today's behaviour - pins and profile stats visible to
--                 anyone signed in, and included in the global rankings.
--      - friends: pins and profile stats (shags_count, single_player_count,
--                 star_ratings) visible only to accepted friends. Included
--                 in the *friends* ranking for people who are your friends,
--                 never in the *global* ranking, regardless of who's asking.
--      - secret:  pins and profile stats visible to nobody but you - not
--                 even friends. Never appears in either ranking. Basic
--                 identity (username/avatar/bio) still shows up in search
--                 and to friends, so you can still be found and messaged;
--                 only the pin/stats content is locked.
--      `is_private` itself is left in place (unused going forward) rather
--      than dropped, in case anything not covered by this pass still reads
--      it - harmless dead column either way.
--   2. Adds `blocks` and `reports` tables with RLS, plus block_user /
--      unblock_user / report_user functions. Blocking removes any existing
--      friendship and pending requests between the two people, and blocks
--      each other from sending new friend requests or messages; blocked
--      pairs are also excluded from pins, profiles, posts and rankings in
--      both directions.
--      NOTE: reports are only ever readable by the person who filed them —
--      there's no admin role/dashboard in this schema, so reviewing reports
--      today means querying the `reports` table directly in the Supabase
--      dashboard. Worth building a real admin view if reports need to be
--      acted on regularly.
--   3. Because RLS is row-level (not column-level), "identity visible to
--      everyone, stats visible only per privacy_mode" needs two paths into
--      `profiles`: the base table (full row, scoped by privacy_mode +
--      friendship + block) and a `profiles_public` view (id/username/
--      profile_image/bio only, visible to everyone except blocked pairs -
--      this is what search, friends-list and friend-request flows use, and
--      what the app falls back to for a locked profile's shell). The view
--      is intentionally NOT security_invoker: it needs to read past the
--      base table's own RLS to expose identity fields regardless of
--      privacy_mode, the same way a "public profile card" would on any
--      social app.
--   4. Adds get_global_rankings / get_friends_rankings functions that do
--      the privacy_mode + block filtering server-side (friends rankings are
--      now derived from the friendships table directly, not a client-
--      supplied id list).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. privacy_mode
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists privacy_mode text not null default 'public'
  check (privacy_mode in ('public', 'friends', 'secret'));

update public.profiles
  set privacy_mode = case when is_private then 'friends' else 'public' end
  where privacy_mode = 'public'; -- only touches rows still at the default, safe to re-run

-- ---------------------------------------------------------------------------
-- 2. blocks + reports
-- ---------------------------------------------------------------------------

create table if not exists public.blocks (
  id text primary key,
  blocker_id text not null references public.profiles(id) on delete cascade,
  blocked_id text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);
alter table public.blocks enable row level security;

drop policy if exists "blocks_select_involved" on public.blocks;
create policy "blocks_select_involved" on public.blocks
  for select to authenticated
  using (blocker_id = auth.uid()::text or blocked_id = auth.uid()::text);

drop policy if exists "blocks_insert_own" on public.blocks;
create policy "blocks_insert_own" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid()::text);

drop policy if exists "blocks_delete_own" on public.blocks;
create policy "blocks_delete_own" on public.blocks
  for delete to authenticated using (blocker_id = auth.uid()::text);

create table if not exists public.reports (
  id text primary key,
  reporter_id text not null references public.profiles(id) on delete cascade,
  reported_id text not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;

drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated using (reporter_id = auth.uid()::text);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- 3. profiles: split into full-row (scoped) + public identity view
-- ---------------------------------------------------------------------------

drop policy if exists "profiles_select_authenticated" on public.profiles;
drop policy if exists "profiles_select_scoped" on public.profiles;
create policy "profiles_select_scoped" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()::text
    or (
      not exists (
        select 1 from public.blocks b
        where (b.blocker_id = profiles.id and b.blocked_id = auth.uid()::text)
           or (b.blocker_id = auth.uid()::text and b.blocked_id = profiles.id)
      )
      and (
        privacy_mode = 'public'
        or (
          privacy_mode = 'friends'
          and exists (
            select 1 from public.friendships f
            where f.user_id = profiles.id and f.friend_id = auth.uid()::text
          )
        )
      )
    )
  );

-- Identity-only view: always readable (search, friend requests, messaging,
-- and the locked-profile shell all need this regardless of privacy_mode),
-- except for a pair who've blocked each other. Deliberately not
-- security_invoker, so it reads past the restrictive policy above.
drop view if exists public.profiles_public;
create view public.profiles_public as
select p.id, p.username, p.profile_image, p.bio, p.privacy_mode
from public.profiles p
where not exists (
  select 1 from public.blocks b
  where (b.blocker_id = p.id and b.blocked_id = auth.uid()::text)
     or (b.blocker_id = auth.uid()::text and b.blocked_id = p.id)
);
grant select on public.profiles_public to authenticated;

-- ---------------------------------------------------------------------------
-- 4. pins: three-tier privacy + block exclusion
-- ---------------------------------------------------------------------------

drop policy if exists "pins_select_authenticated" on public.pins;
drop policy if exists "pins_select_scoped" on public.pins;
create policy "pins_select_scoped" on public.pins
  for select to authenticated
  using (
    user_id = auth.uid()::text
    or (
      not exists (
        select 1 from public.blocks b
        where (b.blocker_id = pins.user_id and b.blocked_id = auth.uid()::text)
           or (b.blocker_id = auth.uid()::text and b.blocked_id = pins.user_id)
      )
      and (
        exists (select 1 from public.profiles p where p.id = pins.user_id and p.privacy_mode = 'public')
        or (
          exists (select 1 from public.profiles p where p.id = pins.user_id and p.privacy_mode = 'friends')
          and exists (select 1 from public.friendships f where f.user_id = pins.user_id and f.friend_id = auth.uid()::text)
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 5. posts + messages + friend_requests: exclude blocked pairs
-- ---------------------------------------------------------------------------

drop policy if exists "posts_select_authenticated" on public.posts;
drop policy if exists "posts_select_scoped" on public.posts;
create policy "posts_select_scoped" on public.posts
  for select to authenticated
  using (
    user_id = auth.uid()::text
    or not exists (
      select 1 from public.blocks b
      where (b.blocker_id = posts.user_id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = posts.user_id)
    )
  );

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages
  for insert to authenticated
  with check (
    from_user_id = auth.uid()::text
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = to_user_id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = to_user_id)
    )
  );

drop policy if exists "friend_requests_insert_own" on public.friend_requests;
create policy "friend_requests_insert_own" on public.friend_requests
  for insert to authenticated
  with check (
    from_user_id = auth.uid()::text
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = to_user_id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = to_user_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 6. functions: block_user / unblock_user / report_user / get_blocked_users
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
end;
$$;
grant execute on function public.block_user(text) to authenticated;

create or replace function public.unblock_user(p_user_id text)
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
  delete from blocks where blocker_id = uid and blocked_id = p_user_id;
end;
$$;
grant execute on function public.unblock_user(text) to authenticated;

create or replace function public.report_user(p_user_id text, p_reason text, p_details text default '')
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
    raise exception 'cannot report yourself';
  end if;

  insert into reports (id, reporter_id, reported_id, reason, details)
    values ('report-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8), uid, p_user_id, p_reason, coalesce(p_details, ''));
end;
$$;
grant execute on function public.report_user(text, text, text) to authenticated;

-- Bypasses the profiles_select_scoped restriction on purpose: you're only
-- ever shown people YOU blocked (the where clause is the security boundary,
-- not RLS), which is otherwise unreachable since blocking hides them from
-- you everywhere else.
create or replace function public.get_blocked_users()
returns table (id text, username text, profile_image text)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.username, p.profile_image
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()::text;
$$;
grant execute on function public.get_blocked_users() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. rankings: server-side privacy_mode + block filtering
-- ---------------------------------------------------------------------------

create or replace function public.get_global_rankings(p_single_player boolean default false, p_limit int default 50)
returns table (id text, username text, profile_image text, count int)
language sql
stable
as $$
  select p.id, p.username, p.profile_image,
    (case when p_single_player then p.single_player_count else p.shags_count end)::int as count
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

create or replace function public.get_friends_rankings(p_single_player boolean default false)
returns table (id text, username text, profile_image text, count int)
language sql
stable
as $$
  select p.id, p.username, p.profile_image,
    (case when p_single_player then p.single_player_count else p.shags_count end)::int as count
  from public.profiles p
  where p.privacy_mode in ('public', 'friends')
    and (
      p.id = auth.uid()::text
      or exists (select 1 from public.friendships f where f.user_id = p.id and f.friend_id = auth.uid()::text)
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p.id and b.blocked_id = auth.uid()::text)
         or (b.blocker_id = auth.uid()::text and b.blocked_id = p.id)
    )
  order by count desc;
$$;
grant execute on function public.get_friends_rankings(boolean) to authenticated;

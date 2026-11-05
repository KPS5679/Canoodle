-- ============================================================================
-- Canoodle — leaderboards, milestone posts and reactions
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Run it BEFORE installing the app build with the new Rankings and feed.
--
-- What this adds:
--   1. get_leaderboard(board, period, scope): several boards (verified,
--      cities, streak, rating, solo), this week or all time, global or
--      friends. Only people above zero are listed, plus the caller's own
--      row, with each person's rank a day/week ago so the app can show
--      movement. Same privacy rules as the old rankings: global lists only
--      Public profiles; friends lists you and friends who aren't in Secret
--      Diary; blocks hide people both ways.
--   2. Milestone posts: when a pin takes someone to their 3rd/5th/10th/...
--      city, or a 4/8/12/26/52-week streak, a celebration post goes on the
--      feed (not for Secret Diary users or Single Player pins).
--   3. post_reactions: one emoji reaction per person per post.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- The city in a pin's location name, matching lib/share-stats.ts cityOf():
-- "place, city, region" -> city; "area, city" -> city ("Durham, NH" -> Durham).
create or replace function public.city_of(p_name text)
returns text
language plpgsql
immutable
as $$
declare
  parts text[];
  n int;
begin
  select array_agg(trim(x)) into parts
    from unnest(string_to_array(coalesce(p_name, ''), ',')) as x
    where trim(x) <> '';
  n := coalesce(array_length(parts, 1), 0);
  if n = 0 or p_name = 'Current Location' then
    return null;
  elsif n >= 3 then
    return lower(parts[n - 1]);
  elsif n = 2 then
    return lower(case when parts[2] ~ '^[A-Z]{2,3}$' then parts[1] else parts[2] end);
  end if;
  return lower(parts[1]);
end;
$$;

-- Consecutive weeks (Mon-Sun, UTC) with at least one pin, counting back from
-- the week containing p_at. A streak is still alive if this week is empty
-- but last week wasn't.
create or replace function public.weekly_streak(p_user text, p_at timestamptz)
returns int
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  wk timestamptz := date_trunc('week', p_at);
  streak int := 0;
begin
  if not exists (
    select 1 from pins where user_id = p_user
      and timestamp >= (extract(epoch from wk) * 1000)::bigint
      and timestamp <= (extract(epoch from p_at) * 1000)::bigint
  ) then
    wk := wk - interval '1 week';
  end if;
  loop
    exit when not exists (
      select 1 from pins where user_id = p_user
        and timestamp >= (extract(epoch from wk) * 1000)::bigint
        and timestamp < (extract(epoch from wk + interval '1 week') * 1000)::bigint
    );
    streak := streak + 1;
    wk := wk - interval '1 week';
  end loop;
  return streak;
end;
$$;
revoke all on function public.weekly_streak(text, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. get_leaderboard
-- ---------------------------------------------------------------------------
create or replace function public.leaderboard_value(p_user text, p_board text, p_from timestamptz, p_to timestamptz)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  with window_pins as (
    select * from pins
    where user_id = p_user
      and timestamp >= (extract(epoch from p_from) * 1000)::bigint
      and timestamp <= (extract(epoch from p_to) * 1000)::bigint
  )
  select case p_board
    when 'verified' then (select count(*) from window_pins where is_authenticated and not is_single_player)::numeric
    when 'cities' then (select count(distinct city_of(location_name)) from window_pins where not is_single_player)::numeric
    when 'solo' then (select count(*) from window_pins where is_single_player)::numeric
    when 'rating' then (
      select case when count(*) >= 3 then round(avg(rating)::numeric, 1) else 0 end
      from window_pins where not is_single_player
    )
    when 'streak' then weekly_streak(p_user, p_to)::numeric
    else 0
  end;
$$;
revoke all on function public.leaderboard_value(text, text, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.get_leaderboard(p_board text, p_period text, p_scope text)
returns table (id text, username text, profile_image text, value numeric, rank int, previous_rank int, is_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  now_ts timestamptz := now();
  -- Movement: a weekly board compares with yesterday, all-time with last week.
  prev_ts timestamptz := now() - case when p_period = 'week' then interval '1 day' else interval '7 days' end;
  from_ts timestamptz := case when p_period = 'week' then date_trunc('week', now()) else 'epoch'::timestamptz end;
  prev_from timestamptz := case when p_period = 'week' then date_trunc('week', now() - interval '1 day') else 'epoch'::timestamptz end;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if p_board not in ('verified', 'cities', 'streak', 'rating', 'solo') then
    raise exception 'unknown board';
  end if;

  return query
  with eligible as (
    select p.id, p.username, p.profile_image
    from profiles p
    where (
      (p_scope = 'global' and p.privacy_mode = 'public')
      or (p_scope = 'friends' and p.privacy_mode in ('public', 'friends') and (
        p.id = uid
        or exists (select 1 from friendships f where f.user_id = p.id and f.friend_id = uid)
      ))
    )
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = p.id and b.blocked_id = uid)
         or (b.blocker_id = uid and b.blocked_id = p.id)
    )
  ),
  scored as (
    select e.id, e.username, e.profile_image,
      leaderboard_value(e.id, p_board, from_ts, now_ts) as v,
      leaderboard_value(e.id, p_board, prev_from, prev_ts) as pv
    from eligible e
  ),
  ranked as (
    select s.*,
      case when s.v > 0 then rank() over (order by s.v desc)::int end as r
    from scored s
  )
  select r.id, r.username, r.profile_image, r.v, r.r,
    -- Only meaningful when they were on the board before.
    case when r.pv > 0 then (select count(*)::int + 1 from ranked x where x.pv > r.pv) end,
    r.id = uid
  from ranked r
  where r.v > 0 or r.id = uid
  order by r.v desc, r.username
  limit 101;
end;
$$;
revoke all on function public.get_leaderboard(text, text, text) from public, anon;
grant execute on function public.get_leaderboard(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Milestone posts
-- ---------------------------------------------------------------------------
alter table public.posts add column if not exists kind text not null default 'post';
alter table public.posts add column if not exists meta jsonb;

create or replace function public.post_pin_milestones()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner profiles%rowtype;
  new_city text := city_of(new.location_name);
  cities int;
  streak int;
  ts bigint := (extract(epoch from now()) * 1000)::bigint + 1;
begin
  if new.is_single_player then
    return null;
  end if;
  select * into owner from profiles where id = new.user_id;
  if not found or owner.privacy_mode = 'secret' then
    return null;
  end if;

  -- A new city?
  if new_city is not null and not exists (
    select 1 from pins
    where user_id = new.user_id and id <> new.id and not is_single_player
      and city_of(location_name) = new_city
  ) then
    select count(distinct city_of(location_name)) into cities
      from pins where user_id = new.user_id and not is_single_player;
    if cities in (3, 5, 10, 15, 25, 50, 100) then
      insert into posts (id, user_id, username, profile_image, content, image, timestamp, likes, liked_by, comments, kind, meta)
        values (
          'post-milestone-' || new.id || '-cities', new.user_id, owner.username, owner.profile_image,
          'Explored their ' || cities || case when cities = 3 then 'rd' else 'th' end || ' city: ' || initcap(new_city),
          null, ts, 0, '{}', '[]'::jsonb, 'milestone',
          jsonb_build_object('type', 'cities', 'count', cities, 'city', initcap(new_city))
        )
        on conflict (id) do nothing;
    end if;
  end if;

  -- A streak milestone, the first time this week's pin reaches it.
  streak := weekly_streak(new.user_id, now());
  if streak in (4, 8, 12, 26, 52) and not exists (
    select 1 from posts
    where user_id = new.user_id and kind = 'milestone'
      and meta->>'type' = 'streak' and (meta->>'count')::int = streak
      and timestamp > (extract(epoch from now() - interval '6 days') * 1000)::bigint
  ) then
    insert into posts (id, user_id, username, profile_image, content, image, timestamp, likes, liked_by, comments, kind, meta)
      values (
        'post-milestone-' || new.id || '-streak', new.user_id, owner.username, owner.profile_image,
        'Hit a ' || streak || '-week streak',
        null, ts, 0, '{}', '[]'::jsonb, 'milestone',
        jsonb_build_object('type', 'streak', 'count', streak)
      )
      on conflict (id) do nothing;
  end if;

  return null;
end;
$$;

drop trigger if exists post_pin_milestones on public.pins;
create trigger post_pin_milestones
  after insert on public.pins
  for each row execute function public.post_pin_milestones();

-- ---------------------------------------------------------------------------
-- 3. Reactions
-- ---------------------------------------------------------------------------
create table if not exists public.post_reactions (
  post_id text not null references public.posts(id) on delete cascade,
  user_id text not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '😍', '😂', '👏', '🥵')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_reactions_post_idx on public.post_reactions (post_id);
alter table public.post_reactions enable row level security;

-- Visible to anyone who can see the post (the posts policy applies inside).
drop policy if exists "post_reactions_select_visible" on public.post_reactions;
create policy "post_reactions_select_visible" on public.post_reactions
  for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "post_reactions_insert_own" on public.post_reactions;
create policy "post_reactions_insert_own" on public.post_reactions
  for insert to authenticated
  with check (user_id = auth.uid()::text and exists (select 1 from public.posts p where p.id = post_id));

drop policy if exists "post_reactions_update_own" on public.post_reactions;
create policy "post_reactions_update_own" on public.post_reactions
  for update to authenticated
  using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

drop policy if exists "post_reactions_delete_own" on public.post_reactions;
create policy "post_reactions_delete_own" on public.post_reactions
  for delete to authenticated using (user_id = auth.uid()::text);

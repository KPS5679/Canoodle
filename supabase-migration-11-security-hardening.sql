-- ============================================================================
-- Shagg — security hardening
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- The app can't be trusted to send honest values - anyone can call the API
-- directly with their own session. The existing RLS policies check WHICH
-- rows a user may write, but not WHICH COLUMNS, so a modified client could:
--   1. mark its own pin "Authenticated" by anyone, or un-hide a reported pin;
--   2. set its own profile counters (authenticated_shags_count drives the
--      global ranking) to any number;
--   3. read the email address of every Public-mode user;
--   4. list every file in the public `media` bucket, including photos on
--      Secret Diary pins (even without signing in);
--   5. post or send friend requests under someone else's username/photo,
--      inflate its own likes, and comment as anyone - including on posts by
--      people who have blocked it.
--
-- How it's fixed: BEFORE triggers that, for requests made directly by the
-- app (current_user 'authenticated'/'anon'), force the protected columns
-- back to safe values. SECURITY DEFINER functions run as the table owner,
-- so they can still change those columns - that's how verification,
-- reporting and counting keep working.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helper: is this statement coming straight from the app?
-- ---------------------------------------------------------------------------
create or replace function public.is_client_request()
returns boolean
language sql
stable
as $$ select current_user in ('authenticated', 'anon') $$;

-- ---------------------------------------------------------------------------
-- 1. pins: verification and moderation columns are server-only
-- ---------------------------------------------------------------------------
create or replace function public.protect_pin_columns()
returns trigger
language plpgsql
as $$
begin
  if public.is_client_request() then
    if tg_op = 'INSERT' then
      new.is_authenticated := false;
      new.authenticated_by := null;
      new.authenticated_at := null;
      new.is_hidden := false;
    else
      new.is_authenticated := old.is_authenticated;
      new.authenticated_by := old.authenticated_by;
      new.authenticated_at := old.authenticated_at;
      new.is_hidden := old.is_hidden;
      new.user_id := old.user_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_pin_columns on public.pins;
create trigger protect_pin_columns
  before insert or update on public.pins
  for each row execute function public.protect_pin_columns();

-- ---------------------------------------------------------------------------
-- 2. profiles: counters are maintained by the database, not the app
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_counters()
returns trigger
language plpgsql
as $$
begin
  if public.is_client_request() then
    if tg_op = 'INSERT' then
      new.shags_count := 0;
      new.single_player_count := 0;
      new.authenticated_shags_count := 0;
      new.star_ratings := '{"one":0,"two":0,"three":0,"four":0,"five":0}'::jsonb;
    else
      new.shags_count := old.shags_count;
      new.single_player_count := old.single_player_count;
      new.authenticated_shags_count := old.authenticated_shags_count;
      new.star_ratings := old.star_ratings;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_counters on public.profiles;
create trigger protect_profile_counters
  before insert or update on public.profiles
  for each row execute function public.protect_profile_counters();

-- Keep the counters in step with the pins table itself.
create or replace function public.sync_profile_counters()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pn pins;
  delta int;
  rating_key text;
begin
  if tg_op = 'INSERT' then
    pn := new;
    delta := 1;
  else
    pn := old;
    delta := -1;
  end if;
  rating_key := (array['one', 'two', 'three', 'four', 'five'])[pn.rating];

  update profiles
    set shags_count = case when pn.is_single_player then shags_count else greatest(0, shags_count + delta) end,
        single_player_count = case when pn.is_single_player then greatest(0, single_player_count + delta) else single_player_count end,
        authenticated_shags_count = case
          when tg_op = 'DELETE' and pn.is_authenticated then greatest(0, authenticated_shags_count - 1)
          else authenticated_shags_count
        end,
        star_ratings = case
          when rating_key is null then star_ratings
          else jsonb_set(
            coalesce(star_ratings, '{}'::jsonb),
            array[rating_key],
            to_jsonb(greatest(0, coalesce((star_ratings->>rating_key)::int, 0) + delta))
          )
        end
    where id = pn.user_id;
  return null;
end;
$$;

drop trigger if exists sync_profile_counters on public.pins;
create trigger sync_profile_counters
  after insert or delete on public.pins
  for each row execute function public.sync_profile_counters();

-- delete_own_pin() no longer adjusts counters itself - the trigger above
-- does, and doing both would count the deletion twice.
create or replace function public.delete_own_pin(p_pin_id text)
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
  delete from pins where id = p_pin_id and user_id = uid;
  if not found then
    raise exception 'pin not found';
  end if;
end;
$$;
grant execute on function public.delete_own_pin(text) to authenticated;

-- One-time: recompute everyone's counters from their actual pins, so any
-- values written by the app before this migration are corrected.
update profiles p set
  shags_count = coalesce(c.standard, 0),
  single_player_count = coalesce(c.single, 0),
  authenticated_shags_count = coalesce(c.authenticated, 0),
  star_ratings = jsonb_build_object(
    'one', coalesce(c.r1, 0), 'two', coalesce(c.r2, 0), 'three', coalesce(c.r3, 0),
    'four', coalesce(c.r4, 0), 'five', coalesce(c.r5, 0))
from profiles p2
left join (
  select user_id,
    count(*) filter (where not is_single_player) as standard,
    count(*) filter (where is_single_player) as single,
    count(*) filter (where is_authenticated) as authenticated,
    count(*) filter (where rating = 1) as r1, count(*) filter (where rating = 2) as r2,
    count(*) filter (where rating = 3) as r3, count(*) filter (where rating = 4) as r4,
    count(*) filter (where rating = 5) as r5
  from pins group by user_id
) c on c.user_id = p2.id
where p.id = p2.id;

-- ---------------------------------------------------------------------------
-- 3. profiles.email: nobody reads it through the API
-- ---------------------------------------------------------------------------
-- The sign-in email already lives in auth.users; this copy was readable by
-- anyone who could see a Public profile. Clear it, stop it being selected,
-- and leave the column only so older app versions' writes don't fail.
update profiles set email = '' where email is distinct from '';
revoke select on public.profiles from anon, authenticated;
grant select (
  id, username, bio, profile_image, privacy_mode, is_private,
  shags_count, single_player_count, authenticated_shags_count, star_ratings,
  created_at, updated_at
) on public.profiles to authenticated;

create or replace function public.blank_profile_email()
returns trigger
language plpgsql
as $$
begin
  new.email := '';
  return new;
end;
$$;

drop trigger if exists blank_profile_email on public.profiles;
create trigger blank_profile_email
  before insert or update on public.profiles
  for each row execute function public.blank_profile_email();

-- ---------------------------------------------------------------------------
-- 4. storage: files open by link, but the bucket can't be listed
-- ---------------------------------------------------------------------------
-- A public bucket serves files by URL without any policy; the old SELECT
-- policy only added the ability to LIST everything. Owners can still list
-- their own folder (account deletion uses that to remove their photos).
drop policy if exists "media_public_read" on storage.objects;
drop policy if exists "media_owner_list" on storage.objects;
create policy "media_owner_list" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- 5. posts and friend requests: identity comes from the profile
-- ---------------------------------------------------------------------------
create or replace function public.protect_post_columns()
returns trigger
language plpgsql
as $$
declare
  author_name text;
  author_image text;
begin
  if public.is_client_request() then
    -- Explicit columns: this runs as the app's role, which can't read email.
    select username, profile_image into author_name, author_image from profiles where id = new.user_id;
    new.username := coalesce(author_name, new.username);
    new.profile_image := author_image;
    if tg_op = 'INSERT' then
      new.likes := 0;
      new.liked_by := '{}';
      new.comments := '[]'::jsonb;
      new.is_hidden := false;
    else
      new.user_id := old.user_id;
      new.likes := old.likes;
      new.liked_by := old.liked_by;
      new.comments := old.comments;
      new.is_hidden := old.is_hidden;
      new.timestamp := old.timestamp;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_post_columns on public.posts;
create trigger protect_post_columns
  before insert or update on public.posts
  for each row execute function public.protect_post_columns();

create or replace function public.protect_friend_request_identity()
returns trigger
language plpgsql
as $$
declare
  sender_name text;
  sender_image text;
begin
  if public.is_client_request() and tg_op = 'INSERT' then
    select username, profile_image into sender_name, sender_image from profiles where id = new.from_user_id;
    new.from_username := coalesce(sender_name, new.from_username);
    new.from_profile_image := sender_image;
    new.status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_friend_request_identity on public.friend_requests;
create trigger protect_friend_request_identity
  before insert on public.friend_requests
  for each row execute function public.protect_friend_request_identity();

-- Comments: built server-side from the commenter's real profile; only the
-- text comes from the app. Rejected on posts the commenter can't see
-- (hidden, or a block in either direction), and capped at 1000 characters.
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

-- Likes: same visibility rule as comments.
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

notify pgrst, 'reload schema';

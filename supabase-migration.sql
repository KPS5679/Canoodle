-- ============================================================================
-- Shagg — Supabase security migration
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run (uses IF NOT EXISTS
-- / OR REPLACE / ON CONFLICT throughout).
--
-- What this does:
--   1. Enables Row Level Security on every table and adds policies so a
--      signed-in user can only read/write the rows they're supposed to.
--      Today the app calls Supabase with only the public anon key and no
--      user session, so — unless RLS already happens to be configured
--      exactly right — anyone holding that key (it's visible in the app
--      bundle) can read or write every row in every table. This fixes that,
--      but only once the app is signed in through Supabase Auth (see the
--      "auth migration" notes shared alongside this file) so a real
--      auth.uid() exists on each request.
--   2. Adds three Postgres functions (SECURITY DEFINER) for the handful of
--      actions where a user legitimately needs to write to a row owned by
--      someone else — liking a post, commenting on a post, and accepting a
--      friend request (which creates a friendship row for both people).
--      Each function trusts only auth.uid(), never a client-supplied id.
--   3. Creates a public "media" storage bucket (with owner-scoped upload
--      policies) for pin/post/avatar photos, replacing the current setup
--      where photos are only ever a local file:// URI that other users and
--      devices can't load.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.pins            enable row level security;
alter table public.posts           enable row level security;
alter table public.friendships     enable row level security;
alter table public.friend_requests enable row level security;
alter table public.messages        enable row level security;

-- profiles: readable by any signed-in user (needed for search, rankings,
-- friends, and viewing other users' profiles); writable only by the owner.
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid()::text);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()::text) with check (id = auth.uid()::text);

-- pins: readable by any signed-in user (needed to view a friend's map);
-- writable only by the owner.
drop policy if exists "pins_select_authenticated" on public.pins;
create policy "pins_select_authenticated" on public.pins
  for select to authenticated using (true);

drop policy if exists "pins_insert_own" on public.pins;
create policy "pins_insert_own" on public.pins
  for insert to authenticated with check (user_id = auth.uid()::text);

drop policy if exists "pins_update_own" on public.pins;
create policy "pins_update_own" on public.pins
  for update to authenticated using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

drop policy if exists "pins_delete_own" on public.pins;
create policy "pins_delete_own" on public.pins
  for delete to authenticated using (user_id = auth.uid()::text);

-- posts: readable by any signed-in user (the social feed); content is
-- writable only by the owner. Likes/comments do NOT go through a direct
-- update policy — see the toggle_post_like / add_post_comment functions
-- below, since those need to write to posts owned by someone else.
drop policy if exists "posts_select_authenticated" on public.posts;
create policy "posts_select_authenticated" on public.posts
  for select to authenticated using (true);

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own" on public.posts
  for insert to authenticated with check (user_id = auth.uid()::text);

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own" on public.posts
  for update to authenticated using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

drop policy if exists "posts_delete_own" on public.posts;
create policy "posts_delete_own" on public.posts
  for delete to authenticated using (user_id = auth.uid()::text);

-- friendships: each row is only ever read by the two people in it. All
-- writes happen through the accept_friend_request / remove_friendship
-- functions below (every friendship touches a row "owned" by the other
-- person), so there are intentionally no direct insert/update/delete
-- policies here.
drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own" on public.friendships
  for select to authenticated
  using (user_id = auth.uid()::text or friend_id = auth.uid()::text);

-- Keep friendships unique per pair so the functions below can upsert safely.
create unique index if not exists friendships_user_friend_uidx
  on public.friendships (user_id, friend_id);

-- friend_requests: visible to sender and recipient. Sending is done as
-- yourself; rejecting is a status update on a request addressed to you.
-- Accepting goes through accept_friend_request (it also has to create the
-- friendship rows), not a direct update.
drop policy if exists "friend_requests_select_involved" on public.friend_requests;
create policy "friend_requests_select_involved" on public.friend_requests
  for select to authenticated
  using (from_user_id = auth.uid()::text or to_user_id = auth.uid()::text);

drop policy if exists "friend_requests_insert_own" on public.friend_requests;
create policy "friend_requests_insert_own" on public.friend_requests
  for insert to authenticated with check (from_user_id = auth.uid()::text);

drop policy if exists "friend_requests_update_recipient" on public.friend_requests;
create policy "friend_requests_update_recipient" on public.friend_requests
  for update to authenticated
  using (to_user_id = auth.uid()::text) with check (to_user_id = auth.uid()::text);

-- messages: visible to sender and recipient. Sending is done as yourself;
-- marking-as-read is a status update on messages addressed to you.
drop policy if exists "messages_select_involved" on public.messages;
create policy "messages_select_involved" on public.messages
  for select to authenticated
  using (from_user_id = auth.uid()::text or to_user_id = auth.uid()::text);

drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages
  for insert to authenticated with check (from_user_id = auth.uid()::text);

drop policy if exists "messages_update_recipient" on public.messages;
create policy "messages_update_recipient" on public.messages
  for update to authenticated
  using (to_user_id = auth.uid()::text) with check (to_user_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- 2. SHARED-WRITE FUNCTIONS (SECURITY DEFINER)
-- ---------------------------------------------------------------------------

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

create or replace function public.add_post_comment(p_post_id text, p_comment jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if (p_comment->>'userId') is distinct from auth.uid()::text then
    raise exception 'comment userId must match the authenticated user';
  end if;

  update posts
    set comments = coalesce(comments, '[]'::jsonb) || jsonb_build_array(p_comment)
    where id = p_post_id;
end;
$$;
grant execute on function public.add_post_comment(text, jsonb) to authenticated;

create or replace function public.accept_friend_request(p_request_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req record;
  me_username text;
  me_profile_image text;
  uid text := auth.uid()::text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into req from friend_requests where id = p_request_id;
  if not found then
    raise exception 'friend request not found';
  end if;
  if req.to_user_id <> uid then
    raise exception 'not authorized to accept this request';
  end if;

  update friend_requests set status = 'accepted' where id = p_request_id;

  select username, profile_image into me_username, me_profile_image
    from profiles where id = uid;

  insert into friendships (id, user_id, friend_id, friend_username, friend_profile_image)
    values (
      'friend-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8),
      uid, req.from_user_id, req.from_username, req.from_profile_image
    )
    on conflict (user_id, friend_id) do nothing;

  insert into friendships (id, user_id, friend_id, friend_username, friend_profile_image)
    values (
      'friend-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8),
      req.from_user_id, uid, coalesce(me_username, ''), me_profile_image
    )
    on conflict (user_id, friend_id) do nothing;
end;
$$;
grant execute on function public.accept_friend_request(text) to authenticated;

create or replace function public.remove_friendship(p_other_user_id text)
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

  delete from friendships where user_id = uid and friend_id = p_other_user_id;
  delete from friendships where user_id = p_other_user_id and friend_id = uid;
end;
$$;
grant execute on function public.remove_friendship(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. STORAGE (pin / post / avatar photos)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "media_owner_insert" on storage.objects;
create policy "media_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media_owner_update" on storage.objects;
create policy "media_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media_owner_delete" on storage.objects;
create policy "media_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

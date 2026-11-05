-- ============================================================================
-- Canoodle — keep usernames and profile photos in step everywhere
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Posts, comments, friend lists, friend requests and group chats store a
-- copy of the author's username and photo, so renaming yourself or
-- changing your photo left the old ones showing on everything you'd
-- already posted. Now a change to profiles.username / profile_image is
-- copied to all of those straight away, and this file also fixes up every
-- copy that's already out of date.
-- ============================================================================

create or replace function public.sync_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.username is not distinct from old.username
     and new.profile_image is not distinct from old.profile_image then
    return null;
  end if;

  update posts
    set username = new.username, profile_image = new.profile_image
    where user_id = new.id;

  update posts
    set comments = (
      select jsonb_agg(
        case when c->>'userId' = new.id
          then c || jsonb_build_object('username', new.username, 'profileImage', new.profile_image)
          else c end
        order by i)
      from jsonb_array_elements(comments) with ordinality as t(c, i)
    )
    where comments @> jsonb_build_array(jsonb_build_object('userId', new.id));

  update friendships
    set friend_username = new.username, friend_profile_image = new.profile_image
    where friend_id = new.id;

  update friend_requests
    set from_username = new.username, from_profile_image = new.profile_image
    where from_user_id = new.id;

  update group_conversation_participants
    set username = new.username, profile_image = new.profile_image
    where user_id = new.id;

  return null;
end;
$$;

drop trigger if exists sync_profile_identity on public.profiles;
create trigger sync_profile_identity
  after update of username, profile_image on public.profiles
  for each row execute function public.sync_profile_identity();

-- ---------------------------------------------------------------------------
-- Fix the copies that are already stale.
-- ---------------------------------------------------------------------------
update public.posts po
  set username = p.username, profile_image = p.profile_image
  from public.profiles p
  where p.id = po.user_id
    and (po.username is distinct from p.username or po.profile_image is distinct from p.profile_image);

update public.posts po
  set comments = (
    select jsonb_agg(
      case when p.id is not null
        then c || jsonb_build_object('username', p.username, 'profileImage', p.profile_image)
        else c end
      order by i)
    from jsonb_array_elements(po.comments) with ordinality as t(c, i)
    left join public.profiles p on p.id = c->>'userId'
  )
  where jsonb_typeof(po.comments) = 'array' and jsonb_array_length(po.comments) > 0;

update public.friendships f
  set friend_username = p.username, friend_profile_image = p.profile_image
  from public.profiles p
  where p.id = f.friend_id
    and (f.friend_username is distinct from p.username or f.friend_profile_image is distinct from p.profile_image);

update public.friend_requests r
  set from_username = p.username, from_profile_image = p.profile_image
  from public.profiles p
  where p.id = r.from_user_id
    and (r.from_username is distinct from p.username or r.from_profile_image is distinct from p.profile_image);

update public.group_conversation_participants g
  set username = p.username, profile_image = p.profile_image
  from public.profiles p
  where p.id = g.user_id
    and (g.username is distinct from p.username or g.profile_image is distinct from p.profile_image);

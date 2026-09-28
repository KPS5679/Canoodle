-- ============================================================================
-- Shagg — account deletion fixes
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Replaces delete_own_account() from migration 5 (which was applied directly
-- in Supabase and never added to the repo - this file is now the complete
-- definition). Same steps as before, plus two the Privacy Policy promises:
--   1. Comments the user left on OTHER people's posts are removed. They live
--      inside posts.comments (jsonb, with username and profile photo), so
--      deleting the user's own posts didn't touch them.
--   2. When a pin the user had confirmed goes back to unconfirmed, the pin
--      owner's authenticated_shags_count is decremented too, so global
--      rankings stop counting it.
--
-- Photos in the `media` storage bucket are deleted by the app before it calls
-- this function (Supabase doesn't allow deleting storage files from SQL) -
-- see deleteOwnMedia() in expo/lib/supabase-storage.ts.
-- ============================================================================

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  uid_uuid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  -- Pins this user confirmed for someone else stay with their owner, just
  -- unconfirmed again - and no longer counted in the owner's rankings.
  update profiles p
    set authenticated_shags_count = greatest(0, p.authenticated_shags_count - confirmed.n)
    from (
      select user_id, count(*)::int as n
      from pins
      where authenticated_by = uid and user_id <> uid and is_authenticated
      group by user_id
    ) confirmed
    where p.id = confirmed.user_id;

  update pins
    set authenticated_by = null, is_authenticated = false, authenticated_at = null
    where authenticated_by = uid and user_id <> uid;

  delete from shag_authentications
    where from_user_id = uid or to_user_id = uid
       or pin_id in (select id from pins where user_id = uid);

  delete from pins where user_id = uid;

  update posts set likes = greatest(0, likes - 1) where uid = any(liked_by);
  update posts set liked_by = array_remove(liked_by, uid) where uid = any(liked_by);

  update posts
    set comments = coalesce(
      (select jsonb_agg(c) from jsonb_array_elements(comments) c where c->>'userId' is distinct from uid),
      '[]'::jsonb
    )
    where user_id <> uid
      and comments @> jsonb_build_array(jsonb_build_object('userId', uid));

  delete from posts where user_id = uid;

  delete from friendships where user_id = uid or friend_id = uid;

  delete from friend_requests where from_user_id = uid or to_user_id = uid;

  delete from messages where from_user_id = uid or to_user_id = uid;

  delete from group_message_reads where user_id = uid;
  delete from group_messages where from_user_id = uid;
  delete from group_conversation_participants where user_id = uid;

  delete from profiles where id = uid;

  delete from auth.users where id = uid_uuid;
end;
$$;

grant execute on function public.delete_own_account() to authenticated;

-- ============================================================================
-- Remove ALL sample accounts and their pins, posts, likes and comments
-- ============================================================================
-- PERMANENT. Removes every profile marked is_sample (from
-- supabase-sample-content.sql) the same way Settings > Delete Account does,
-- including any friendships, messages, likes or comments real users had
-- with them. Real accounts are untouched.
-- ============================================================================

-- What will go:
select username from public.profiles where is_sample order by username;

create or replace function pg_temp.delete_account(uid text)
returns void
language plpgsql
as $$
begin
  update public.profiles p
    set authenticated_shags_count = greatest(0, p.authenticated_shags_count - confirmed.n)
    from (
      select user_id, count(*)::int as n
      from public.pins
      where authenticated_by = uid and user_id <> uid and is_authenticated
      group by user_id
    ) confirmed
    where p.id = confirmed.user_id;

  update public.pins
    set authenticated_by = null, is_authenticated = false, authenticated_at = null
    where authenticated_by = uid and user_id <> uid;

  delete from public.shag_authentications
    where from_user_id = uid or to_user_id = uid
       or pin_id in (select id from public.pins where user_id = uid);

  delete from public.pins where user_id = uid;

  update public.posts set likes = greatest(0, likes - 1) where uid = any(liked_by);
  update public.posts set liked_by = array_remove(liked_by, uid) where uid = any(liked_by);
  update public.posts
    set comments = coalesce(
      (select jsonb_agg(c) from jsonb_array_elements(comments) c where c->>'userId' is distinct from uid),
      '[]'::jsonb
    )
    where user_id <> uid
      and comments @> jsonb_build_array(jsonb_build_object('userId', uid));
  delete from public.posts where user_id = uid;

  delete from public.friendships where user_id = uid or friend_id = uid;
  delete from public.friend_requests where from_user_id = uid or to_user_id = uid;
  delete from public.messages where from_user_id = uid or to_user_id = uid;
  delete from public.group_message_reads where user_id = uid;
  delete from public.group_messages where from_user_id = uid;
  delete from public.group_conversation_participants where user_id = uid;
  delete from public.blocks where blocker_id = uid or blocked_id = uid;

  delete from public.profiles where id = uid;
  delete from auth.users where id::text = uid;
end;
$$;

select p.username, pg_temp.delete_account(p.id) as deleted
from public.profiles p
where p.is_sample;

-- ============================================================================
-- Shagg — only let people report content they can see
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Why: report_content() (migration 6) is security definer, so it bypasses
-- RLS. It only checked that the pin/post existed, which meant any signed-in
-- user who had or guessed an id could hide someone's Secret Diary or
-- Friends-only pin, or content from a person who had blocked them - and the
-- different error messages revealed whether an id existed at all.
--
-- What this changes:
--   report_content() now looks the content up with the same conditions as
--   pins_select_scoped / posts_select_scoped (not hidden, no block in either
--   direction, and for pins the owner's privacy_mode). Anything the caller
--   can't see gets the same 'content not found' error as a missing id.
--   Signature, grant, and behaviour for visible content are unchanged, so
--   the app needs no update.
--
--   Keep these conditions in sync with the two select policies if those
--   ever change.
-- ============================================================================

create or replace function public.report_content(p_content_type text, p_content_id text, p_reason text, p_details text default '')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  owner_id text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if p_content_type not in ('pin', 'post') then
    raise exception 'invalid content type';
  end if;

  if p_content_type = 'pin' then
    if exists (select 1 from pins where id = p_content_id and user_id = uid) then
      raise exception 'cannot report your own content';
    end if;

    select pn.user_id into owner_id
    from pins pn
    where pn.id = p_content_id
      and not pn.is_hidden
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = pn.user_id and b.blocked_id = uid)
           or (b.blocker_id = uid and b.blocked_id = pn.user_id)
      )
      and (
        exists (select 1 from profiles p where p.id = pn.user_id and p.privacy_mode = 'public')
        or (
          exists (select 1 from profiles p where p.id = pn.user_id and p.privacy_mode = 'friends')
          and exists (select 1 from friendships f where f.user_id = pn.user_id and f.friend_id = uid)
        )
      );
  else
    if exists (select 1 from posts where id = p_content_id and user_id = uid) then
      raise exception 'cannot report your own content';
    end if;

    select po.user_id into owner_id
    from posts po
    where po.id = p_content_id
      and not po.is_hidden
      and not exists (
        select 1 from blocks b
        where (b.blocker_id = po.user_id and b.blocked_id = uid)
           or (b.blocker_id = uid and b.blocked_id = po.user_id)
      );
  end if;

  if owner_id is null then
    raise exception 'content not found';
  end if;

  insert into reports (id, reporter_id, reported_id, reason, details, content_type, content_id)
  values (
    'report-' || extract(epoch from clock_timestamp())::text || '-' || substr(md5(random()::text), 1, 8),
    uid, owner_id, p_reason, coalesce(p_details, ''), p_content_type, p_content_id
  );

  if p_content_type = 'pin' then
    update pins set is_hidden = true where id = p_content_id;
  else
    update posts set is_hidden = true where id = p_content_id;
  end if;
end;
$$;

grant execute on function public.report_content(text, text, text, text) to authenticated;

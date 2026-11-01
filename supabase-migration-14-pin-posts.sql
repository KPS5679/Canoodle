-- ============================================================================
-- Canoodle — delete a pin's feed post along with the pin
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Run it BEFORE installing the app build that sends pin_id with new posts.
--
-- What this changes:
--   A Public user's dropped pin also creates a feed post. Until now the two
--   weren't linked, so deleting the pin (Experience History > Delete) left
--   its post on the Social feed. posts.pin_id now points at the pin, and
--   deleting the pin deletes that post with it (on delete cascade).
--
--   Existing posts are linked to their pins by matching the same user, the
--   "📍 {location}" first line, and a post created within 5 minutes after
--   the pin. Posts whose pin was already deleted can't be matched - delete
--   those from the feed by hand if needed (query at the bottom).
-- ============================================================================

alter table public.posts
  add column if not exists pin_id text references public.pins(id) on delete cascade;

create index if not exists posts_pin_id_idx on public.posts (pin_id);

-- Backfill: link each auto-created post to the closest matching pin.
update public.posts p
set pin_id = m.pin_id
from (
  select distinct on (po.id)
    po.id as post_id,
    pn.id as pin_id
  from public.posts po
  join public.pins pn
    on pn.user_id = po.user_id
   and po.content like '📍 ' || pn.location_name || E'\n%'
   and po.timestamp between pn.timestamp and pn.timestamp + 5 * 60 * 1000
  where po.pin_id is null
  order by po.id, po.timestamp - pn.timestamp
) m
where p.id = m.post_id;

-- Check: auto-created posts that still have no pin (their pin was deleted
-- before this migration). Review, then delete any you want gone with:
--   delete from public.posts where id in (...);
select id, username, left(content, 60) as content
from public.posts
where pin_id is null and content like '📍 %';

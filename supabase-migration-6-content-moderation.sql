-- ============================================================================
-- Shagg — content moderation (report / hide pins and posts)
--
-- ALREADY APPLIED in Supabase. Added to the repo afterwards, copied from what
-- was run, so the schema history is complete. Safe to re-run.
--
-- What this adds:
--   1. `pins.is_hidden` / `posts.is_hidden`, set by report_content().
--   2. `reports.content_type` / `content_id`, so a report can point at one
--      pin or post instead of only a whole account.
--   3. report_content(): files the report and hides the content immediately.
--   4. pins_select_scoped / posts_select_scoped from migration 3, unchanged
--      except that hidden rows are now only visible to their owner.
--
-- See supabase-migration-7-report-visibility.sql, which tightens
-- report_content() so you can only report content you can actually see.
-- ============================================================================

alter table public.pins add column if not exists is_hidden boolean not null default false;
alter table public.posts add column if not exists is_hidden boolean not null default false;

alter table public.reports add column if not exists content_type text check (content_type in ('pin', 'post'));
alter table public.reports add column if not exists content_id text;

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
select user_id into owner_id from pins where id = p_content_id;
else
select user_id into owner_id from posts where id = p_content_id;
end if;

if owner_id is null then
raise exception 'content not found';
end if;
if owner_id = uid then
raise exception 'cannot report your own content';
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

drop policy if exists "pins_select_scoped" on public.pins;
create policy "pins_select_scoped" on public.pins
for select to authenticated
using (
user_id = auth.uid()::text
or (
not is_hidden
and not exists (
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

drop policy if exists "posts_select_scoped" on public.posts;
create policy "posts_select_scoped" on public.posts
for select to authenticated
using (
user_id = auth.uid()::text
or (
not is_hidden
and not exists (
select 1 from public.blocks b
where (b.blocker_id = posts.user_id and b.blocked_id = auth.uid()::text)
or (b.blocker_id = auth.uid()::text and b.blocked_id = posts.user_id)
)
)
);

-- ============================================================================
-- Canoodle — private profile details and relationship status
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Run it BEFORE installing the app build that has the new onboarding step.
--
-- What this adds:
--   1. profile_details: date of birth, country, gender and relationship
--      status, collected in onboarding. Only the owner can read or write
--      their row - none of it shows on the profile.
--   2. profiles.relationship_status: the public copy shown on profiles. It
--      mirrors profile_details.relationship_status while the user has
--      "Show on profile" on, and is null when they hide it, so a hidden
--      status is never readable by anyone else.
--   3. profiles.is_sample: marks sample accounts (see
--      supabase-sample-content.sql) so the app can label them.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. profile_details (owner-only)
-- ---------------------------------------------------------------------------
create table if not exists public.profile_details (
  user_id text primary key references public.profiles(id) on delete cascade,
  birth_date date not null,
  country text not null check (country ~ '^[A-Z]{2}$'),
  gender text check (gender in ('woman', 'man', 'non-binary', 'other')),
  relationship_status text check (relationship_status in (
    'single', 'dating', 'in-a-relationship', 'engaged', 'married', 'open', 'complicated'
  )),
  show_relationship_status boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.profile_details enable row level security;

drop policy if exists "profile_details_select_own" on public.profile_details;
create policy "profile_details_select_own" on public.profile_details
  for select to authenticated using (user_id = auth.uid()::text);

drop policy if exists "profile_details_insert_own" on public.profile_details;
create policy "profile_details_insert_own" on public.profile_details
  for insert to authenticated with check (user_id = auth.uid()::text);

drop policy if exists "profile_details_update_own" on public.profile_details;
create policy "profile_details_update_own" on public.profile_details
  for update to authenticated
  using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

-- Adults only: reject a date of birth under 18 (the app checks first; this
-- is the backstop). A trigger rather than a CHECK because it uses today's date.
create or replace function public.check_profile_details()
returns trigger
language plpgsql
as $$
begin
  if new.birth_date > (current_date - interval '18 years')::date then
    raise exception 'under_18: Canoodle is for adults 18 and over.';
  end if;
  if new.birth_date < date '1900-01-01' then
    raise exception 'invalid_birth_date: Please enter a real date of birth.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists check_profile_details on public.profile_details;
create trigger check_profile_details
  before insert or update on public.profile_details
  for each row execute function public.check_profile_details();

-- ---------------------------------------------------------------------------
-- 2. Public relationship status, kept in step with the private row
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists relationship_status text;

create or replace function public.sync_public_relationship_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update profiles
    set relationship_status = case when new.show_relationship_status then new.relationship_status end
    where id = new.user_id;
  return null;
end;
$$;

drop trigger if exists sync_public_relationship_status on public.profile_details;
create trigger sync_public_relationship_status
  after insert or update on public.profile_details
  for each row execute function public.sync_public_relationship_status();

-- The owner can't write the public copy directly - it only ever comes from
-- profile_details, so "hidden" really means hidden.
create or replace function public.protect_public_relationship_status()
returns trigger
language plpgsql
as $$
begin
  -- Requests from the app run as 'authenticated'. The sync trigger above is
  -- security definer, so it runs as the owner and can still write the
  -- public copy.
  if current_user in ('authenticated', 'anon') then
    new.relationship_status := old.relationship_status;
    new.is_sample := old.is_sample;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Sample accounts flag
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists is_sample boolean not null default false;

drop trigger if exists protect_public_relationship_status on public.profiles;
create trigger protect_public_relationship_status
  before update on public.profiles
  for each row execute function public.protect_public_relationship_status();

-- New profiles can't make themselves samples or set a status directly.
create or replace function public.reset_profile_extras_on_insert()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.relationship_status := null;
    new.is_sample := false;
  end if;
  return new;
end;
$$;

drop trigger if exists reset_profile_extras_on_insert on public.profiles;
create trigger reset_profile_extras_on_insert
  before insert on public.profiles
  for each row execute function public.reset_profile_extras_on_insert();

-- ---------------------------------------------------------------------------
-- 4. Let the app read the two new public columns
-- ---------------------------------------------------------------------------
grant select (relationship_status, is_sample) on public.profiles to authenticated;

-- Same view as migration 3, plus the two columns. Relationship status is
-- identity-level (like the bio), so it shows even on locked profiles.
drop view if exists public.profiles_public;
create view public.profiles_public as
select p.id, p.username, p.profile_image, p.bio, p.privacy_mode, p.relationship_status, p.is_sample
from public.profiles p
where not exists (
  select 1 from public.blocks b
  where (b.blocker_id = p.id and b.blocked_id = auth.uid()::text)
     or (b.blocker_id = auth.uid()::text and b.blocked_id = p.id)
);
grant select on public.profiles_public to authenticated;

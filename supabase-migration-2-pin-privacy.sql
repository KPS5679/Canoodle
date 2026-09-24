-- ============================================================================
-- Shagg — pin privacy fix
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- What this fixes:
--   The original pins_select_authenticated policy (from supabase-migration.sql)
--   let ANY signed-in user read ANY row in the pins table - exact GPS
--   coordinates, description, photo, position and rating - regardless of
--   the pin owner's "Private Profile" setting or friendship status. The app's
--   UI already disables "View Map" for a private profile you're not friends
--   with, but that's a client-side check only; the data itself was never
--   actually protected. This makes the database enforce what the UI already
--   promises: your pins are visible to you always, to everyone if your
--   profile isn't private, and to your friends if it is.
--
--   Note on scope: this does NOT change what the shared/global map (the
--   main Map tab) shows - that view already never sends a pin's owner to
--   the client, so it stays a separate design question, not a bug fix.
--   This migration only locks down the *attributed* per-user views (a
--   user's own profile map, and any direct query for "this user's pins").
-- ============================================================================

drop policy if exists "pins_select_authenticated" on public.pins;
drop policy if exists "pins_select_scoped" on public.pins;

create policy "pins_select_scoped" on public.pins
  for select to authenticated
  using (
    user_id = auth.uid()::text
    or not exists (
      select 1 from public.profiles p
      where p.id = pins.user_id and p.is_private = true
    )
    or exists (
      select 1 from public.friendships f
      where f.user_id = pins.user_id and f.friend_id = auth.uid()::text
    )
  );

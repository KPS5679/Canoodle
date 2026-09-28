-- ============================================================================
-- Shagg — pin duration
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- What this adds:
--   `pins.duration`: an optional range picked when dropping a pin. Null when
--   the user skips it, and for every pin dropped before this existed. The
--   allowed values are the ids in expo/constants/durations.ts - keep the
--   check constraint below in sync if a range is ever added there.
--
--   No RLS changes needed: duration is just another column on pins, so it's
--   covered by the existing pins policies exactly like position and rating.
-- ============================================================================

alter table public.pins add column if not exists duration text;

alter table public.pins drop constraint if exists pins_duration_check;
alter table public.pins add constraint pins_duration_check check (
  duration is null or duration in (
    'under-1', '1-5', '5-10', '10-15', '15-20', '20-30', '30-45', '45-60', '60-plus'
  )
);

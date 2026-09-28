-- ============================================================================
-- Shagg — delete your own pin
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- What this adds:
--   delete_own_pin(p_pin_id): deletes one of the caller's pins and, in the
--   same transaction, takes it back out of their profile counters -
--   shags_count or single_player_count, the star_ratings bucket for its
--   rating, and authenticated_shags_count if the partner had confirmed it.
--   That last one can only be changed server-side (see
--   accept_shag_authentication in migration 4), which is why this is a
--   function rather than a plain DELETE from the app.
--
--   Pending or answered tags on the pin go with it (shag_authentications
--   has on delete cascade). The pin's photo in storage is removed by the
--   app, since storage files can't be deleted from SQL. A feed post that
--   was auto-created from the pin is separate content and is left alone.
-- ============================================================================

create or replace function public.delete_own_pin(p_pin_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid text := auth.uid()::text;
  pn pins%rowtype;
  rating_key text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into pn from pins where id = p_pin_id and user_id = uid;
  if not found then
    raise exception 'pin not found';
  end if;

  rating_key := (array['one', 'two', 'three', 'four', 'five'])[pn.rating];

  update profiles
    set shags_count = case when pn.is_single_player then shags_count else greatest(0, shags_count - 1) end,
        single_player_count = case when pn.is_single_player then greatest(0, single_player_count - 1) else single_player_count end,
        authenticated_shags_count = case when pn.is_authenticated then greatest(0, authenticated_shags_count - 1) else authenticated_shags_count end,
        star_ratings = case
          when rating_key is null then star_ratings
          else jsonb_set(
            coalesce(star_ratings, '{}'::jsonb),
            array[rating_key],
            to_jsonb(greatest(0, coalesce((star_ratings->>rating_key)::int, 0) - 1))
          )
        end
    where id = uid;

  delete from pins where id = p_pin_id;
end;
$$;

grant execute on function public.delete_own_pin(text) to authenticated;

-- ============================================================================
-- Demo pins for the App Review / screenshot account
-- ============================================================================
-- Adds 24 back-dated pins (18 Standard, 6 Single Player) spread over the last
-- six months to canoodle.review@gmail.com, so the Analytics charts, map and
-- highlights look lived-in for screenshots and for Apple's reviewer.
--
-- Safe to run more than once: every pin has a fixed id and duplicates are
-- skipped. Profile counters (Shags / Solo / ratings) update automatically via
-- the sync_profile_counters trigger. Not part of the app's migrations.
--
-- To remove them again:
--   delete from public.pins where id like 'pin-demo-%';
-- ============================================================================

do $$
declare
  demo_id text;
begin
  select id::text into demo_id
  from auth.users
  where lower(email) = 'canoodle.review@gmail.com';

  if demo_id is null then
    raise exception 'Demo account canoodle.review@gmail.com not found';
  end if;

  insert into public.pins (
    id, user_id, latitude, longitude, rating, description, location_name,
    timestamp, is_single_player, position, duration, image
  )
  select
    'pin-demo-' || d.n,
    demo_id,
    d.lat,
    d.lng,
    d.rating,
    d.description,
    d.location_name,
    -- d.days_ago days back, at d.hour:d.minute Boston time
    (extract(epoch from (
      (date_trunc('day', now() at time zone 'America/New_York')
        - make_interval(days => d.days_ago, hours => -d.hour, mins => -d.minute))
      at time zone 'America/New_York'
    )) * 1000)::bigint,
    d.single,
    d.position,
    d.duration,
    null
  from (values
    -- n, days_ago, hour, minute, single, position, rating, duration, lat, lng, location_name, description
    ( 1,   2, 22, 15, false, 'missionary', 5, '20-30', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        'Perfect end to date night'),
    ( 2,   4, 23, 40, false, 'cowgirl',    4, '15-20', 42.3601, -71.0589, 'Beacon Hill, Boston, MA',              ''),
    ( 3,   5,  7, 30, true,  'position1',  4, '5-10',  42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    ( 4,   8, 21, 10, false, 'doggy',      5, '30-45', 42.3505, -71.0763, 'Back Bay, Boston, MA',                 'Hotel weekend'),
    ( 5,   9, 14, 20, false, 'missionary', 4, '10-15', 42.3505, -71.0763, 'Back Bay, Boston, MA',                 ''),
    ( 6,  12, 22, 50, false, '69',         5, '20-30', 42.3875, -71.0995, 'Somerville, MA',                       ''),
    ( 7,  15, 23, 30, true,  'position1',  3, '1-5',   42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    ( 8,  16, 20, 45, false, 'seedbump',   4, '15-20', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        'Lazy Sunday'),
    ( 9,  20, 22, 20, false, 'cowgirl',    5, '30-45', 42.3601, -71.0589, 'Beacon Hill, Boston, MA',              ''),
    (10,  27, 18, 30, false, 'missionary', 3, '5-10',  42.3875, -71.0995, 'Somerville, MA',                       ''),
    (11,  33, 23, 55, false, 'doggy',      4, '20-30', 41.6688, -70.2962, 'Hyannis, Cape Cod, MA',                'Beach house trip'),
    (12,  34,  9, 15, false, 'missionary', 5, '30-45', 41.6688, -70.2962, 'Hyannis, Cape Cod, MA',                'Slow morning'),
    (13,  41, 21, 30, true,  'other',      4, '10-15', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    (14,  48, 22, 40, false, 'cowgirl',    4, '15-20', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    (15,  62, 23, 10, false, '69',         4, '20-30', 40.7230, -73.9990, 'SoHo, New York, NY',                   'NYC getaway'),
    (16,  63, 16, 45, false, 'missionary', 5, '45-60', 40.7230, -73.9990, 'SoHo, New York, NY',                   ''),
    (17,  76, 22, 25, true,  'position2',  4, '5-10',  42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    (18,  90, 21, 50, false, 'doggy',      3, '10-15', 42.3601, -71.0589, 'Beacon Hill, Boston, MA',              ''),
    (19, 104, 23, 20, false, 'missionary', 4, '20-30', 42.3875, -71.0995, 'Somerville, MA',                       ''),
    (20, 118, 20, 15, true,  'position1',  5, '10-15', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    (21, 131, 22, 35, false, 'seedbump',   4, '15-20', 43.6591, -70.2568, 'Old Port, Portland, ME',               'Road trip'),
    (22, 145, 23, 45, false, 'cowgirl',    5, '20-30', 42.3505, -71.0763, 'Back Bay, Boston, MA',                 ''),
    (23, 160,  8, 10, true,  'position1',  3, '1-5',   42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        ''),
    (24, 172, 22,  5, false, 'missionary', 4, '15-20', 42.3736, -71.1097, 'Harvard Square, Cambridge, MA',        'Where it started')
  ) as d(n, days_ago, hour, minute, single, position, rating, duration, lat, lng, location_name, description)
  on conflict (id) do nothing;
end $$;

-- Check: should list 24 demo pins plus any you dropped yourself.
select count(*) filter (where id like 'pin-demo-%') as demo_pins,
       count(*) as all_pins
from public.pins
where user_id = (select id::text from auth.users where lower(email) = 'canoodle.review@gmail.com');

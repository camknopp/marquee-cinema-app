-- Seed data — runs automatically after migrations on `supabase db reset`

-- ─── 8 Theater locations ─────────────────────────────────────────────────────
insert into theaters (name, address, city, state, zip, phone) values
  ('Marquee Cinema — Downtown',    '100 Main St',      'Springfield',      'IL', '62701', '(217) 555-0101'),
  ('Marquee Cinema — Westside',    '450 West Ave',     'Springfield',      'IL', '62704', '(217) 555-0102'),
  ('Marquee Cinema — Northgate',   '800 North Blvd',   'Shelbyville',      'IL', '62565', '(217) 555-0103'),
  ('Marquee Cinema — Eastpark',    '22 Eastpark Dr',   'Capital City',     'IL', '62702', '(217) 555-0104'),
  ('Marquee Cinema — Southfield',  '310 South Rd',     'Ogdenville',       'IL', '60401', '(708) 555-0105'),
  ('Marquee Cinema — Lakeview',    '5 Lakeshore Pkwy', 'North Haverbrook', 'IL', '60614', '(312) 555-0106'),
  ('Marquee Cinema — Riverside',   '99 River Bend Ln', 'Brockway',         'IL', '61801', '(217) 555-0107'),
  ('Marquee Cinema — Hillcrest',   '7 Hillcrest Plaza','Waverly Hills',    'IL', '62471', '(217) 555-0108');

-- ─── Movies ───────────────────────────────────────────────────────────────────
insert into movies (title, description, duration_minutes, rating, genre, poster_url) values
  ('Mission: Impossible — The Final Reckoning', 'Ethan Hunt and the IMF team race to prevent a rogue AI from triggering global catastrophe.', 169, 'PG-13', 'Action / Thriller',   null),
  ('Obsession',          'A man''s obsessive pursuit of a woman he glimpsed on a train spirals into dangerous territory.',          108, 'R',     'Thriller / Drama',    null),
  ('The Accountant 2',   'A forensic accountant with autism takes on a new case that forces him back into the shadows.',            123, 'R',     'Action / Crime',      null),
  ('Warfare',            'A harrowing, real-time account of a 2006 Navy SEAL platoon ambush in Ramadi, Iraq.',                     95,  'R',     'War / Drama',         null),
  ('A Minecraft Movie',  'Four misfits are transported into the Overworld and must survive long enough to find a way home.',       101, 'PG',    'Adventure / Comedy',  null),
  ('Sinners',            'Two brothers return to their hometown and open a juke joint, only to attract ancient evil.',             137, 'R',     'Horror / Drama',      null);

-- ─── Screens (1 standard + 1 IMAX per theater) ───────────────────────────────
insert into screens (theater_id, name, total_seats, screen_type)
select id, 'Screen 1',         120, 'standard'::screen_type from theaters
union all
select id, 'Screen 2 — IMAX',  200, 'imax'::screen_type     from theaters;

-- ─── Seats ───────────────────────────────────────────────────────────────────
-- Standard: rows A–H (8 rows × 15 seats = 120)
insert into seats (screen_id, row_label, seat_number, seat_type)
select
  s.id,
  chr(64 + row_num),
  seat_num,
  case when row_num = 1              then 'premium'::seat_type
       when seat_num in (1, 15)      then 'accessible'::seat_type
       else                               'standard'::seat_type end
from screens s
cross join generate_series(1, 8)  as row_num
cross join generate_series(1, 15) as seat_num
where s.screen_type = 'standard';

-- IMAX: rows A–J (10 rows × 20 seats = 200)
insert into seats (screen_id, row_label, seat_number, seat_type)
select
  s.id,
  chr(64 + row_num),
  seat_num,
  case when row_num <= 2             then 'premium'::seat_type
       when seat_num in (1, 20)      then 'accessible'::seat_type
       else                               'standard'::seat_type end
from screens s
cross join generate_series(1, 10) as row_num
cross join generate_series(1, 20) as seat_num
where s.screen_type = 'imax';

-- ─── Showtimes (next 14 days, 5 slots/day, movies rotate every 2 days per screen) ───
-- Standard pricing: $10.99 / $12.99 / $14.99.  IMAX adds $4 per ticket.
insert into showtimes (movie_id, screen_id, start_time, end_time, base_price)
with
  movie_ranked as (
    select id, duration_minutes,
           row_number() over (order by title) - 1 as idx
    from movies
  ),
  screen_ranked as (
    select id, screen_type,
           row_number() over (order by created_at) - 1 as idx
    from screens
  ),
  movie_count as (select count(*)::int as n from movies),
  day_offsets as (select generate_series(0, 13) as d),
  show_slots(h, mi, std_price, imax_price) as (
    values
      (10, 30, 10.99, 14.99),
      (13,  0, 12.99, 16.99),
      (16,  0, 12.99, 16.99),
      (19,  0, 14.99, 18.99),
      (21, 30, 12.99, 16.99)
  )
select
  mo.id                                                                                        as movie_id,
  sc.id                                                                                        as screen_id,
  (current_date + dy.d + make_interval(hours => sl.h, mins => sl.mi))::timestamptz            as start_time,
  (current_date + dy.d + make_interval(hours => sl.h, mins => sl.mi + mo.duration_minutes + 20))::timestamptz as end_time,
  case sc.screen_type when 'imax' then sl.imax_price else sl.std_price end                    as base_price
from screen_ranked sc
cross join day_offsets dy
cross join show_slots sl
join movie_ranked mo on mo.idx = (sc.idx + (dy.d / 2)) % (select n from movie_count);

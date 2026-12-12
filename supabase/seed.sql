-- Marquee Cinema — Seed Data
-- Run this AFTER schema.sql in the Supabase SQL Editor

-- ─── RLS Policies ────────────────────────────────────────────────────────────
alter table movies       enable row level security;
alter table showtimes    enable row level security;
alter table screens      enable row level security;
alter table seats        enable row level security;
alter table customers    enable row level security;
alter table bookings     enable row level security;
alter table booking_seats enable row level security;

create policy "public read" on movies        for select using (true);
create policy "public read" on showtimes     for select using (true);
create policy "public read" on screens       for select using (true);
create policy "public read" on seats         for select using (true);
create policy "public read" on bookings      for select using (true);
create policy "public read" on booking_seats for select using (true);
create policy "insert"      on customers     for insert with check (true);
create policy "upsert"      on customers     for update using (true);
create policy "insert"      on bookings      for insert with check (true);
create policy "insert"      on booking_seats for insert with check (true);

-- ─── Movies ──────────────────────────────────────────────────────────────────
insert into movies (title, description, duration_minutes, rating, genre, poster_url) values
  (
    'Mission: Impossible — The Final Reckoning',
    'Ethan Hunt and the IMF team race to prevent a rogue AI from triggering global catastrophe.',
    169, 'PG-13', 'Action / Thriller', null
  ),
  (
    'Obsession',
    'A man''s obsessive pursuit of a woman he glimpsed on a train spirals into dangerous territory.',
    108, 'R', 'Thriller / Drama', null
  ),
  (
    'The Accountant 2',
    'A forensic accountant with autism takes on a new case that forces him back into the shadows.',
    123, 'R', 'Action / Crime', null
  ),
  (
    'Warfare',
    'A harrowing, real-time account of a 2006 Navy SEAL platoon ambush in Ramadi, Iraq.',
    95, 'R', 'War / Drama', null
  ),
  (
    'A Minecraft Movie',
    'Four misfits are transported into the Overworld and must survive long enough to find a way home.',
    101, 'PG', 'Adventure / Comedy', null
  ),
  (
    'Sinners',
    'Two brothers return to their hometown and open a juke joint, only to attract ancient evil.',
    137, 'R', 'Horror / Drama', null
  );

-- ─── Screens (2 per theater: 1 standard + 1 IMAX) ────────────────────────────
insert into screens (theater_id, name, total_seats, screen_type)
select id, 'Screen 1', 120, 'standard'::screen_type from theaters
union all
select id, 'Screen 2 — IMAX', 200, 'imax'::screen_type from theaters;

-- ─── Seats ───────────────────────────────────────────────────────────────────
-- Standard screens: rows A–H (8 rows), 15 seats each = 120 seats
insert into seats (screen_id, row_label, seat_number, seat_type)
select
  s.id,
  chr(64 + row_num),
  seat_num,
  case
    when row_num = 1                    then 'premium'::seat_type
    when seat_num in (1, 15)            then 'accessible'::seat_type
    else                                     'standard'::seat_type
  end
from screens s
cross join generate_series(1, 8)  as row_num
cross join generate_series(1, 15) as seat_num
where s.screen_type = 'standard';

-- IMAX screens: rows A–J (10 rows), 20 seats each = 200 seats
insert into seats (screen_id, row_label, seat_number, seat_type)
select
  s.id,
  chr(64 + row_num),
  seat_num,
  case
    when row_num <= 2                   then 'premium'::seat_type
    when seat_num in (1, 20)            then 'accessible'::seat_type
    else                                     'standard'::seat_type
  end
from screens s
cross join generate_series(1, 10) as row_num
cross join generate_series(1, 20) as seat_num
where s.screen_type = 'imax';

-- ─── Showtimes (next 5 days, 3 slots per day per screen) ─────────────────────
-- Movies rotate across screens using modulo so every movie appears each day.
insert into showtimes (movie_id, screen_id, start_time, end_time, base_price)
with
  movie_ranked as (
    select id, duration_minutes,
           row_number() over (order by created_at) - 1 as idx
    from movies
  ),
  screen_ranked as (
    select id,
           row_number() over (order by created_at) - 1 as idx
    from screens
  ),
  movie_count as (select count(*)::int as n from movies),
  slots(offset_days, show_hour, price) as (
    values
      (0, 13, 12.99), (0, 17, 12.99), (0, 20, 14.99),
      (1, 13, 12.99), (1, 17, 12.99), (1, 20, 14.99),
      (2, 13, 12.99), (2, 17, 12.99), (2, 20, 14.99),
      (3, 13, 12.99), (3, 17, 12.99), (3, 20, 14.99),
      (4, 13, 12.99), (4, 17, 12.99), (4, 20, 14.99)
  )
select
  m.id as movie_id,
  sc.id as screen_id,
  (current_date + sl.offset_days + make_interval(hours => sl.show_hour))::timestamptz as start_time,
  (current_date + sl.offset_days + make_interval(hours => sl.show_hour) + make_interval(mins => m.duration_minutes + 20))::timestamptz as end_time,
  sl.price as base_price
from screen_ranked sc
cross join slots sl
join movie_ranked m on m.idx = (sc.idx + sl.offset_days + sl.show_hour) % (select n from movie_count);

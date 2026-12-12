create extension if not exists "pgcrypto";

-- ─── Theaters ────────────────────────────────────────────────────────────────
create table theaters (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  address     text not null,
  city        text not null,
  state       text not null,
  zip         text not null,
  phone       text,
  created_at  timestamptz not null default now()
);

-- ─── Screens ─────────────────────────────────────────────────────────────────
create type screen_type as enum ('standard', 'imax', '4dx', 'dolby');

create table screens (
  id           uuid primary key default gen_random_uuid(),
  theater_id   uuid not null references theaters(id) on delete cascade,
  name         text not null,
  total_seats  int not null,
  screen_type  screen_type not null default 'standard',
  created_at   timestamptz not null default now()
);

-- ─── Seats ───────────────────────────────────────────────────────────────────
create type seat_type as enum ('standard', 'premium', 'accessible');

create table seats (
  id           uuid primary key default gen_random_uuid(),
  screen_id    uuid not null references screens(id) on delete cascade,
  row_label    text not null,
  seat_number  int not null,
  seat_type    seat_type not null default 'standard',
  unique (screen_id, row_label, seat_number)
);

-- ─── Movies ──────────────────────────────────────────────────────────────────
create table movies (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  description       text,
  duration_minutes  int not null,
  rating            text,
  genre             text,
  poster_url        text,
  created_at        timestamptz not null default now()
);

-- ─── Showtimes ───────────────────────────────────────────────────────────────
create table showtimes (
  id          uuid primary key default gen_random_uuid(),
  movie_id    uuid not null references movies(id) on delete cascade,
  screen_id   uuid not null references screens(id) on delete cascade,
  start_time  timestamptz not null,
  end_time    timestamptz not null,
  base_price  numeric(6,2) not null,
  created_at  timestamptz not null default now()
);

-- ─── Customers ───────────────────────────────────────────────────────────────
create table customers (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid unique,
  first_name    text not null,
  last_name     text not null,
  email         text not null unique,
  phone         text,
  created_at    timestamptz not null default now()
);

-- ─── Bookings ────────────────────────────────────────────────────────────────
create type booking_status as enum ('pending', 'confirmed', 'cancelled');

create table bookings (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid not null references customers(id) on delete restrict,
  showtime_id  uuid not null references showtimes(id) on delete restrict,
  total_price  numeric(8,2) not null,
  status       booking_status not null default 'pending',
  created_at   timestamptz not null default now()
);

-- ─── Booking Seats ───────────────────────────────────────────────────────────
create table booking_seats (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references bookings(id) on delete cascade,
  seat_id     uuid not null references seats(id) on delete restrict,
  price       numeric(6,2) not null,
  unique (booking_id, seat_id)
);

-- ─── Indexes ─────────────────────────────────────────────────────────────────
create index on screens(theater_id);
create index on seats(screen_id);
create index on showtimes(screen_id);
create index on showtimes(movie_id);
create index on showtimes(start_time);
create index on bookings(customer_id);
create index on bookings(showtime_id);
create index on booking_seats(booking_id);
create index on booking_seats(seat_id);

-- ─── View ────────────────────────────────────────────────────────────────────
create view booked_seats_per_showtime as
  select
    st.id        as showtime_id,
    bs.seat_id
  from showtimes st
  join bookings  b  on b.showtime_id = st.id and b.status != 'cancelled'
  join booking_seats bs on bs.booking_id = b.id;

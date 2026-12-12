alter table theaters      enable row level security;
alter table movies        enable row level security;
alter table showtimes     enable row level security;
alter table screens       enable row level security;
alter table seats         enable row level security;
alter table customers     enable row level security;
alter table bookings      enable row level security;
alter table booking_seats enable row level security;

-- Public read on browse tables
create policy "public read" on theaters      for select using (true);
create policy "public read" on movies        for select using (true);
create policy "public read" on showtimes     for select using (true);
create policy "public read" on screens       for select using (true);
create policy "public read" on seats         for select using (true);
create policy "public read" on bookings      for select using (true);
create policy "public read" on booking_seats for select using (true);

-- Customers: insert + update (upsert by email)
create policy "insert customer" on customers for insert with check (true);
create policy "update customer" on customers for update using (true);

-- Bookings: insert only (server validates)
create policy "insert booking"      on bookings      for insert with check (true);
create policy "insert booking_seat" on booking_seats for insert with check (true);

-- Atomic booking function — run this in the Supabase SQL Editor
-- Re-run to update the function (create or replace).

create or replace function create_booking(
  p_showtime_id  uuid,
  p_seat_ids     uuid[],
  p_customer_id  uuid,
  p_base_price   numeric
) returns uuid language plpgsql as $$
declare
  v_booking_id    uuid;
  v_already_booked int;
begin
  -- Lock the showtime row so concurrent calls queue up here instead of racing
  perform id from showtimes where id = p_showtime_id for update;

  -- Reject any seat that doesn't belong to this showtime's screen
  if exists (
    select 1 from seats
    where id = any(p_seat_ids)
      and screen_id != (select screen_id from showtimes where id = p_showtime_id)
  ) then
    raise exception 'INVALID_SEATS';
  end if;

  -- Check whether any requested seat is already in a non-cancelled booking
  select count(*) into v_already_booked
  from booking_seats bs
  join bookings b on b.id = bs.booking_id
  where b.showtime_id = p_showtime_id
    and b.status != 'cancelled'
    and bs.seat_id = any(p_seat_ids);

  if v_already_booked > 0 then
    raise exception 'SEATS_TAKEN';
  end if;

  -- Create the booking
  insert into bookings (customer_id, showtime_id, total_price, status)
  values (
    p_customer_id,
    p_showtime_id,
    p_base_price * array_length(p_seat_ids, 1),
    'confirmed'
  )
  returning id into v_booking_id;

  -- Reserve the individual seats
  insert into booking_seats (booking_id, seat_id, price)
  select v_booking_id, unnest(p_seat_ids), p_base_price;

  return v_booking_id;
end;
$$;

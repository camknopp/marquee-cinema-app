-- Anonymous (unauthenticated) callers must not be able to write bookings
-- directly via the PostgREST API, bypassing the Express server's validation.
-- The service-role key (used by the server) bypasses RLS entirely, so server
-- behaviour is unaffected.
revoke insert on bookings      from anon;
revoke insert on booking_seats from anon;

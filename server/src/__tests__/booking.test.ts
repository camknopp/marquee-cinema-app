import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { createClient } from '@supabase/supabase-js'
import app from '../app.js'
import { supabase } from '../lib/supabase.js'
import { createBookingLimiter } from '../middleware/rateLimiter.js'
import { supabaseAuth } from '../middleware/supabaseAuth.js'

// ─── Constants ───────────────────────────────────────────────────────────────

const TEST_THEATER = '__TEST_THEATER__'
const TEST_MOVIE   = '__TEST_MOVIE__'
const EMAIL_PREFIX = 'test-booking-'

// ─── Shared test context ─────────────────────────────────────────────────────

interface Ctx {
  showtimeId:     string
  pastShowtimeId: string   // Test F — booking a showtime whose start_time is in the past
  screenId:       string   // screen the showtime is on — used to create fresh seats in Test B
  seatA:          string   // Test A — single contested seat
  seatB1:         string   // Test B / Test D — order-1 exclusive
  seatB2:         string   // Test B / Test D — order-2 exclusive
  seatB3:         string   // Test E — duplicate-ID target (never actually booked)
  wrongSeat:      string   // Test C — belongs to a different screen
}

let ctx: Ctx

// Anon Supabase client — used for the RLS test (Test G) and to obtain
// a valid anonymous JWT for all booking requests.
const anonSupabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!,
)

let authToken = ''

// ─── Helpers ─────────────────────────────────────────────────────────────────

function customer(tag: string) {
  return { firstName: 'Test', lastName: 'User', email: `${EMAIL_PREFIX}${tag}@example.com` }
}

async function cleanupTestData() {
  const { data: theaters } = await supabase
    .from('theaters').select('id').eq('name', TEST_THEATER)
  if (!theaters?.length) return

  const theaterIds  = theaters.map(t => t.id)
  const { data: screens }   = await supabase.from('screens').select('id').in('theater_id', theaterIds)
  const screenIds   = screens?.map(s => s.id) ?? []
  const { data: showtimes } = await supabase.from('showtimes').select('id').in('screen_id', screenIds)
  const showtimeIds = showtimes?.map(s => s.id) ?? []
  const { data: bookings }  = await supabase.from('bookings').select('id').in('showtime_id', showtimeIds)
  const bookingIds  = bookings?.map(b => b.id) ?? []

  if (bookingIds.length)  await supabase.from('booking_seats').delete().in('booking_id', bookingIds)
  if (showtimeIds.length) await supabase.from('bookings').delete().in('showtime_id', showtimeIds)
  await supabase.from('customers').delete().like('email', `${EMAIL_PREFIX}%`)
  await supabase.from('movies').delete().eq('title', TEST_MOVIE)      // cascades → showtimes
  await supabase.from('theaters').delete().in('id', theaterIds)       // cascades → screens → seats
}

// ─── Setup / Teardown ────────────────────────────────────────────────────────

beforeAll(async () => {
  if (!process.env.SUPABASE_URL?.includes('127.0.0.1') && !process.env.SUPABASE_URL?.includes('localhost'))
    throw new Error('Refusing to run destructive tests against a non-local database')

  // Obtain a valid anonymous JWT so booking requests pass supabaseAuth.
  const { data, error: authErr } = await anonSupabase.auth.signInAnonymously()
  if (authErr) throw new Error(`Anonymous sign-in failed: ${authErr.message}`)
  authToken = data.session?.access_token ?? ''
  if (!authToken) throw new Error('No access token returned from anonymous sign-in')

  await cleanupTestData()

  // Theater
  const { data: theater, error: tErr } = await supabase
    .from('theaters')
    .insert({ name: TEST_THEATER, address: '1 Test St', city: 'Testville', state: 'TS', zip: '00000' })
    .select('id').single()
  if (tErr) throw tErr

  // Two screens — showtime will be on screen1, wrongSeat is on screen2
  const [s1, s2] = await Promise.all([
    supabase.from('screens').insert({ theater_id: theater!.id, name: 'Screen 1', total_seats: 10, screen_type: 'standard' }).select('id').single(),
    supabase.from('screens').insert({ theater_id: theater!.id, name: 'Screen 2', total_seats: 10, screen_type: 'standard' }).select('id').single(),
  ])
  if (s1.error) throw s1.error
  if (s2.error) throw s2.error

  // Seats: 4 on screen1, 1 on screen2
  const { data: seatRows, error: seatErr } = await supabase.from('seats').insert([
    { screen_id: s1.data!.id, row_label: 'A', seat_number: 1, seat_type: 'standard' }, // seatA
    { screen_id: s1.data!.id, row_label: 'B', seat_number: 1, seat_type: 'standard' }, // seatB1
    { screen_id: s1.data!.id, row_label: 'B', seat_number: 2, seat_type: 'standard' }, // seatB2
    { screen_id: s1.data!.id, row_label: 'B', seat_number: 3, seat_type: 'standard' }, // seatB3
    { screen_id: s2.data!.id, row_label: 'C', seat_number: 1, seat_type: 'standard' }, // wrongSeat
  ]).select('id, row_label, seat_number, screen_id')
  if (seatErr) throw seatErr

  // Movie
  const { data: movie, error: mErr } = await supabase
    .from('movies')
    .insert({ title: TEST_MOVIE, duration_minutes: 120, rating: 'PG' })
    .select('id').single()
  if (mErr) throw mErr

  // Future showtime (used by most tests)
  const start = new Date(Date.now() + 24 * 3600 * 1000)
  const end   = new Date(start.getTime() + 2 * 3600 * 1000)
  const { data: showtime, error: stErr } = await supabase.from('showtimes').insert({
    movie_id: movie!.id, screen_id: s1.data!.id,
    start_time: start.toISOString(), end_time: end.toISOString(), base_price: 12.99,
  }).select('id').single()
  if (stErr) throw stErr

  // Past showtime (used by Test F)
  const pastStart = new Date(Date.now() - 25 * 3600 * 1000)
  const pastEnd   = new Date(pastStart.getTime() + 2 * 3600 * 1000)
  const { data: pastShowtime, error: psErr } = await supabase.from('showtimes').insert({
    movie_id: movie!.id, screen_id: s1.data!.id,
    start_time: pastStart.toISOString(), end_time: pastEnd.toISOString(), base_price: 12.99,
  }).select('id').single()
  if (psErr) throw psErr

  const find = (row: string, num: number) =>
    seatRows!.find(s => s.row_label === row && s.seat_number === num)!.id

  ctx = {
    showtimeId:     showtime!.id,
    pastShowtimeId: pastShowtime!.id,
    screenId:       s1.data!.id,
    seatA:          find('A', 1),
    seatB1:         find('B', 1),
    seatB2:         find('B', 2),
    seatB3:         find('B', 3),
    wrongSeat:      seatRows!.find(s => s.row_label === 'C')!.id,
  }
})

afterAll(cleanupTestData)

// ─── Test A ───────────────────────────────────────────────────────────────────

describe('Test A: 50 parallel requests for one seat', () => {
  it('results in exactly 1 success and 49 conflicts, with exactly one DB row', async () => {
    const responses = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ showtimeId: ctx.showtimeId, seatIds: [ctx.seatA], customer: customer(`a-${i}`) })
      )
    )

    const statuses = responses.map(r => r.status)
    expect(statuses.filter(s => s === 201), '201 count').toHaveLength(1)
    expect(statuses.filter(s => s === 409), '409 count').toHaveLength(49)

    const winner = responses.find(r => r.status === 201)!
    const { data: bookingSeats } = await supabase
      .from('booking_seats')
      .select('booking_id')
      .eq('seat_id', ctx.seatA)

    expect(bookingSeats, 'exactly one booking_seats row for seatA').toHaveLength(1)
    expect(bookingSeats![0].booking_id, 'row belongs to the winning booking').toBe(winner.body.bookingId)
  })
})

// ─── Test B ───────────────────────────────────────────────────────────────────

describe('Test B: overlapping multi-seat orders', () => {
  it('one order fails completely — no partial booking in the DB', async () => {
    for (let i = 0; i < 20; i++) {
      const { data: freshSeats, error: seatErr } = await supabase.from('seats').insert([
        { screen_id: ctx.screenId, row_label: `T${i}`, seat_number: 1, seat_type: 'standard' },
        { screen_id: ctx.screenId, row_label: `T${i}`, seat_number: 2, seat_type: 'standard' },
        { screen_id: ctx.screenId, row_label: `T${i}`, seat_number: 3, seat_type: 'standard' },
      ]).select('id')
      if (seatErr) throw seatErr
      const [b1, b2, b3] = freshSeats!.map(s => s.id)

      const [r1, r2] = await Promise.all([
        request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
          showtimeId: ctx.showtimeId, seatIds: [b1, b2],
          customer: { firstName: 'Order', lastName: 'One', email: `${EMAIL_PREFIX}b-${i}-1@example.com` },
        }),
        request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
          showtimeId: ctx.showtimeId, seatIds: [b2, b3],
          customer: { firstName: 'Order', lastName: 'Two', email: `${EMAIL_PREFIX}b-${i}-2@example.com` },
        }),
      ])

      expect([r1.status, r2.status].sort(), `iteration ${i} statuses`).toEqual([201, 409])

      const winnerBookingId = (r1.status === 201 ? r1 : r2).body.bookingId

      const { data: bookingSeats } = await supabase
        .from('booking_seats')
        .select('booking_id, seat_id')
        .in('seat_id', [b1, b2, b3])

      expect(bookingSeats, `iteration ${i}: exactly 2 seats booked`).toHaveLength(2)
      expect(
        bookingSeats!.every(bs => bs.booking_id === winnerBookingId),
        `iteration ${i}: all booked seats belong to the winner`
      ).toBe(true)
    }
  }, 60_000)
})

// ─── Test C ───────────────────────────────────────────────────────────────────

describe('Test C: seat from a different screen', () => {
  it('returns 400 and writes no booking or booking_seats to the DB', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.showtimeId,
      seatIds: [ctx.wrongSeat],
      customer: customer('c-wrong-screen'),
    })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/seat/i)

    const { count: seatCount } = await supabase
      .from('booking_seats')
      .select('*', { count: 'exact', head: true })
      .eq('seat_id', ctx.wrongSeat)
    expect(seatCount, 'no booking_seats row for wrong-screen seat').toBe(0)

    const { data: cust } = await supabase
      .from('customers')
      .select('id')
      .eq('email', `${EMAIL_PREFIX}c-wrong-screen@example.com`)
      .maybeSingle()

    if (cust) {
      const { count: bookingCount } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('customer_id', cust.id)
        .eq('showtime_id', ctx.showtimeId)
      expect(bookingCount, 'no booking created for invalid request').toBe(0)
    }
  })
})

// ─── Test D: same email, concurrent bookings for different seats ──────────────

describe('Test D: same email, two concurrent bookings for different seats', () => {
  it('both return 201 and produce two distinct bookings for one customer', async () => {
    // seatB1 and seatB2 are unused at this point in the suite
    const [r1, r2] = await Promise.all([
      request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
        showtimeId: ctx.showtimeId, seatIds: [ctx.seatB1],
        customer: { firstName: 'Repeat', lastName: 'Buyer', email: `${EMAIL_PREFIX}d-repeat@example.com` },
      }),
      request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
        showtimeId: ctx.showtimeId, seatIds: [ctx.seatB2],
        customer: { firstName: 'Repeat', lastName: 'Buyer', email: `${EMAIL_PREFIX}d-repeat@example.com` },
      }),
    ])

    expect(r1.status, 'first booking status').toBe(201)
    expect(r2.status, 'second booking status').toBe(201)
    expect(r1.body.bookingId, 'distinct booking IDs').not.toBe(r2.body.bookingId)

    // The upsert must have resolved to exactly one customer record
    const { data: customers } = await supabase
      .from('customers')
      .select('id')
      .eq('email', `${EMAIL_PREFIX}d-repeat@example.com`)
    expect(customers, 'exactly one customer record for the shared email').toHaveLength(1)

    // And that customer has exactly two bookings
    const { count: bookingCount } = await supabase
      .from('bookings')
      .select('*', { count: 'exact', head: true })
      .eq('customer_id', customers![0].id)
      .eq('showtime_id', ctx.showtimeId)
    expect(bookingCount, 'exactly two bookings for the customer').toBe(2)
  })
})

// ─── Test E: duplicate seat ID in a single request ───────────────────────────

describe('Test E: duplicate seat ID in one request', () => {
  it('returns 400 without touching the database', async () => {
    // seatB3 is unbooked at this point — sending it twice should be rejected cleanly
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.showtimeId,
      seatIds: [ctx.seatB3, ctx.seatB3],
      customer: customer('e-dup'),
    })

    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/duplicate/i)

    const { count } = await supabase
      .from('booking_seats')
      .select('*', { count: 'exact', head: true })
      .eq('seat_id', ctx.seatB3)
    expect(count, 'no booking_seats row written for seatB3').toBe(0)
  })
})

// ─── Test F: bad / malformed input ───────────────────────────────────────────

describe('Test F: bad input', () => {
  it('empty seatIds returns 400', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.showtimeId, seatIds: [], customer: customer('f-empty'),
    })
    expect(r.status).toBe(400)
  })

  it('non-UUID seat IDs return 400', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.showtimeId, seatIds: ['not-a-uuid', 'also-bad'], customer: customer('f-baduuid'),
    })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/uuid/i)
  })

  it('non-UUID showtimeId returns 400', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: 'not-a-uuid', seatIds: [ctx.seatB3], customer: customer('f-badshow'),
    })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/uuid/i)
  })

  it('valid UUID showtime that does not exist returns 404', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: '00000000-0000-0000-0000-000000000000',
      seatIds: [ctx.seatB3],
      customer: customer('f-noshow'),
    })
    expect(r.status).toBe(404)
  })

  it('showtime in the past returns 400', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.pastShowtimeId, seatIds: [ctx.seatB3], customer: customer('f-past'),
    })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/started/i)
  })

  it('missing email returns 400', async () => {
    const r = await request(app).post('/api/bookings').set('Authorization', `Bearer ${authToken}`).send({
      showtimeId: ctx.showtimeId, seatIds: [ctx.seatB3],
      customer: { firstName: 'No', lastName: 'Email' },
    })
    expect(r.status).toBe(400)
  })
})

// ─── Test G: RLS — anon key cannot insert directly ───────────────────────────

describe('Test G: RLS blocks direct inserts via the anon key', () => {
  it('anon client cannot insert into bookings', async () => {
    const { error } = await anonSupabase.from('bookings').insert({
      customer_id:  '00000000-0000-0000-0000-000000000001',
      showtime_id:  ctx.showtimeId,
      total_price:  12.99,
      status:       'confirmed',
    })
    expect(error, 'insert should be rejected').not.toBeNull()
  })

  it('anon client cannot insert into booking_seats', async () => {
    const { error } = await anonSupabase.from('booking_seats').insert({
      booking_id: '00000000-0000-0000-0000-000000000001',
      seat_id:    ctx.seatB3,
      price:      12.99,
    })
    expect(error, 'insert should be rejected').not.toBeNull()
  })
})

// ─── Test I: supabaseAuth middleware ─────────────────────────────────────────

describe('Test I: supabaseAuth — Supabase JWT enforcement', () => {
  it('returns 401 when Authorization header is missing', async () => {
    const r = await request(app)
      .post('/api/bookings')
      .send({ showtimeId: ctx.showtimeId, seatIds: [ctx.seatB3], customer: customer('i-noauth') })
    expect(r.status).toBe(401)
    expect(r.body.error).toMatch(/unauthorized/i)
  })

  it('returns 401 when the token is not a valid Supabase JWT', async () => {
    const r = await request(app)
      .post('/api/bookings')
      .set('Authorization', 'Bearer not.a.valid.jwt')
      .send({ showtimeId: ctx.showtimeId, seatIds: [ctx.seatB3], customer: customer('i-badtoken') })
    expect(r.status).toBe(401)
    expect(r.body.error).toMatch(/unauthorized/i)
  })

  it('passes through when token is valid (empty seatIds → 400 proves middleware accepted the token)', async () => {
    const r = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ showtimeId: ctx.showtimeId, seatIds: [], customer: customer('i-goodtoken') })
    expect(r.status).toBe(400)
  })
})

// ─── Test J: booking rate limiter ────────────────────────────────────────────

describe('Test J: booking rate limiter', () => {
  // Isolated Express app with a 3-request limit and the same middleware stack
  // as the real route, so we can exhaust the window without touching the DB.
  const limiterApp = express()
  limiterApp.use(express.json())
  limiterApp.post('/api/bookings', createBookingLimiter(3), supabaseAuth, (_req, res) => res.json({ ok: true }))

  it('allows requests up to the limit', async () => {
    for (let i = 0; i < 3; i++) {
      const r = await request(limiterApp)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
      expect(r.status, `request ${i + 1} should pass`).toBe(200)
      expect(r.headers['ratelimit-remaining']).toBe(String(2 - i))
    }
  })

  it('returns 429 on the request that exceeds the limit', async () => {
    // The previous it() consumed all 3 slots for this app instance.
    const r = await request(limiterApp)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${authToken}`)
      .send({})
    expect(r.status).toBe(429)
    expect(r.body.error).toMatch(/too many/i)
  })

  it('still enforces supabaseAuth even when under the rate limit', async () => {
    const freshApp = express()
    freshApp.use(express.json())
    freshApp.post('/api/bookings', createBookingLimiter(3), supabaseAuth, (_req, res) => res.json({ ok: true }))

    const r = await request(freshApp)
      .post('/api/bookings')
      .send({}) // no Authorization header
    expect(r.status).toBe(401)
  })
})

// ─── Test H: seat-map response does not expose customer data ─────────────────

describe('Test H: seat-map endpoint exposes no customer or booking data', () => {
  it('response fields are limited to seat metadata and is_booked', async () => {
    const r = await request(app).get(`/api/showtimes/${ctx.showtimeId}/seats`)
    expect(r.status).toBe(200)

    const seats: Record<string, unknown>[] = r.body
    expect(seats.length).toBeGreaterThan(0)

    // seatA was booked in Test A — confirm is_booked is derived correctly
    const bookedSeat = seats.find(s => s.id === ctx.seatA)
    expect(bookedSeat, 'seatA is in the response').toBeDefined()
    expect(bookedSeat!.is_booked, 'seatA is marked as booked').toBe(true)

    const forbidden = ['customer_id', 'customer', 'booking_id', 'email', 'first_name', 'last_name', 'phone']
    for (const seat of seats) {
      for (const key of forbidden) {
        expect(Object.prototype.hasOwnProperty.call(seat, key), `seat must not have key "${key}"`).toBe(false)
      }
    }
  })
})

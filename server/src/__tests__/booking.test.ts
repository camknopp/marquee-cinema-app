import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import app from '../app.js'
import { supabase } from '../lib/supabase.js'

// ─── Constants ───────────────────────────────────────────────────────────────

const TEST_THEATER = '__TEST_THEATER__'
const TEST_MOVIE   = '__TEST_MOVIE__'
const EMAIL_PREFIX = 'test-booking-'

// ─── Shared test context ─────────────────────────────────────────────────────

interface Ctx {
  showtimeId: string
  seatA:     string   // Test A — single contested seat
  seatB1:    string   // Test B — order-1 exclusive
  seatB2:    string   // Test B — shared / overlap seat
  seatB3:    string   // Test B — order-2 exclusive
  wrongSeat: string   // Test C — belongs to a different screen
}

let ctx: Ctx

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

  // Movie + showtime
  const { data: movie, error: mErr } = await supabase
    .from('movies')
    .insert({ title: TEST_MOVIE, duration_minutes: 120, rating: 'PG' })
    .select('id').single()
  if (mErr) throw mErr

  const start = new Date(Date.now() + 24 * 3600 * 1000)
  const end   = new Date(start.getTime() + 2 * 3600 * 1000)
  const { data: showtime, error: stErr } = await supabase.from('showtimes').insert({
    movie_id: movie!.id, screen_id: s1.data!.id,
    start_time: start.toISOString(), end_time: end.toISOString(), base_price: 12.99,
  }).select('id').single()
  if (stErr) throw stErr

  const find = (row: string, num: number) =>
    seatRows!.find(s => s.row_label === row && s.seat_number === num)!.id

  ctx = {
    showtimeId: showtime!.id,
    seatA:     find('A', 1),
    seatB1:    find('B', 1),
    seatB2:    find('B', 2),
    seatB3:    find('B', 3),
    wrongSeat: seatRows!.find(s => s.row_label === 'C')!.id,
  }
})

afterAll(cleanupTestData)

// ─── Test A ───────────────────────────────────────────────────────────────────

describe('Test A: 50 parallel requests for one seat', () => {
  it('results in exactly 1 success (201) and 49 conflicts (409)', async () => {
    const responses = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        request(app)
          .post('/api/bookings')
          .send({ showtimeId: ctx.showtimeId, seatIds: [ctx.seatA], customer: customer(`a-${i}`) })
      )
    )

    const statuses = responses.map(r => r.status)
    expect(statuses.filter(s => s === 201), '201 count').toHaveLength(1)
    expect(statuses.filter(s => s === 409), '409 count').toHaveLength(49)
  })
})

// ─── Test B ───────────────────────────────────────────────────────────────────

describe('Test B: overlapping multi-seat orders', () => {
  it('one order fails completely — no partial booking in the DB', async () => {
    const emailA = `${EMAIL_PREFIX}b-order1@example.com`
    const emailB = `${EMAIL_PREFIX}b-order2@example.com`

    // Order 1 wants B1+B2, order 2 wants B2+B3 — B2 is the contested seat
    const [r1, r2] = await Promise.all([
      request(app).post('/api/bookings').send({
        showtimeId: ctx.showtimeId, seatIds: [ctx.seatB1, ctx.seatB2],
        customer: { firstName: 'Order', lastName: 'One', email: emailA },
      }),
      request(app).post('/api/bookings').send({
        showtimeId: ctx.showtimeId, seatIds: [ctx.seatB2, ctx.seatB3],
        customer: { firstName: 'Order', lastName: 'Two', email: emailB },
      }),
    ])

    expect([r1.status, r2.status].sort()).toEqual([201, 409])

    // The failed order must have zero rows in booking_seats — no partial reservation
    const failedEmail = r1.status === 409 ? emailA : emailB
    const { data: failedCustomer } = await supabase
      .from('customers').select('id').eq('email', failedEmail).maybeSingle()

    if (failedCustomer) {
      const { count } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('customer_id', failedCustomer.id)
      expect(count, 'failed order booking count').toBe(0)
    }
    // If the customer record was never created, the booking definitely didn't happen either
  })
})

// ─── Test C ───────────────────────────────────────────────────────────────────

describe('Test C: seat from a different screen', () => {
  it('returns 400 when a seat does not belong to the showtime screen', async () => {
    const r = await request(app).post('/api/bookings').send({
      showtimeId: ctx.showtimeId,
      seatIds: [ctx.wrongSeat],
      customer: customer('c-wrong-screen'),
    })
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(/seat/i)
  })
})

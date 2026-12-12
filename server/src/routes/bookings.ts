import { Router } from 'express'
import { supabase } from '../lib/supabase.js'

const router = Router()

router.post('/', async (req, res) => {
  const { showtimeId, seatIds, customer } = req.body as {
    showtimeId: string
    seatIds: string[]
    customer: { firstName: string; lastName: string; email: string; phone?: string }
  }

  if (!showtimeId || !seatIds?.length || !customer?.email) {
    return res.status(400).json({ error: 'showtimeId, seatIds, and customer.email are required' })
  }

  // 1. Fetch the showtime to get the authoritative base_price (never trust the client for price)
  const { data: showtime, error: stErr } = await supabase
    .from('showtimes')
    .select('base_price')
    .eq('id', showtimeId)
    .single()

  if (stErr || !showtime) return res.status(404).json({ error: 'Showtime not found' })

  // 2. Upsert customer by email
  const { data: cust, error: custErr } = await supabase
    .from('customers')
    .upsert(
      {
        first_name: customer.firstName,
        last_name: customer.lastName,
        email: customer.email,
        phone: customer.phone ?? null,
      },
      { onConflict: 'email' }
    )
    .select('id')
    .single()

  if (custErr || !cust) return res.status(500).json({ error: 'Failed to save customer details' })

  // 3. Call the atomic create_booking Postgres function which locks the showtime
  //    row, verifies seats are available, and inserts booking + booking_seats
  //    in a single transaction.
  const { data: bookingId, error: bookingErr } = await supabase.rpc('create_booking', {
    p_showtime_id: showtimeId,
    p_seat_ids: seatIds,
    p_customer_id: cust.id,
    p_base_price: Number(showtime.base_price),
  })

  if (bookingErr) {
    if (bookingErr.message.includes('SEATS_TAKEN')) {
      return res.status(409).json({ error: 'One or more seats were just taken. Please choose different seats.' })
    }
    if (bookingErr.message.includes('INVALID_SEATS')) {
      return res.status(400).json({ error: 'One or more seats do not belong to this screen.' })
    }
    return res.status(500).json({ error: 'Failed to create booking' })
  }

  res.status(201).json({ bookingId })
})

router.get('/:id', async (req, res) => {
  const [bookingRes, seatsRes] = await Promise.all([
    supabase
      .from('bookings')
      .select('*, customer:customers(*), showtime:showtimes(*, screen:screens(*, theater:theaters(*)), movie:movies(*))')
      .eq('id', req.params.id)
      .single(),
    supabase
      .from('booking_seats')
      .select('*, seat:seats(*)')
      .eq('booking_id', req.params.id),
  ])

  if (bookingRes.error) return res.status(404).json({ error: 'Booking not found' })

  res.json({ ...bookingRes.data, seats: seatsRes.data ?? [] })
})

export default router

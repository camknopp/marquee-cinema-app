import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { cache } from '../middleware/cache.js'

const router = Router()

router.get('/:id', cache(300), async (req, res) => {
  const { data, error } = await supabase
    .from('showtimes')
    .select('*, screen:screens(*, theater:theaters(*)), movie:movies(*)')
    .eq('id', req.params.id)
    .single()
  if (error) return res.status(404).json({ error: 'Showtime not found' })
  res.json(data)
})

router.get('/:id/seats', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next() }, async (req, res) => {
  const showtimeId = req.params.id

  const { data: showtime, error: stErr } = await supabase
    .from('showtimes')
    .select('screen_id')
    .eq('id', showtimeId)
    .single()

  if (stErr || !showtime) return res.status(404).json({ error: 'Showtime not found' })

  const [seatsRes, bookedRes] = await Promise.all([
    supabase
      .from('seats')
      .select('*')
      .eq('screen_id', showtime.screen_id)
      .order('row_label')
      .order('seat_number'),
    supabase
      .from('booked_seats_per_showtime')
      .select('seat_id')
      .eq('showtime_id', showtimeId),
  ])

  if (seatsRes.error) return res.status(500).json({ error: seatsRes.error.message })

  const bookedIds = new Set((bookedRes.data ?? []).map((r: { seat_id: string }) => r.seat_id))
  const seats = (seatsRes.data ?? []).map(seat => ({ ...seat, is_booked: bookedIds.has(seat.id) }))

  res.json(seats)
})

export default router

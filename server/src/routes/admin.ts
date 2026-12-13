import { Router } from 'express'
import { supabase } from '../lib/supabase.js'

const router = Router()

router.get('/theaters', async (_req, res) => {
  const { data, error } = await supabase.from('theaters').select('*').order('name')
  if (error) return res.status(500).json({ error: 'Failed to fetch theaters' })
  res.json(data)
})

router.get('/theaters/:id/screens', async (req, res) => {
  const { data, error } = await supabase
    .from('screens')
    .select('*')
    .eq('theater_id', req.params.id)
    .order('name')
  if (error) return res.status(500).json({ error: 'Failed to fetch screens' })
  res.json(data)
})

router.get('/screens/:id/showtimes', async (req, res) => {
  const { data, error } = await supabase
    .from('showtimes')
    .select('id, start_time, end_time, movie:movies(title)')
    .eq('screen_id', req.params.id)
    .order('start_time')
  if (error) return res.status(500).json({ error: 'Failed to fetch showtimes' })
  res.json(data)
})

router.post('/movies', async (req, res) => {
  const { title, description, duration_minutes, rating, genre, poster_url } = req.body as {
    title: string
    description?: string
    duration_minutes: number
    rating?: string
    genre?: string
    poster_url?: string
  }

  if (!title?.trim()) return res.status(400).json({ error: 'title is required' })
  if (!Number.isInteger(Number(duration_minutes)) || Number(duration_minutes) <= 0)
    return res.status(400).json({ error: 'duration_minutes must be a positive integer' })

  const { data, error } = await supabase
    .from('movies')
    .insert({
      title: title.trim(),
      description: description ?? null,
      duration_minutes: Number(duration_minutes),
      rating: rating ?? null,
      genre: genre ?? null,
      poster_url: poster_url ?? null,
    })
    .select('id')
    .single()

  if (error) return res.status(500).json({ error: 'Failed to create movie' })
  res.status(201).json({ id: data.id })
})

router.post('/showtimes', async (req, res) => {
  const { movie_id, screen_id, start_time, end_time, base_price } = req.body as {
    movie_id: string
    screen_id: string
    start_time: string
    end_time: string
    base_price: number
  }

  if (!movie_id || !screen_id || !start_time || !end_time || base_price == null)
    return res.status(400).json({ error: 'movie_id, screen_id, start_time, end_time, and base_price are required' })

  const start = new Date(start_time)
  const end = new Date(end_time)
  if (isNaN(start.getTime()) || isNaN(end.getTime()))
    return res.status(400).json({ error: 'start_time and end_time must be valid ISO date strings' })
  if (end <= start)
    return res.status(400).json({ error: 'end_time must be after start_time' })
  if (Number(base_price) <= 0)
    return res.status(400).json({ error: 'base_price must be a positive number' })

  const { data, error } = await supabase
    .from('showtimes')
    .insert({ movie_id, screen_id, start_time, end_time, base_price: Number(base_price) })
    .select('id')
    .single()

  if (error) return res.status(500).json({ error: 'Failed to create showtime' })
  res.status(201).json({ id: data.id })
})

export default router

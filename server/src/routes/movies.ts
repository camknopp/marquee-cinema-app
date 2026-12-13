import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { cache } from '../middleware/cache.js'

const router = Router()

router.get('/', cache(300), async (_req, res) => {
  const { data, error } = await supabase.from('movies').select('*').order('title')
  if (error) return res.status(500).json({ error: error.message })
  res.json(data)
})

router.get('/:id', cache(300), async (req, res) => {
  const { data, error } = await supabase
    .from('movies')
    .select('*')
    .eq('id', req.params.id)
    .single()
  if (error) return res.status(404).json({ error: 'Movie not found' })
  res.json(data)
})

router.get('/:id/showtimes', cache(60), async (req, res) => {
  const { data, error } = await supabase
    .from('showtimes')
    .select('*, screen:screens(*, theater:theaters(*))')
    .eq('movie_id', req.params.id)
    .gte('start_time', new Date().toISOString())
    .order('start_time')
  if (error) return res.status(500).json({ error: error.message })
  res.json(data)
})

export default router

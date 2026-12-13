import type { Request, Response, NextFunction } from 'express'
import { supabase } from '../lib/supabase.js'

export async function supabaseAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers['authorization'] ?? ''
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  const { data: { user }, error } = await supabase.auth.getUser(header.slice(7))
  if (error || !user) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
}

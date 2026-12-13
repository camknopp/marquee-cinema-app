import { Request, Response, NextFunction } from 'express'
import { timingSafeEqual } from 'crypto'

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.ADMIN_SECRET
  if (!secret) {
    return res.status(500).json({ error: 'ADMIN_SECRET is not configured' })
  }

  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''

  let authorized = false
  try {
    authorized =
      token.length === secret.length &&
      timingSafeEqual(Buffer.from(token), Buffer.from(secret))
  } catch {
    authorized = false
  }

  if (!authorized) return res.status(401).json({ error: 'Unauthorized' })
  next()
}

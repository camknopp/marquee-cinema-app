import type { Request, Response, NextFunction } from 'express'

interface Entry {
  body: unknown
  expiresAt: number
}

const store = new Map<string, Entry>()

export function clearCache() { store.clear() }

export function cache(ttlSeconds: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.originalUrl
    const hit = store.get(key)
    if (hit && hit.expiresAt > Date.now()) {
      res.setHeader('X-Cache', 'HIT')
      return res.json(hit.body)
    }

    res.setHeader('X-Cache', 'MISS')
    res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}`)

    const originalJson = res.json.bind(res)
    res.json = (body: unknown) => {
      if (res.statusCode === 200) {
        store.set(key, { body, expiresAt: Date.now() + ttlSeconds * 1000 })
      }
      return originalJson(body)
    }

    next()
  }
}

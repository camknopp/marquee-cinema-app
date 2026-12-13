import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import request from 'supertest'
import express from 'express'
import { cache, clearCache } from '../middleware/cache.js'

// Build a lightweight Express app with no database dependency.
// callCount lets tests verify whether the real handler ran or was skipped.
function makeApp(ttl: number) {
  const app = express()
  let callCount = 0

  app.get('/data', cache(ttl), (_req, res) => {
    callCount++
    res.json({ n: callCount })
  })

  app.get('/error', cache(ttl), (_req, res) => {
    res.status(500).json({ error: 'boom' })
  })

  app.get('/a', cache(ttl), (_req, res) => res.json({ path: 'a' }))
  app.get('/b', cache(ttl), (_req, res) => res.json({ path: 'b' }))

  return { app, callCount: () => callCount }
}

describe('Test K: response cache middleware', () => {
  beforeEach(() => clearCache())
  afterEach(() => vi.useRealTimers())

  it('skips the handler on the second request — serves cached body', async () => {
    const { app, callCount } = makeApp(60)

    const r1 = await request(app).get('/data')
    const r2 = await request(app).get('/data')

    expect(r1.status).toBe(200)
    expect(r2.body).toEqual(r1.body)
    expect(callCount()).toBe(1)
  })

  it('sets X-Cache: MISS on first request, HIT on subsequent ones', async () => {
    const { app } = makeApp(60)

    const r1 = await request(app).get('/data')
    const r2 = await request(app).get('/data')

    expect(r1.headers['x-cache']).toBe('MISS')
    expect(r2.headers['x-cache']).toBe('HIT')
  })

  it('sets Cache-Control: public, max-age=N on cache misses', async () => {
    const { app } = makeApp(300)
    const r = await request(app).get('/data')
    expect(r.headers['cache-control']).toBe('public, max-age=300')
  })

  it('does not cache non-200 responses', async () => {
    const { app } = makeApp(60)

    const r1 = await request(app).get('/error')
    const r2 = await request(app).get('/error')

    expect(r1.headers['x-cache']).toBe('MISS')
    expect(r2.headers['x-cache']).toBe('MISS')
  })

  it('caches each URL path independently', async () => {
    const { app } = makeApp(60)

    const [ra, rb] = await Promise.all([
      request(app).get('/a'),
      request(app).get('/b'),
    ])

    expect(ra.body).toEqual({ path: 'a' })
    expect(rb.body).toEqual({ path: 'b' })

    const [ra2, rb2] = await Promise.all([
      request(app).get('/a'),
      request(app).get('/b'),
    ])

    expect(ra2.headers['x-cache']).toBe('HIT')
    expect(rb2.headers['x-cache']).toBe('HIT')
    expect(ra2.body).toEqual({ path: 'a' })
    expect(rb2.body).toEqual({ path: 'b' })
  })

  it('expires entries after the TTL and re-fetches from the handler', async () => {
    vi.useFakeTimers()
    const { app, callCount } = makeApp(10)

    await request(app).get('/data') // MISS — handler call #1
    await request(app).get('/data') // HIT  — handler not called

    vi.advanceTimersByTime(11_000)   // jump past the 10 s TTL

    const r = await request(app).get('/data') // MISS again — handler call #2
    expect(r.headers['x-cache']).toBe('MISS')
    expect(callCount()).toBe(2)
  })
})

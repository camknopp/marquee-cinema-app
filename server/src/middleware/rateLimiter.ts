import rateLimit from 'express-rate-limit'

const isTest = () => process.env.NODE_ENV === 'test'

// Applied to all routes — basic protection against scanners and scrapers
export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,   // 1 minute
  max: 200,
  skip: isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
})

// Applied only to POST /api/bookings — tighter limit to slow brute-force seat racing
export const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 20,
  skip: isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many booking attempts. Please wait before trying again.' },
})

// Factory used by tests to create a limiter with a custom max without
// the skip-in-test behaviour, so the rate limit logic can actually be exercised.
export function createBookingLimiter(max: number) {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many booking attempts. Please wait before trying again.' },
  })
}

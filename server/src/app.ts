import express from 'express'
import cors from 'cors'
import moviesRouter from './routes/movies.js'
import showtimesRouter from './routes/showtimes.js'
import bookingsRouter from './routes/bookings.js'
import adminRouter from './routes/admin.js'
import { adminAuth } from './middleware/adminAuth.js'

const app = express()

app.use(cors({ origin: process.env.CLIENT_URL ?? 'http://localhost:5173' }))
app.use(express.json())

app.use('/api/movies', moviesRouter)
app.use('/api/showtimes', showtimesRouter)
app.use('/api/bookings', bookingsRouter)
app.use('/api/admin', adminAuth, adminRouter)

app.get('/api/health', (_req, res) => res.json({ ok: true }))

export default app

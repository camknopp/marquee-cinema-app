import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import moviesRouter from './routes/movies.js'
import showtimesRouter from './routes/showtimes.js'
import bookingsRouter from './routes/bookings.js'

const app = express()
const port = process.env.PORT ?? 3001

app.use(cors({ origin: process.env.CLIENT_URL ?? 'http://localhost:5173' }))
app.use(express.json())

app.use('/api/movies', moviesRouter)
app.use('/api/showtimes', showtimesRouter)
app.use('/api/bookings', bookingsRouter)

app.get('/api/health', (_req, res) => res.json({ ok: true }))

app.listen(port, () => {
  console.log(`Marquee Cinema API running on http://localhost:${port}`)
})

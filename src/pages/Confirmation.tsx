import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../lib/api'

export default function Confirmation() {
  const { bookingId } = useParams<{ bookingId: string }>()
  const [booking, setBooking] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!bookingId) return
    api.bookings.get(bookingId)
      .then(setBooking)
      .finally(() => setLoading(false))
  }, [bookingId])

  if (loading) return <div className="page-loading">Loading…</div>
  if (!booking) return <div className="page-loading">Booking not found.</div>

  const { showtime, customer, seats } = booking
  const seatLabels = (seats as any[])
    .map((bs: any) => `${bs.seat.row_label}${bs.seat.seat_number}`)
    .sort()
    .join(', ')

  return (
    <main className="confirmation-page">
      <div className="confirmation-icon">✓</div>
      <h1>Booking Confirmed</h1>
      <p className="confirmation-sub">Confirmation sent to {customer.email}</p>

      <div className="confirmation-card">
        <div className="conf-row">
          <span>Booking Ref</span>
          <strong className="booking-ref">{booking.id.slice(0, 8).toUpperCase()}</strong>
        </div>
        <div className="conf-row">
          <span>Movie</span>
          <strong>{showtime.movie.title}</strong>
        </div>
        <div className="conf-row">
          <span>Theater</span>
          <strong>{showtime.screen.theater.name}</strong>
        </div>
        <div className="conf-row">
          <span>Screen</span>
          <strong>{showtime.screen.name} · {showtime.screen.screen_type.toUpperCase()}</strong>
        </div>
        <div className="conf-row">
          <span>Date & Time</span>
          <strong>
            {new Date(showtime.start_time).toLocaleString('en-US', {
              weekday: 'long', month: 'long', day: 'numeric',
              hour: 'numeric', minute: '2-digit',
            })}
          </strong>
        </div>
        <div className="conf-row">
          <span>Seats</span>
          <strong>{seatLabels}</strong>
        </div>
        <div className="conf-row conf-total">
          <span>Total Paid</span>
          <strong>${Number(booking.total_price).toFixed(2)}</strong>
        </div>
      </div>

      <Link to="/" className="btn-tickets btn-back-to-movies">
        Back to Movies
      </Link>
    </main>
  )
}

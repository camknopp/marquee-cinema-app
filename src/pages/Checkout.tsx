import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useSeatHolds } from '../lib/useSeatHolds'

const CHECKOUT_TIMEOUT = 1 * 60

export default function Checkout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { showtimeId, selectedSeatIds } = (location.state ?? {}) as {
    showtimeId?: string
    selectedSeatIds?: string[]
  }

  const [showtime, setShowtime] = useState<any>(null)
  const [seats, setSeats] = useState<any[]>([])
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState(CHECKOUT_TIMEOUT)
  const confirmedRef = useRef(false)

  useSeatHolds(showtimeId, selectedSeatIds ?? [])

  useEffect(() => {
    if (!showtimeId || !selectedSeatIds?.length) { navigate('/'); return }
    Promise.all([
      api.showtimes.get(showtimeId),
      api.showtimes.seats(showtimeId).then(all => all.filter((s: any) => selectedSeatIds.includes(s.id))),
    ]).then(([st, s]) => { setShowtime(st); setSeats(s) })
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(interval)
          if (!confirmedRef.current) navigate(-1)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  async function handleConfirm() {
    if (!showtime || !form.firstName || !form.lastName || !form.email) return
    setSubmitting(true)
    setError(null)
    try {
      const { bookingId } = await api.bookings.create({
        showtimeId: showtimeId!,
        seatIds: selectedSeatIds!,
        customer: {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone || undefined,
        },
      })
      confirmedRef.current = true
      navigate(`/booking/${bookingId}`)
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  const minutes = Math.floor(timeLeft / 60)
  const seconds = timeLeft % 60
  const timerLabel = `${minutes}:${String(seconds).padStart(2, '0')}`
  const timerUrgent = timeLeft <= 60

  if (!showtime) return <div className="page-loading">Loading...</div>

  const total = seats.length * Number(showtime.base_price)
  const { movie, screen } = showtime
  const canSubmit = form.firstName && form.lastName && form.email

  return (
    <main className="checkout-page">
      <button className="back-link" onClick={() => navigate(-1)}>← Back</button>
      <div className={`checkout-timer${timerUrgent ? ' checkout-timer--urgent' : ''}`}>
        <span className="checkout-timer__icon">⏱</span>
        <span>Seats held for <strong>{timerLabel}</strong></span>
      </div>
      <h1>Review & Confirm</h1>

      <div className="checkout-layout">
        <div className="order-summary">
          <h2>Order Summary</h2>
          <div className="summary-movie">
            <strong>{movie.title}</strong>
            <p>{screen.theater.name}</p>
            <p>{screen.name} · {screen.screen_type.toUpperCase()}</p>
            <p>
              {new Date(showtime.start_time).toLocaleString('en-US', {
                weekday: 'long', month: 'long', day: 'numeric',
                hour: 'numeric', minute: '2-digit',
              })}
            </p>
          </div>
          <div className="summary-seats">
            {[...seats]
              .sort((a, b) => a.row_label.localeCompare(b.row_label) || a.seat_number - b.seat_number)
              .map(seat => (
                <div className="summary-seat-row" key={seat.id}>
                  <span>Seat {seat.row_label}{seat.seat_number} <span className="seat-type-tag">({seat.seat_type})</span></span>
                  <span>${Number(showtime.base_price).toFixed(2)}</span>
                </div>
              ))}
            <div className="summary-total">
              <strong>Total</strong>
              <strong>${total.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        <div className="guest-form">
          <h2>Your Details</h2>
          <div className="form-row">
            <label>
              First name <span className="required">*</span>
              <input value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} placeholder="Jane" />
            </label>
            <label>
              Last name <span className="required">*</span>
              <input value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} placeholder="Smith" />
            </label>
          </div>
          <label>
            Email <span className="required">*</span>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@example.com" />
          </label>
          <label>
            Phone <span className="optional">(optional)</span>
            <input type="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="(555) 000-0000" />
          </label>

          {error && <p className="form-error">{error}</p>}

          <button
            className="btn-tickets btn-confirm"
            onClick={handleConfirm}
            disabled={submitting || !canSubmit}
          >
            {submitting ? 'Confirming…' : `Confirm Booking · $${total.toFixed(2)}`}
          </button>
        </div>
      </div>
    </main>
  )
}

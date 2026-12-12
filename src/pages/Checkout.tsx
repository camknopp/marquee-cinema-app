import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'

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

  useEffect(() => {
    if (!showtimeId || !selectedSeatIds?.length) { navigate('/'); return }
    Promise.all([
      api.showtimes.get(showtimeId),
      // Filter the seat list down to just the selected ones
      api.showtimes.seats(showtimeId).then(all => all.filter((s: any) => selectedSeatIds.includes(s.id))),
    ]).then(([st, s]) => { setShowtime(st); setSeats(s) })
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
      navigate(`/booking/${bookingId}`)
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  if (!showtime) return <div className="page-loading">Loading...</div>

  const total = seats.length * Number(showtime.base_price)
  const { movie, screen } = showtime
  const canSubmit = form.firstName && form.lastName && form.email

  return (
    <main className="checkout-page">
      <button className="back-link" onClick={() => navigate(-1)}>← Back</button>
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

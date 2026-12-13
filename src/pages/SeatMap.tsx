import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useSeatHolds } from '../lib/useSeatHolds'

export default function SeatMap() {
  const { showtimeId } = useParams<{ showtimeId: string }>()
  const navigate = useNavigate()
  const heldByOthers = useSeatHolds(showtimeId)

  const [showtime, setShowtime] = useState<any>(null)
  const [seats, setSeats] = useState<any[]>([])
  const [selectedSeatIds, setSelectedSeatIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const prevHeldRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!showtimeId) return
    Promise.all([api.showtimes.get(showtimeId), api.showtimes.seats(showtimeId)])
      .then(([st, s]) => { setShowtime(st); setSeats(s) })
      .finally(() => setLoading(false))
  }, [showtimeId])

  // Re-fetch seats whenever previously-held seats are released so the DB's
  // is_booked state (set by a completed booking) is reflected immediately.
  useEffect(() => {
    if (!showtimeId) return
    const prevHeld = prevHeldRef.current
    const anyReleased = [...prevHeld].some(id => !heldByOthers.has(id))
    if (anyReleased) {
      api.showtimes.seats(showtimeId).then(setSeats)
    }
    prevHeldRef.current = new Set(heldByOthers)
  }, [heldByOthers])

  function toggleSeat(seat: any) {
    if (seat.is_booked || heldByOthers.has(seat.id)) return
    setSelectedSeatIds(prev => {
      const next = new Set(prev)
      next.has(seat.id) ? next.delete(seat.id) : next.add(seat.id)
      return next
    })
  }

  const rows = seats.reduce<Record<string, any[]>>((acc, seat) => {
    if (!acc[seat.row_label]) acc[seat.row_label] = []
    acc[seat.row_label].push(seat)
    return acc
  }, {})

  const total = selectedSeatIds.size * (showtime ? Number(showtime.base_price) : 0)

  if (loading) return <div className="page-loading">Loading...</div>
  if (!showtime) return <div className="page-loading">Showtime not found.</div>

  const { movie, screen } = showtime

  return (
    <main className="seat-map-page">
      <div className="seat-map-header">
        <button className="back-link" onClick={() => navigate(-1)}>← Back</button>
        <div>
          <h1>{movie.title}</h1>
          <p className="movie-meta">
            {screen.theater.name} · {screen.name} · {screen.screen_type.toUpperCase()} ·{' '}
            {new Date(showtime.start_time).toLocaleString('en-US', {
              weekday: 'short', month: 'short', day: 'numeric',
              hour: 'numeric', minute: '2-digit',
            })}
          </p>
        </div>
      </div>

      <div className="screen-wrap">
        <div className="screen-label">SCREEN</div>
        <div className="screen-curve" />
      </div>

      <div className="seat-grid">
        {Object.entries(rows).map(([rowLabel, rowSeats]) => (
          <div className="seat-row" key={rowLabel}>
            <span className="row-label">{rowLabel}</span>
            <div className="seats">
              {rowSeats.map(seat => {
                const isHeld = heldByOthers.has(seat.id)
                return (
                  <button
                    key={seat.id}
                    className={`seat seat-${seat.seat_type}${seat.is_booked ? ' booked' : ''}${isHeld ? ' held' : ''}${selectedSeatIds.has(seat.id) ? ' selected' : ''}`}
                    onClick={() => toggleSeat(seat)}
                    disabled={seat.is_booked || isHeld}
                    title={`${rowLabel}${seat.seat_number} — ${seat.seat_type}${isHeld ? ' (being checked out)' : ''}`}
                  />
                )
              })}
            </div>
            <span className="row-label">{rowLabel}</span>
          </div>
        ))}
      </div>

      <div className="seat-legend">
        <span className="legend-item"><span className="seat seat-standard legend-swatch" /> Standard</span>
        <span className="legend-item"><span className="seat seat-premium legend-swatch" /> Premium</span>
        <span className="legend-item"><span className="seat seat-accessible legend-swatch" /> Accessible</span>
        <span className="legend-item"><span className="seat booked legend-swatch" /> Taken</span>
        <span className="legend-item"><span className="seat held legend-swatch" /> Being checked out</span>
        <span className="legend-item"><span className="seat selected legend-swatch" /> Selected</span>
      </div>

      {selectedSeatIds.size > 0 && (
        <div className="seat-footer">
          <span>{selectedSeatIds.size} seat{selectedSeatIds.size !== 1 ? 's' : ''} · ${total.toFixed(2)}</span>
          <button
            className="btn-tickets"
            onClick={() => navigate('/checkout', { state: { showtimeId, selectedSeatIds: [...selectedSeatIds] } })}
          >
            Continue
          </button>
        </div>
      )}
    </main>
  )
}

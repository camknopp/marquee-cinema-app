import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'

function toDateKey(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export default function ShowtimeSelection() {
  const { movieId } = useParams<{ movieId: string }>()
  const navigate = useNavigate()

  const [movie, setMovie] = useState<any>(null)
  const [showtimes, setShowtimes] = useState<any[]>([])
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedCity, setSelectedCity] = useState<string>('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!movieId) return
    Promise.all([api.movies.get(movieId), api.movies.showtimes(movieId)])
      .then(([mov, sts]) => {
        setMovie(mov)
        setShowtimes(sts)
        if (sts.length > 0) setSelectedDate(toDateKey(sts[0].start_time))
      })
      .finally(() => setLoading(false))
  }, [movieId])

  const availableDates = [...new Set(showtimes.map(st => toDateKey(st.start_time)))]
  const availableCities = [...new Set(showtimes.map(st => st.screen.theater.city as string))].sort()

  const filtered = showtimes.filter(st =>
    toDateKey(st.start_time) === selectedDate &&
    (selectedCity === '' || st.screen.theater.city === selectedCity)
  )

  const byTheater = filtered.reduce<Record<string, any[]>>((acc, st) => {
    const tid = st.screen.theater_id
    if (!acc[tid]) acc[tid] = []
    acc[tid].push(st)
    return acc
  }, {})

  if (loading) return <div className="page-loading">Loading...</div>
  if (!movie) return <div className="page-loading">Movie not found.</div>

  return (
    <main className="showtime-page">
      <div className="showtime-header">
        <Link to="/" className="back-link">← Now Playing</Link>
        <div className="showtime-movie-info">
          {movie.poster_url && (
            <img src={movie.poster_url} alt={movie.title} className="showtime-poster" />
          )}
          <div>
            <h1>{movie.title}</h1>
            <p className="movie-meta">
              {[movie.rating, movie.duration_minutes ? `${movie.duration_minutes} min` : null, movie.genre]
                .filter(Boolean).join(' · ')}
            </p>
            {movie.description && <p className="showtime-description">{movie.description}</p>}
          </div>
        </div>
      </div>

      {availableDates.length === 0 ? (
        <p className="no-showtimes">No upcoming showtimes available for this movie.</p>
      ) : (
        <>
          <div className="date-tabs">
            {availableDates.map(date => (
              <button
                key={date}
                className={`date-tab${selectedDate === date ? ' active' : ''}`}
                onClick={() => setSelectedDate(date)}
              >
                {date}
              </button>
            ))}
          </div>

          <div className="date-tabs" style={{ marginBottom: 8 }}>
            <button
              className={`date-tab${selectedCity === '' ? ' active' : ''}`}
              onClick={() => setSelectedCity('')}
            >
              All Locations
            </button>
            {availableCities.map(city => (
              <button
                key={city}
                className={`date-tab${selectedCity === city ? ' active' : ''}`}
                onClick={() => setSelectedCity(city)}
              >
                {city}
              </button>
            ))}
          </div>

          {Object.entries(byTheater).map(([, stList]) => {
            const theater = stList[0].screen.theater
            return (
              <div className="theater-showtimes" key={theater.id}>
                <h2 className="theater-name">{theater.name}</h2>
                <p className="theater-address">{theater.address}, {theater.city}, {theater.state}</p>
                <div className="showtime-buttons">
                  {stList.map(st => (
                    <button
                      key={st.id}
                      className="showtime-btn"
                      onClick={() => navigate(`/showtime/${st.id}/seats`)}
                    >
                      <span className="showtime-time">{formatTime(st.start_time)}</span>
                      <span className="showtime-screen-type">{st.screen.screen_type.toUpperCase()}</span>
                      <span className="showtime-price">${Number(st.base_price).toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </>
      )}
    </main>
  )
}

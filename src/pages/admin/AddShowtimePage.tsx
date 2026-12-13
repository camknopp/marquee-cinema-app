import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../lib/adminApi'
import { api } from '../../lib/api'

// ── Shared dark-theme style tokens ───────────────────────────────────────────
const s = {
  label:  { display: 'block', fontSize: 13, fontWeight: 600, color: '#999', marginBottom: 5 } as React.CSSProperties,
  input:  { width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #333', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', background: '#262626', color: '#e5e5e5' } as React.CSSProperties,
  field:  { marginBottom: '1.1rem' } as React.CSSProperties,
  btn:    { padding: '0.6rem 1.4rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer' } as React.CSSProperties,
  btnAlt: { padding: '0.6rem 1.4rem', background: '#262626', color: '#e5e5e5', border: '1px solid #333', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' } as React.CSSProperties,
}

function toLocalDatetimeValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function AddShowtimePage() {
  const [theaters, setTheaters] = useState<any[]>([])
  const [screens, setScreens] = useState<any[]>([])
  const [movies, setMovies] = useState<any[]>([])

  const [theaterId, setTheaterId] = useState('')
  const [screenId, setScreenId] = useState('')
  const [movieId, setMovieId] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [basePrice, setBasePrice] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  useEffect(() => {
    adminApi.get<any[]>('/api/admin/theaters').then(setTheaters).catch(() => {})
    api.movies.list().then(setMovies).catch(() => {})
  }, [])

  useEffect(() => {
    if (!theaterId) { setScreens([]); setScreenId(''); return }
    adminApi.get<any[]>(`/api/admin/theaters/${theaterId}/screens`).then(rows => {
      setScreens(rows)
      setScreenId('')
    }).catch(() => {})
  }, [theaterId])

  // Auto-fill end_time based on selected movie's duration
  useEffect(() => {
    if (!startTime || !movieId) return
    const movie = movies.find(m => m.id === movieId)
    if (!movie) return
    const start = new Date(startTime)
    if (isNaN(start.getTime())) return
    setEndTime(toLocalDatetimeValue(new Date(start.getTime() + movie.duration_minutes * 60_000)))
  }, [startTime, movieId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { id } = await adminApi.post<{ id: string }>('/api/admin/showtimes', {
        movie_id: movieId,
        screen_id: screenId,
        start_time: new Date(startTime).toISOString(),
        end_time: new Date(endTime).toISOString(),
        base_price: Number(basePrice),
      })
      setCreatedId(id)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setTheaterId(''); setScreenId(''); setMovieId('')
    setStartTime(''); setEndTime(''); setBasePrice('')
    setCreatedId(null); setError(null)
  }

  if (createdId) {
    return (
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
        <h1 style={{ marginTop: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Showtime scheduled</h1>
        <p style={{ color: '#999' }}>
          Created with ID: <code style={{ background: '#262626', padding: '2px 6px', borderRadius: 4, color: '#e5e5e5' }}>{createdId}</code>
        </p>
        <div style={{ marginTop: '1.5rem', display: 'flex', gap: 8 }}>
          <button style={s.btn} onClick={reset}>Add another</button>
          <Link to="/admin" style={s.btnAlt}>Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Link to="/admin" style={{ color: '#666', fontSize: 13, textDecoration: 'none' }}>← Dashboard</Link>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Add a Showtime</h1>
      </div>

      <form onSubmit={handleSubmit} style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '1.5rem' }}>
        <div style={s.field}>
          <label style={s.label}>
            Theater *
            <select style={s.input} value={theaterId} onChange={e => setTheaterId(e.target.value)} required>
              <option value="">Select a theater…</option>
              {theaters.map(t => <option key={t.id} value={t.id}>{t.name} — {t.city}, {t.state}</option>)}
            </select>
          </label>
        </div>

        {theaterId && (
          <div style={s.field}>
            <label style={s.label}>
              Screen *
              <select style={s.input} value={screenId} onChange={e => setScreenId(e.target.value)} required>
                <option value="">Select a screen…</option>
                {screens.map(sc => <option key={sc.id} value={sc.id}>{sc.name} ({sc.screen_type.toUpperCase()})</option>)}
              </select>
            </label>
          </div>
        )}

        <div style={s.field}>
          <label style={s.label}>
            Movie *
            <select style={s.input} value={movieId} onChange={e => setMovieId(e.target.value)} required>
              <option value="">Select a movie…</option>
              {movies.map(m => <option key={m.id} value={m.id}>{m.title} ({m.duration_minutes} min)</option>)}
            </select>
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
          <label style={s.label}>
            Start *
            <input style={s.input} type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} required />
          </label>
          <label style={s.label}>
            End *
            <input style={s.input} type="datetime-local" value={endTime} onChange={e => setEndTime(e.target.value)} required />
          </label>
        </div>

        <div style={{ ...s.field, maxWidth: 160 }}>
          <label style={s.label}>
            Base price ($) *
            <input style={s.input} type="number" min={0.01} step={0.01} placeholder="12.99" value={basePrice} onChange={e => setBasePrice(e.target.value)} required />
          </label>
        </div>

        {error && <p style={{ color: '#f87171', fontSize: 13, margin: '0 0 1rem' }}>{error}</p>}

        <button style={s.btn} type="submit" disabled={loading}>{loading ? 'Saving…' : 'Schedule showtime'}</button>
      </form>
    </div>
  )
}

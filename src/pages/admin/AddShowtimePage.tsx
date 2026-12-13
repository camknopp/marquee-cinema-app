import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../lib/adminApi'
import { api } from '../../lib/api'
import WeeklyCalendar from './WeeklyCalendar'
import type { CalendarSelection, ExistingShowtime } from './WeeklyCalendar'

// ── Shared dark-theme style tokens ───────────────────────────────────────────
const s = {
  label:  { display: 'block', fontSize: 13, fontWeight: 600, color: '#999', marginBottom: 5 } as React.CSSProperties,
  input:  { width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #333', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', background: '#262626', color: '#e5e5e5' } as React.CSSProperties,
  field:  { marginBottom: '1.1rem' } as React.CSSProperties,
  btn:    { padding: '0.6rem 1.4rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer' } as React.CSSProperties,
  btnAlt: { padding: '0.6rem 1.4rem', background: '#262626', color: '#e5e5e5', border: '1px solid #333', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' } as React.CSSProperties,
}

function fmtDateTime(d: Date) {
  return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function AddShowtimePage() {
  const [theaters, setTheaters] = useState<any[]>([])
  const [screens,  setScreens]  = useState<any[]>([])
  const [movies,   setMovies]   = useState<any[]>([])

  const [theaterId,       setTheaterId]       = useState('')
  const [screenId,        setScreenId]        = useState('')
  const [movieId,         setMovieId]         = useState('')
  const [basePrice,       setBasePrice]       = useState('')
  const [selection,       setSelection]       = useState<CalendarSelection | null>(null)
  const [screenShowtimes, setScreenShowtimes] = useState<ExistingShowtime[]>([])

  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  useEffect(() => {
    adminApi.get<any[]>('/api/admin/theaters').then(setTheaters).catch(() => {})
    api.movies.list().then(setMovies).catch(() => {})
  }, [])

  useEffect(() => {
    if (!theaterId) { setScreens([]); setScreenId(''); return }
    adminApi.get<any[]>(`/api/admin/theaters/${theaterId}/screens`).then(rows => {
      setScreens(rows); setScreenId('')
    }).catch(() => {})
  }, [theaterId])

  useEffect(() => {
    if (!screenId) { setScreenShowtimes([]); return }
    adminApi.get<ExistingShowtime[]>(`/api/admin/screens/${screenId}/showtimes`)
      .then(setScreenShowtimes)
      .catch(() => {})
  }, [screenId])

  // Clear calendar selection when movie changes
  useEffect(() => { setSelection(null) }, [movieId])

  const selectedMovie = movies.find(m => m.id === movieId) ?? null

  async function handleSubmit() {
    if (!selection || !movieId || !screenId || !basePrice) return
    setError(null)
    setLoading(true)
    try {
      const { id } = await adminApi.post<{ id: string }>('/api/admin/showtimes', {
        movie_id:   movieId,
        screen_id:  screenId,
        start_time: selection.start.toISOString(),
        end_time:   selection.end.toISOString(),
        base_price: Number(basePrice),
      })
      setCreatedId(id)
      // Refresh existing showtimes so the new block shows if the user adds another
      adminApi.get<ExistingShowtime[]>(`/api/admin/screens/${screenId}/showtimes`)
        .then(setScreenShowtimes).catch(() => {})
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setTheaterId(''); setScreenId(''); setMovieId('')
    setBasePrice(''); setSelection(null)
    setCreatedId(null); setError(null)
  }

  if (createdId) {
    return (
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
        <h1 style={{ marginTop: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Showtime scheduled</h1>
        <p style={{ color: '#999' }}>
          Created with ID:{' '}
          <code style={{ background: '#262626', padding: '2px 6px', borderRadius: 4, color: '#e5e5e5' }}>{createdId}</code>
        </p>
        <div style={{ marginTop: '1.5rem', display: 'flex', gap: 8 }}>
          <button style={s.btn} onClick={reset}>Add another</button>
          <Link to="/admin" style={s.btnAlt}>Dashboard</Link>
        </div>
      </div>
    )
  }

  const canSave = !!(selection && movieId && screenId && basePrice)

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Link to="/admin" style={{ color: '#666', fontSize: 13, textDecoration: 'none' }}>← Dashboard</Link>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Add a Showtime</h1>
      </div>

      {/* ── Top selects ── */}
      <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '1.25rem 1.5rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
          <label style={s.label}>
            Theater *
            <select style={s.input} value={theaterId} onChange={e => setTheaterId(e.target.value)}>
              <option value="">Select…</option>
              {theaters.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>

          <label style={s.label}>
            Screen *
            <select style={s.input} value={screenId} onChange={e => setScreenId(e.target.value)} disabled={!theaterId}>
              <option value="">Select…</option>
              {screens.map(sc => <option key={sc.id} value={sc.id}>{sc.name} ({sc.screen_type.toUpperCase()})</option>)}
            </select>
          </label>

          <label style={s.label}>
            Movie *
            <select style={s.input} value={movieId} onChange={e => setMovieId(e.target.value)}>
              <option value="">Select…</option>
              {movies.map(m => <option key={m.id} value={m.id}>{m.title} ({m.duration_minutes} min)</option>)}
            </select>
          </label>

          <label style={s.label}>
            Base price ($) *
            <input style={s.input} type="number" min={0.01} step={0.01} placeholder="12.99"
              value={basePrice} onChange={e => setBasePrice(e.target.value)} />
          </label>
        </div>
      </div>

      {/* ── Calendar ── */}
      <WeeklyCalendar
        movieTitle={selectedMovie?.title ?? ''}
        movieDuration={selectedMovie?.duration_minutes ?? null}
        selected={selection}
        onSelect={setSelection}
        existingShowtimes={screenShowtimes}
      />

      {/* ── Save bar ── */}
      <div style={{ marginTop: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <button
          style={{ ...s.btn, opacity: canSave ? 1 : 0.4, cursor: canSave ? 'pointer' : 'not-allowed', padding: '0.7rem 2rem', fontSize: 15 }}
          disabled={!canSave || loading}
          onClick={handleSubmit}
        >
          {loading ? 'Saving…' : 'Save showtime'}
        </button>

        {selection && (
          <span style={{ fontSize: 13, color: '#888' }}>
            {fmtDateTime(selection.start)} – {fmtDateTime(selection.end)}
          </span>
        )}

        {!selection && (
          <span style={{ fontSize: 13, color: '#555' }}>
            Click a slot on the calendar to set the time
          </span>
        )}
      </div>

      {error && <p style={{ color: '#f87171', fontSize: 13, marginTop: '0.75rem' }}>{error}</p>}
    </div>
  )
}

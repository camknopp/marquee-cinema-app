import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '../../lib/adminApi'

// ── Shared dark-theme style tokens ───────────────────────────────────────────
const s = {
  label:  { display: 'block', fontSize: 13, fontWeight: 600, color: '#999', marginBottom: 5 } as React.CSSProperties,
  input:  { width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #333', borderRadius: 6, fontSize: 14, boxSizing: 'border-box', background: '#262626', color: '#e5e5e5' } as React.CSSProperties,
  field:  { marginBottom: '1.1rem' } as React.CSSProperties,
  btn:    { padding: '0.6rem 1.4rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer' } as React.CSSProperties,
  btnAlt: { padding: '0.6rem 1.4rem', background: '#262626', color: '#e5e5e5', border: '1px solid #333', borderRadius: 6, fontSize: 14, fontWeight: 600, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' } as React.CSSProperties,
}

const EMPTY = { title: '', description: '', duration_minutes: '', rating: '', genre: '', poster_url: '' }

// ── Preview card — mirrors .movie-card markup from MovieGrid ─────────────────
function MovieCardPreview({ title, genre, rating, duration_minutes, poster_url }: {
  title: string; genre: string; rating: string; duration_minutes: string; poster_url: string
}) {
  const meta2 = [rating, duration_minutes ? `${duration_minutes} min` : ''].filter(Boolean).join(' · ')
  return (
    <div className="movie-card" style={{ width: 200, flexShrink: 0, pointerEvents: 'none' }}>
      <div className="movie-poster">
        {poster_url
          ? <img src={poster_url} alt={title || 'Movie poster'} onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
          : <div className="poster-placeholder">{title || 'Title'}</div>
        }
      </div>
      <div className="movie-info">
        <h2>{title || 'Movie Title'}</h2>
        {genre && <p className="movie-meta">{genre}</p>}
        {meta2 && <p className="movie-meta">{meta2}</p>}
        <span className="btn-tickets" style={{ display: 'block', textAlign: 'center', marginTop: 'auto', paddingTop: 10, opacity: 0.4, cursor: 'default' }}>
          Get Tickets
        </span>
      </div>
    </div>
  )
}

export default function AddMoviePage() {
  const [fields, setFields] = useState(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null)

  function set(key: keyof typeof EMPTY) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setFields(prev => ({ ...prev, [key]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { id } = await adminApi.post<{ id: string }>('/api/admin/movies', {
        title: fields.title,
        description: fields.description || undefined,
        duration_minutes: Number(fields.duration_minutes),
        rating: fields.rating || undefined,
        genre: fields.genre || undefined,
        poster_url: fields.poster_url || undefined,
      })
      setCreatedId(id)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (createdId) {
    return (
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
        <h1 style={{ marginTop: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Movie added</h1>
        <p style={{ color: '#999' }}>
          Created with ID: <code style={{ background: '#262626', padding: '2px 6px', borderRadius: 4, color: '#e5e5e5' }}>{createdId}</code>
        </p>
        <div style={{ marginTop: '1.5rem', display: 'flex', gap: 8 }}>
          <button style={s.btn} onClick={() => { setCreatedId(null); setFields(EMPTY) }}>Add another</button>
          <Link to="/admin" style={s.btnAlt}>Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '2.5rem 1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.5rem' }}>
        <Link to="/admin" style={{ color: '#666', fontSize: 13, textDecoration: 'none' }}>← Dashboard</Link>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Add a Movie</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '2rem', alignItems: 'start' }}>
        {/* ── Form ── */}
        <form onSubmit={handleSubmit} style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '1.5rem' }}>
          <div style={s.field}>
            <label style={s.label}>Title *<input style={s.input} value={fields.title} onChange={set('title')} required /></label>
          </div>
          <div style={s.field}>
            <label style={s.label}>
              Description
              <textarea
                style={{ ...s.input, minHeight: 80, resize: 'vertical' } as React.CSSProperties}
                value={fields.description}
                onChange={set('description')}
              />
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
            <label style={s.label}>
              Duration (minutes) *
              <input style={s.input} type="number" min={1} value={fields.duration_minutes} onChange={set('duration_minutes')} required />
            </label>
            <label style={s.label}>
              Rating
              <input style={s.input} placeholder="PG-13" value={fields.rating} onChange={set('rating')} />
            </label>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.1rem' }}>
            <label style={s.label}>
              Genre
              <input style={s.input} placeholder="Action" value={fields.genre} onChange={set('genre')} />
            </label>
            <label style={s.label}>
              Poster URL
              <input style={s.input} type="url" placeholder="https://…" value={fields.poster_url} onChange={set('poster_url')} />
            </label>
          </div>

          {error && <p style={{ color: '#f87171', fontSize: 13, margin: '0 0 1rem' }}>{error}</p>}

          <button style={s.btn} type="submit" disabled={loading}>{loading ? 'Saving…' : 'Create movie'}</button>
        </form>

        {/* ── Live preview ── */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#555', letterSpacing: '1.5px', textTransform: 'uppercase', marginBottom: 10 }}>
            Preview
          </div>
          <MovieCardPreview
            title={fields.title}
            genre={fields.genre}
            rating={fields.rating}
            duration_minutes={fields.duration_minutes}
            poster_url={fields.poster_url}
          />
        </div>
      </div>
    </div>
  )
}

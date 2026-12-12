import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

export default function MovieGrid() {
  const [movies, setMovies] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.movies.list()
      .then(setMovies)
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="page-loading">Loading...</div>

  return (
    <main id="now-playing">
      <h1>Now Playing</h1>
      <div id="movie-grid">
        {movies.map((movie) => (
          <div className="movie-card" key={movie.id}>
            <div className="movie-poster">
              {movie.poster_url
                ? <img src={movie.poster_url} alt={movie.title} />
                : <div className="poster-placeholder">{movie.title}</div>
              }
            </div>
            <div className="movie-info">
              <h2>{movie.title}</h2>
              {movie.genre && <p className="movie-meta">{movie.genre}</p>}
              <p className="movie-meta">
                {movie.rating ? `${movie.rating} · ` : ''}{movie.duration_minutes} min
              </p>
              <Link to={`/movie/${movie.id}`} className="btn-tickets">
                Get Tickets
              </Link>
            </div>
          </div>
        ))}
      </div>
      {movies.length === 0 && (
        <p className="no-showtimes">No movies found. Run the seed SQL in Supabase to add movies.</p>
      )}
    </main>
  )
}

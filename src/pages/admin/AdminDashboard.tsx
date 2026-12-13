import { useNavigate, Link } from 'react-router-dom'

const pageStyle: React.CSSProperties = {
  maxWidth: 640,
  margin: '0 auto',
  padding: '2.5rem 1.5rem',
}

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '2rem',
}

const cardGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '1rem',
}

const cardStyle: React.CSSProperties = {
  display: 'block',
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: 8,
  padding: '1.5rem',
  textDecoration: 'none',
  color: '#e5e5e5',
  boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
}

const logoutBtn: React.CSSProperties = {
  padding: '0.4rem 0.9rem',
  border: '1px solid #333',
  borderRadius: 6,
  background: 'transparent',
  color: '#999',
  fontSize: 13,
  cursor: 'pointer',
}

export default function AdminDashboard() {
  const navigate = useNavigate()

  function logout() {
    localStorage.removeItem('admin_token')
    navigate('/admin/login')
  }

  return (
    <div style={pageStyle}>
      <div style={headerStyle}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#e5e5e5' }}>Admin Dashboard</h1>
        <button style={logoutBtn} onClick={logout}>Log out</button>
      </div>

      <div style={cardGridStyle}>
        <Link to="/admin/movies/new" style={cardStyle}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>🎬</div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Add a Movie</div>
          <div style={{ color: '#888', fontSize: 13, marginTop: 4 }}>
            Create a new movie entry with title, duration, genre, and poster.
          </div>
        </Link>
        <Link to="/admin/showtimes/new" style={cardStyle}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>🗓️</div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Add a Showtime</div>
          <div style={{ color: '#888', fontSize: 13, marginTop: 4 }}>
            Schedule a movie at a specific theater, screen, date, and time.
          </div>
        </Link>
      </div>
    </div>
  )
}

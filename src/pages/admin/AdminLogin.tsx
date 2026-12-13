import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const pageStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 100,
  background: '#0f0f0f',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: 'system-ui, sans-serif',
}

const cardStyle: React.CSSProperties = {
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: 8,
  padding: '2rem',
  width: 320,
  boxShadow: '0 2px 24px rgba(0,0,0,0.6)',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  color: '#999',
  marginBottom: 6,
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.5rem 0.75rem',
  border: '1px solid #333',
  borderRadius: 6,
  fontSize: 14,
  boxSizing: 'border-box',
  background: '#262626',
  color: '#e5e5e5',
}

const btnStyle: React.CSSProperties = {
  width: '100%',
  marginTop: '1rem',
  padding: '0.6rem',
  background: '#2563eb',
  color: '#fff',
  border: 'none',
  borderRadius: 6,
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
}

export default function AdminLogin() {
  const [secret, setSecret] = useState('')
  const navigate = useNavigate()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!secret.trim()) return
    localStorage.setItem('admin_token', secret.trim())
    navigate('/admin')
  }

  return (
    <div style={pageStyle}>
      <div style={cardStyle}>
        <h1 style={{ margin: '0 0 1.5rem', fontSize: 20, fontWeight: 700, color: '#e5e5e5' }}>
          Admin Login
        </h1>
        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>
            Admin secret
            <input
              style={inputStyle}
              type="password"
              value={secret}
              onChange={e => setSecret(e.target.value)}
              autoFocus
            />
          </label>
          <button style={btnStyle} type="submit">Sign in</button>
        </form>
      </div>
    </div>
  )
}

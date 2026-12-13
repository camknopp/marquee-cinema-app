import { Navigate, Outlet } from 'react-router-dom'

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 100,
  background: '#0f0f0f',
  overflowY: 'auto',
  fontFamily: 'system-ui, sans-serif',
  color: '#e5e5e5',
}

export default function AdminRoute() {
  const token = localStorage.getItem('admin_token')
  if (!token) return <Navigate to="/admin/login" replace />
  return (
    <div style={overlayStyle}>
      <Outlet />
    </div>
  )
}

import { supabase } from './supabase'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }
  return res.json()
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession()
  const token = session?.access_token
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error ?? `Request failed: ${res.status}`)
  }
  return res.json()
}

export const api = {
  movies: {
    list: () => get<any[]>('/api/movies'),
    get: (id: string) => get<any>(`/api/movies/${id}`),
    showtimes: (id: string) => get<any[]>(`/api/movies/${id}/showtimes`),
  },
  showtimes: {
    get: (id: string) => get<any>(`/api/showtimes/${id}`),
    seats: (id: string) => get<any[]>(`/api/showtimes/${id}/seats`),
  },
  bookings: {
    create: (body: {
      showtimeId: string
      seatIds: string[]
      customer: { firstName: string; lastName: string; email: string; phone?: string }
    }) => post<{ bookingId: string }>('/api/bookings', body),
    get: (id: string) => get<any>(`/api/bookings/${id}`),
  },
}

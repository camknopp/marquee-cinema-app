const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

function getToken(): string {
  return localStorage.getItem('admin_token') ?? ''
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${getToken()}`,
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    localStorage.removeItem('admin_token')
    throw new Error('Session expired. Please log in again.')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any).error ?? `Request failed: ${res.status}`)
  }
  return res.json()
}

export const adminApi = {
  get<T>(path: string): Promise<T> {
    return fetch(`${BASE}${path}`, { headers: authHeaders() }).then(r => handleResponse<T>(r))
  },
  post<T>(path: string, body: unknown): Promise<T> {
    return fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
    }).then(r => handleResponse<T>(r))
  },
}

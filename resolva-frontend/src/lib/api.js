import { supabase } from './supabase'

const BASE = import.meta.env.VITE_API_URL

async function getToken() {
  const { data } = await supabase.auth.getSession()
  const session = data.session

  if (!session) return null

  const expiresAt = session.expires_at
  const now = Math.floor(Date.now() / 1000)

  if (!expiresAt || expiresAt - now < 60) {
    const { data: refreshed, error } = await supabase.auth.refreshSession()
    if (!error && refreshed?.session) return refreshed.session.access_token
    // Refresh failed — clear local session and redirect
    await supabase.auth.signOut({ scope: 'local' })
    window.location.href = '/login'
    return null
  }

  return session.access_token
}

async function request(method, path, body, isStream = false) {
  const token = await getToken()
  if (token === null) return {}

  const headers = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (isStream) return res

  if (res.status === 401) {
    await supabase.auth.signOut({ scope: 'local' })
    window.location.href = '/login'
    return {}
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
  stream: (path, body) => request('POST', path, body, true),
}

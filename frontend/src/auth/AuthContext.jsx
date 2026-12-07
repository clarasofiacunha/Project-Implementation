import { createContext, useContext, useEffect, useState } from 'react'

const Context = createContext(null)
const key = 'sipias-session'
const api = import.meta.env.VITE_API_URL || ''

function savedSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key))
    if (typeof value?.token === 'string' && typeof value?.user?.nome === 'string'
      && typeof value.user.email === 'string' && typeof value.user.perfil === 'string'
      && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()) return value
    sessionStorage.removeItem(key)
  } catch { /* Storage may be unavailable or contain invalid data. */ }
  return null
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(savedSession)

  useEffect(() => {
    if (!session) return undefined
    const timer = setTimeout(() => {
      sessionStorage.removeItem(key)
      setSession(null)
    }, Math.max(0, session.expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [session])

  async function login(email, password) {
    let response
    try {
      response = await fetch(`${api}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
    } catch { throw new Error('Could not connect to the server.') }
    if (!response.ok) {
      if (response.status === 401) throw new Error('Incorrect email or password.')
      if (response.status === 429) throw new Error('Too many attempts. Try again later.')
      if (response.status === 400) throw new Error('Check your email and password.')
      throw new Error('Could not sign in. Try again.')
    }
    let data
    try { data = await response.json() }
    catch { throw new Error('Unexpected response from the server.') }
    if (typeof data?.token !== 'string' || typeof data.utilizador?.nome !== 'string'
      || typeof data.utilizador.email !== 'string' || typeof data.utilizador.perfil !== 'string'
      || !Number.isFinite(data.expiresIn) || data.expiresIn <= 0) {
      throw new Error('Unexpected response from the server.')
    }
    const next = { token: data.token, user: data.utilizador, expiresAt: Date.now() + data.expiresIn * 1000 }
    sessionStorage.setItem(key, JSON.stringify(next))
    setSession(next)
  }

  async function logout() {
    let response
    try {
      response = await fetch(`${api}/auth/logout`, {
        method: 'POST', headers: { Authorization: `Bearer ${session.token}` },
      })
    } catch { throw new Error('Could not connect to the server to sign out.') }
    if (response.status !== 204 && response.status !== 401) throw new Error('Could not sign out. Try again.')
    sessionStorage.removeItem(key)
    setSession(null)
  }

  return <Context.Provider value={{ user: session?.user ?? null, token: session?.token ?? null, login, logout }}>{children}</Context.Provider>
}

// oxlint-disable-next-line react/only-export-components -- The hook belongs to this provider.
export function useAuth() { return useContext(Context) }

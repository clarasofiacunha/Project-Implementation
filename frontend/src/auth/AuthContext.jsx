import { createContext, useContext, useEffect, useState } from 'react'
import { apiUrl } from '../services/api.js'

const Context = createContext(null)
const key = 'sipias-session'

function savedSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key))
    if (typeof value?.token === 'string' && typeof value?.user?.nome === 'string'
      && typeof value.user.email === 'string' && typeof value.user.perfil === 'string'
      && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()) return value
    sessionStorage.removeItem(key)
  } catch { }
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
      response = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
    } catch { throw new Error('Não foi possível ligar ao servidor.') }
    if (!response.ok) {
      if (response.status === 401) throw new Error('E-mail ou palavra-passe incorretos.')
      if (response.status === 429) throw new Error('Demasiadas tentativas. Tente novamente mais tarde.')
      if (response.status === 400) throw new Error('Verifique o e-mail e a palavra-passe.')
      throw new Error('Não foi possível iniciar sessão. Tente novamente.')
    }
    let data
    try { data = await response.json() }
    catch { throw new Error('Resposta inesperada do servidor.') }
    if (typeof data?.token !== 'string' || typeof data.utilizador?.nome !== 'string'
      || typeof data.utilizador.email !== 'string' || typeof data.utilizador.perfil !== 'string'
      || !Number.isFinite(data.expiresIn) || data.expiresIn <= 0) {
      throw new Error('Resposta inesperada do servidor.')
    }
    const next = { token: data.token, user: data.utilizador, expiresAt: Date.now() + data.expiresIn * 1000 }
    sessionStorage.setItem(key, JSON.stringify(next))
    setSession(next)
  }

  async function logout() {
    let response
    try {
      response = await fetch(`${apiUrl}/auth/logout`, {
        method: 'POST', headers: { Authorization: `Bearer ${session.token}` },
      })
    } catch { throw new Error('Não foi possível ligar ao servidor para terminar sessão.') }
    if (response.status !== 204 && response.status !== 401) throw new Error('Não foi possível terminar sessão. Tente novamente.')
    sessionStorage.removeItem(key)
    setSession(null)
  }

  async function changePassword(currentPassword, newPassword) {
    let response
    try {
      response = await fetch(`${apiUrl}/auth/alterar-palavra-passe`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ palavra_passe_atual: currentPassword, nova_palavra_passe: newPassword }),
      })
    } catch { throw new Error('Não foi possível ligar ao servidor.') }
    if (!response.ok) {
      let data = null
      try { data = await response.json() } catch { /* resposta sem JSON */ }
      if (response.status === 401) throw new Error('A sessão expirou. Inicie sessão novamente.')
      throw new Error(data?.error?.message || 'Não foi possível alterar a palavra-passe. Tente novamente.')
    }
  }

  return <Context.Provider value={{ user: session?.user ?? null, token: session?.token ?? null, login, logout, changePassword }}>{children}</Context.Provider>
}

export function useAuth() { return useContext(Context) }

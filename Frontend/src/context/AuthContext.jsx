import { createContext, useContext, useEffect, useState } from 'react'
import { api, getToken } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken())

  // restore the session if there is a saved token
  useEffect(() => {
    if (!getToken()) return
    api
      .get('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const d = await api.post('/auth/login', { email, password })
    localStorage.setItem('token', d.token)
    setUser(d.user)
    return d.user
  }

  async function register(name, email, password) {
    const d = await api.post('/auth/register', { name, email, password })
    localStorage.setItem('token', d.token)
    setUser(d.user)
    return d.user
  }

  function logout() {
    localStorage.removeItem('token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

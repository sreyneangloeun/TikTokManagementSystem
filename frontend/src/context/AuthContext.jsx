import { createContext, useContext, useEffect, useState } from 'react'
import { api, authToken, clearAuthToken, storeAuthToken } from '../api/client'
import { confirm, fail } from '../utils/format'
const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!authToken())
  const [theme, setTheme] = useState(localStorage.getItem('reellab-theme') || 'dark')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('reellab-theme', theme) }, [theme])
  useEffect(() => {
    const expired = () => { clearAuthToken(); setUser(null); setLoading(false) }
    const crossTabLogout = event => { if (event.key === 'reellab-token' && !event.newValue) expired() }
    window.addEventListener('session-expired', expired)
    window.addEventListener('storage', crossTabLogout)
    if (authToken()) api.get('/auth/me').then(r => setUser(r.data)).catch(() => { clearAuthToken(); setUser(null) }).finally(() => setLoading(false))
    return () => { window.removeEventListener('session-expired', expired); window.removeEventListener('storage', crossTabLogout) }
  }, [])
  const accept = data => { storeAuthToken(data.token); setUser(data.user) }
  const refresh = async () => { const { data } = await api.get('/auth/me'); setUser(data); return data }
  const logout = async () => {
    if (!await confirm('Log out of ReelLab?', 'You can sign in again whenever you like.')) return
    try { await api.post('/auth/logout'); clearAuthToken(); setUser(null) } catch (e) { fail(e) }
  }
  return <AuthContext.Provider value={{ user, loading, accept, refresh, logout, theme, setTheme }}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)

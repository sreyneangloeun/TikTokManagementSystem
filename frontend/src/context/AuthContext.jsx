import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'
import { confirm, fail, toast } from '../utils/format'
const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!sessionStorage.getItem('reellab-token'))
  const [theme, setTheme] = useState(localStorage.getItem('reellab-theme') || 'dark')
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('reellab-theme', theme) }, [theme])
  useEffect(() => {
    const expired = () => { setUser(null); setLoading(false) }
    window.addEventListener('session-expired', expired)
    if (sessionStorage.getItem('reellab-token')) api.get('/auth/me').then(r => setUser(r.data)).catch(() => { sessionStorage.removeItem('reellab-token'); setUser(null) }).finally(() => setLoading(false))
    return () => window.removeEventListener('session-expired', expired)
  }, [])
  const accept = data => { sessionStorage.setItem('reellab-token', data.token); setUser(data.user) }
  const refresh = async () => { const { data } = await api.get('/auth/me'); setUser(data); return data }
  const logout = async () => {
    if (!await confirm('Log out of ReelLab?', 'You can sign in again whenever you like.')) return
    try { await api.post('/auth/logout'); sessionStorage.removeItem('reellab-token'); setUser(null); toast('Signed out') } catch (e) { fail(e) }
  }
  return <AuthContext.Provider value={{ user, loading, accept, refresh, logout, theme, setTheme }}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)

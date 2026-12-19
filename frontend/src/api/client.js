import axios from 'axios'
export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api', timeout: 60000 })
const TOKEN_KEY = 'reellab-token'
export const authToken = () => {
  const persistent = localStorage.getItem(TOKEN_KEY)
  if (persistent) return persistent
  const legacy = sessionStorage.getItem(TOKEN_KEY)
  if (legacy) {
    localStorage.setItem(TOKEN_KEY, legacy)
    sessionStorage.removeItem(TOKEN_KEY)
  }
  return legacy || ''
}
export const storeAuthToken = token => { localStorage.setItem(TOKEN_KEY, token); sessionStorage.removeItem(TOKEN_KEY) }
export const clearAuthToken = () => { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY) }
api.interceptors.request.use(config => {
  const token = authToken()
  if (token && !/^\/auth\/(login|register)$/.test(config.url)) config.headers.Authorization = `Bearer ${token}`
  return config
})
api.interceptors.response.use(r => {
  if (r.config.method === 'get') {
    const path = new URL(r.config.url, 'http://reellab.local').pathname.replace(/^\/api/, '')
    const array = /^\/(users|hashtags|notifications)$/.test(path) || /^\/videos\/\d+\/comments$/.test(path)
    const page = path === '/videos' || /^\/admin\/(users|comments|hashtags|follows)$/.test(path)
    if ((array && !Array.isArray(r.data)) || (page && (!Array.isArray(r.data?.items) || typeof r.data.total !== 'number'))) {
      throw new Error(`Unexpected response from ${path}. Please check the API configuration.`)
    }
  }
  return r
}, error => {
  if (error.response?.status === 401 && !/^\/auth\/(login|register)$/.test(error.config?.url || '')) {
    clearAuthToken()
    window.dispatchEvent(new Event('session-expired'))
  }
  return Promise.reject(error)
})
export const mediaUrl = (id, kind = 'content') => {
  const token = authToken()
  return `${api.defaults.baseURL}/videos/${id}/${kind}${token ? `?access_token=${encodeURIComponent(token)}` : ''}`
}
export const storyMediaUrl = id => `${api.defaults.baseURL}/stories/${id}/content`
export const avatarUrl = id => `${api.defaults.baseURL}/users/${id}/avatar`
export const messageFromError = e => {
  const status = e?.response?.status
  if (status === 502 || status === 503) return 'ReelLab is online, but the API service is temporarily unavailable. Please try again in a moment.'
  if (status === 504) return 'The ReelLab API took too long to respond. Please try again.'
  return e?.response?.data?.message || e?.response?.data?.error || (e?.code === 'ERR_NETWORK' ? 'Cannot reach ReelLab. Check that the backend is running.' : e?.message) || 'Request failed'
}

import { useCallback, useEffect, useState } from 'react'
import { api, messageFromError } from '../api/client'
export function useResource(url, params = {}) {
  const key = JSON.stringify(params)
  const [state, set] = useState({ data: null, loading: true, error: '' })
  const [version, update] = useState(0)
  const reload = useCallback(() => update(v => v + 1), [])
  useEffect(() => {
    if (!url) { set({ data: null, loading: false, error: '' }); return }
    const controller = new AbortController()
    set(s => ({ ...s, loading: true, error: '' }))
    api.get(url, { params: JSON.parse(key), signal: controller.signal }).then(r => set({ data: r.data, loading: false, error: '' })).catch(e => { if (e.code !== 'ERR_CANCELED') set({ data: null, loading: false, error: messageFromError(e) }) })
    return () => controller.abort()
  }, [url, key, version])
  return { ...state, reload }
}

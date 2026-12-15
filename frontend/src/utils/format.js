import Swal from 'sweetalert2'
import { messageFromError } from '../api/client'
export const count = n => Intl.NumberFormat('en', { notation: Number(n) >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n || 0)
export const bytes = n => !n ? '0 B' : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1024).toFixed(0)} KB`
export const duration = n => `${Math.floor((n || 0) / 60)}:${String(Math.floor((n || 0) % 60)).padStart(2, '0')}`
export const date = value => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '?'
const options = () => ({ background: document.documentElement.dataset.theme === 'light' ? '#fff' : '#1c1c24', color: document.documentElement.dataset.theme === 'light' ? '#111' : '#fff', confirmButtonColor: '#ff335f' })
// Successful actions are intentionally silent. Errors and destructive-action
// confirmations still use SweetAlert so failures remain visible and deletes
// cannot happen accidentally.
export const toast = () => Promise.resolve()
export const fail = e => Swal.fire({ ...options(), icon: 'error', title: 'Something needs attention', text: typeof e === 'string' ? e : messageFromError(e) })
export const confirm = async (title, text = 'This action cannot be undone.') => (await Swal.fire({ ...options(), icon: 'warning', title, text, showCancelButton: true, confirmButtonText: 'Confirm', cancelButtonText: 'Keep it' })).isConfirmed
export async function shareVideo(id) {
  const url = `${window.location.origin}/watch/${id}`
  try { if (navigator.share) await navigator.share({ title: 'Watch on ReelLab', url }); else { await navigator.clipboard.writeText(url); toast('Video link copied') } } catch (e) { if (e.name !== 'AbortError') fail(e) }
}

import { useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { CornerDownRight, Send, Pencil, Trash2, X } from 'lucide-react'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useResource } from '../../hooks/useResource'
import { Avatar, ErrorState, Loading, Modal } from '../common/UI'
import { confirm, date, fail, toast } from '../../utils/format'
export default function CommentDrawer({ video, close, changed }) {
  const { user } = useAuth(), { data, loading, error, reload } = useResource(`/videos/${video.id}/comments`)
  const [text, setText] = useState(''), [reply, setReply] = useState(null), [editing, setEditing] = useState(null), [busy, setBusy] = useState(false)
  const stableClose = useCallback(close, [close])
  const submit = async e => {
    e.preventDefault(); if (busy || !text.trim()) return; setBusy(true)
    try { if (editing) await api.put(`/comments/${editing.id}`, { text }); else await api.post(`/videos/${video.id}/comments`, { text, parentId: reply?.id || null }); setText(''); setReply(null); setEditing(null); reload(); changed?.() } catch (e) { fail(e) } finally { setBusy(false) }
  }
  const remove = async c => { if (!await confirm('Delete this comment?', 'Replies to this comment will also be deleted.')) return; try { await api.delete(`/comments/${c.id}`); reload(); changed?.(); toast('Comment deleted') } catch (e) { fail(e) } }
  const render = (parent = null, depth = 0) => (data || []).filter(c => parent === null ? !c.parentCommentId : c.parentCommentId === parent).map(c => <div className={`comment ${depth ? 'comment-reply' : ''}`} key={c.id}><Link to={`/profile/${c.userId}`}><Avatar id={c.userId} name={c.username} type={c.profileType}/></Link><div className="comment-body"><Link to={`/profile/${c.userId}`}><strong>@{c.username}</strong></Link><p>{c.text}</p><div className="comment-meta"><time>{date(c.createdAt)}</time>{user && <button onClick={() => { setReply(c); setEditing(null); setText(''); document.getElementById('comment-text')?.focus() }}>Reply</button>}{user && (user.id === c.userId || user.role === 'ADMIN') && <><button aria-label={`Edit comment by ${c.username}`} onClick={() => { setEditing(c); setReply(null); setText(c.text) }}><Pencil size={13}/></button><button aria-label={`Delete comment by ${c.username}`} onClick={() => remove(c)}><Trash2 size={13}/></button></>}</div>{depth < 30 && render(c.id, depth + 1)}</div></div>)
  return <Modal title={`Comments · ${data?.length || 0}`} close={stableClose} className="comment-drawer"><p className="drawer-video-title">{video.title}</p><div className="comment-list">{loading ? <Loading rows={2}/> : error ? <ErrorState error={error} retry={reload}/> : data?.length ? render() : <div className="comment-empty"><CornerDownRight size={30}/><h3>Start a conversation</h3><p>Leave a little love. Share a thought.</p></div>}</div>{user ? <form className="comment-form" onSubmit={submit}>{(reply || editing) && <div className="reply-to">{editing ? 'Editing your comment' : `Replying to @${reply.username}`}<button type="button" className="icon-btn" aria-label="Cancel reply or edit" onClick={() => { setReply(null); setEditing(null); setText('') }}><X size={15}/></button></div>}<label className="sr-only" htmlFor="comment-text">Your comment</label><textarea id="comment-text" value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment. English and Khmer welcome." maxLength={20000} required rows={2}/><button className="btn-primary" disabled={busy || !text.trim()} aria-label="Post comment"><Send size={18}/></button></form> : <p className="drawer-signin"><Link to="/login">Sign in</Link> to join the conversation.</p>}</Modal>
}

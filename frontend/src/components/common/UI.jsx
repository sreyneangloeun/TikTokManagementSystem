import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Film, RefreshCw, X } from 'lucide-react'
import { avatarUrl, mediaUrl } from '../../api/client'
import { count, duration } from '../../utils/format'
export function Logo({ small = false }) { return <Link className="brand" to="/" aria-label="ReelLab home"><span className="brand-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 5h9a8 8 0 0 1 1 16l7 8h-8l-7-9v9H4V5zm2 6v4h7a2 2 0 0 0 0-4z" fill="currentColor"/><path d="m20 3 8 5-8 5z" fill="#25e6d3"/></svg></span>{!small && <span>Reel<span className="brand-light">Lab</span><span className="brand-dot">.</span></span>}</Link> }
export function Avatar({ id, name = '?', type, large = false, stamp = '' }) { return <span className={`avatar ${large ? 'avatar-large' : ''}`}>{name[0]?.toUpperCase()}{type && <img src={`${avatarUrl(id)}?v=${stamp}`} alt={`${name}'s avatar`} onError={e => { e.currentTarget.style.display = 'none' }}/>}</span> }
export function Empty({ title = 'A little quiet here', text = 'Be the first to share something worth watching.', action = true, icon: Icon = Film }) { return <div className="empty"><div className="empty-icon"><Icon size={32}/></div><h2>{title}</h2><p>{text}</p>{action && <Link className="btn-primary" to="/upload">Create your first reel <ArrowRight size={17}/></Link>}</div> }
export function ErrorState({ error, retry }) { return <div className="error-state" role="alert"><strong>We could not load this yet</strong><p>{error}</p>{retry && <button className="btn-secondary" onClick={retry}><RefreshCw size={15}/> Try again</button>}</div> }
export function Loading({ rows = 3 }) { return <div className="skeletons" aria-label="Loading" role="status">{Array.from({ length: rows }, (_, i) => <div className="skeleton" key={i}/>)}</div> }
export function PageHeader({ eyebrow = 'YOUR CREATIVE SPACE', title, text, action }) { return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{text && <p className="muted">{text}</p>}</div>{action}</header> }
export function Pagination({ page, total, size, setPage }) { return total > size && <div className="pagination"><span>{page * size + 1}–{Math.min((page + 1) * size, total)} of {count(total)}</span><button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button><button disabled={(page + 1) * size >= total} onClick={() => setPage(page + 1)}>Next</button></div> }
export function VideoGrid({ videos, emptyText }) { return videos?.length ? <div className="video-grid">{videos.map(v => { const publication = v.status === 'DRAFT' ? ['Draft', 'draft'] : v.visibility === 'PRIVATE' ? ['Private', 'private'] : null; return <Link className="video-tile" to={`/watch/${v.id}`} key={v.id}><div className="tile-media">{v.thumbnailType ? <img src={mediaUrl(v.id, 'thumbnail')} alt={v.title} loading="lazy"/> : <video src={mediaUrl(v.id)} preload="metadata" muted/>}<span className="tile-duration">{duration(v.duration)}</span><span className="tile-views">▶ {count(v.viewCount)}</span>{publication && <span className={`publication-badge tile-publication ${publication[1]}`}>{publication[0]}</span>}</div><strong>{v.title}</strong><span className="muted">@{v.username} · {count(v.likeCount)} likes</span></Link> })}</div> : <Empty text={emptyText}/> }
export function Modal({ title, children, close, className = '' }) {
  const ref = useRef(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    const previous = document.activeElement
    const key = e => { if (e.key === 'Escape') closeRef.current(); if (e.key === 'Tab') { const nodes = [...ref.current?.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]') || []].filter(node => node.getClientRects().length); if (!nodes.length) return; const first = nodes[0], last = nodes[nodes.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() } } }
    document.addEventListener('keydown', key); ref.current?.focus(); const old = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = old; previous?.focus() }
  }, [])
  return <div className="modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) close() }}><section className={`modal-panel ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}><header><h2>{title}</h2><button className="icon-btn" aria-label="Close dialog" onClick={close}><X/></button></header>{children}</section></div>
}

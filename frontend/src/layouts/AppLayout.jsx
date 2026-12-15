import { useState } from 'react'
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Home, Compass, Users, Upload, Film, UserRound, BarChart3, Settings, LogOut, Search, Plus, Bell, Moon, Sun, Menu, X, ArrowUpRight, CheckCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Logo, Avatar, ErrorState } from '../components/common/UI'
import InstallPWA from '../components/common/InstallPWA'
import { useResource } from '../hooks/useResource'
import { api } from '../api/client'
import { fail } from '../utils/format'

const links = [['/', Home, 'Home'], ['/explore', Compass, 'Explore'], ['/following', Users, 'Following'], ['/upload', Upload, 'Upload video'], ['/my-videos', Film, 'My videos'], ['/profile', UserRound, 'Profile']]

export default function AppLayout() {
  const { user, logout, theme, setTheme } = useAuth()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState(false)
  const nav = useNavigate()
  const location = useLocation()
  const inbox = useResource(user ? '/notifications' : null, { path: location.pathname })
  const unread = inbox.data?.filter(n => !Number(n.isRead)).length || 0
  const search = event => { event.preventDefault(); nav(`/explore?q=${encodeURIComponent(query)}`) }
  const immersive = location.pathname === '/' || location.pathname === '/following' || location.pathname.startsWith('/watch/')

  return <div className="app-shell">
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Logo/><button className="icon-btn mobile-only" aria-label="Close navigation" onClick={() => setOpen(false)}><X/></button></div>
      <form className="sidebar-search" role="search" onSubmit={event => { search(event); setOpen(false) }}><Search size={19}/><input aria-label="Search videos, creators and hashtags" placeholder="Search videos, creators..." value={query} onChange={event => setQuery(event.target.value)} autoComplete="off"/></form>
      <div className="nav-label">DISCOVER</div>
      <nav aria-label="Main navigation">{links.map(([path, Icon, label]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}><Icon size={20}/><span>{label}</span>{path === '/upload' && <span className="nav-plus">+</span>}</NavLink>)}</nav>
      {user && <><div className="sidebar-divider"/><div className="nav-label">WORKSPACE</div><nav aria-label="Workspace navigation"><NavLink to="/admin" onClick={() => setOpen(false)}><BarChart3 size={20}/><span>{user.role === 'ADMIN' ? 'Admin dashboard' : 'Dashboard'}</span></NavLink><NavLink to="/settings" onClick={() => setOpen(false)}><Settings size={20}/><span>Settings</span></NavLink></nav></>}
      <div className="sidebar-bottom"><div className="creator-note"><span className="tiny-dot"/> MADE FOR YOUR NEXT IDEA<p>Small moments.<br/>Endless possibilities.</p>{user && <Link to="/upload">Start creating <ArrowUpRight size={16}/></Link>}</div>{user ? <button className="sidebar-account" onClick={logout}><Avatar id={user.id} name={user.username} type={user.profileType}/><span><strong>{user.username}</strong><small>Log out</small></span><LogOut size={17}/></button> : <Link className="btn-primary visitor-login" to="/login" onClick={() => setOpen(false)}>Log in</Link>}<div className="sidebar-footer">© {new Date().getFullYear()} ReelLab · Create. Connect.</div></div>
    </aside>
    {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)}/>}
    <InstallPWA/>
    <div className={`main-shell ${immersive ? `immersive-shell${user ? '' : ' immersive-visitor'}` : ''}`}>
      <header className="topbar"><button className="icon-btn mobile-only" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu/></button><form className="global-search" onSubmit={search}><Search size={18}/><input aria-label="Search videos, creators and hashtags" placeholder="Search videos, creators, #hashtags" value={query} onChange={event => setQuery(event.target.value)}/><kbd>↵</kbd></form><div className="top-actions"><Link to={user ? '/upload' : '/login'} className="btn-secondary upload-top"><Plus size={18}/> Upload</Link><button className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} onClick={() => user ? setNotifications(!notifications) : nav('/login')}><Bell size={20}/>{unread > 0 && <span className="notification-dot"/>}</button><button className="icon-btn" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={20}/> : <Moon size={20}/>}</button>{user ? <details className="profile-dropdown"><summary aria-label="Profile menu"><Avatar id={user.id} name={user.username} type={user.profileType}/></summary><div className="dropdown-menu-custom"><Link to="/profile">My profile</Link><Link to="/settings">Account settings</Link><button onClick={logout}>Log out</button></div></details> : <Link to="/login" className="btn-primary topbar-login">Log in</Link>}</div></header>
      {notifications && <section className="notification-panel"><header><h3>Activity</h3><button className="icon-btn" aria-label="Mark all notifications read" onClick={async () => { try { await api.put('/notifications/read'); inbox.reload() } catch (e) { fail(e) } }}><CheckCheck size={19}/></button><button className="icon-btn" aria-label="Close notifications" onClick={() => setNotifications(false)}><X size={19}/></button></header>{inbox.error ? <ErrorState error={inbox.error} retry={inbox.reload}/> : inbox.data?.length ? inbox.data.map(n => <Link key={n.id} to={n.videoId ? `/watch/${n.videoId}` : '/profile'} onClick={() => setNotifications(false)} className={Number(n.isRead) ? '' : 'unread'}><strong>@{n.username}</strong> {n.message}<small>{new Date(n.createdAt).toLocaleString()}</small></Link>) : <p className="muted">You are all caught up. New activity will appear here.</p>}</section>}
      <main id="main-content"><Outlet/></main>
    </div>
    <nav className="mobile-bottom" aria-label="Mobile navigation">{links.filter((_, i) => [0, 1, 3, 5].includes(i)).map(([path, Icon, label]) => <NavLink to={path} key={path} end={path === '/'}><Icon size={22}/><small>{label}</small></NavLink>)}</nav>
  </div>
}

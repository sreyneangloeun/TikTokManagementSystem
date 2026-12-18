import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Play, Sparkles, ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Logo } from '../../components/common/UI'
import { fail, toast } from '../../utils/format'
import SEO from '../../components/common/SEO'
function GoogleButton({ onCredential }) {
  const ref = useRef(null), clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim().replace(/^https?:\/\//i, '')
  useEffect(() => {
    if (!clientId) return undefined
    let timer, attempts = 0
    const render = () => {
      if (!ref.current || !window.google?.accounts?.id) {
        if (attempts++ < 100) timer = window.setTimeout(render, 100)
        return
      }
      ref.current.innerHTML = ''
      window.google.accounts.id.initialize({ client_id: clientId, callback: response => onCredential(response.credential), auto_select: false })
      window.google.accounts.id.renderButton(ref.current, { theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', width: Math.min(ref.current.clientWidth || 380, 400), logo_alignment: 'left' })
    }
    render()
    return () => { if (timer) window.clearTimeout(timer) }
  }, [clientId, onCredential])
  return clientId ? <div className="google-signin" ref={ref} aria-label="Continue with Google"/> : null
}
export default function AuthPage({ register = false }) {
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [image, setImage] = useState(null)
  const { accept, refresh } = useAuth(), navigate = useNavigate(), location = useLocation(), googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim().replace(/^https?:\/\//i, '')
  const submit = async e => {
    e.preventDefault(); if (busy) return
    const form = new FormData(e.currentTarget), data = Object.fromEntries(form)
    if (register && data.password !== data.confirm) return fail('Passwords do not match')
    if (image && (image.size > 2097152 || !['image/jpeg', 'image/png', 'image/webp'].includes(image.type))) return fail('Profile image must be JPEG, PNG or WebP, up to 2 MB')
    setBusy(true)
    try {
      const response = await api.post(`/auth/${register ? 'register' : 'login'}`, data); accept(response.data)
      if (register && image) {
        const profile = new FormData(); profile.append('username', data.username); profile.append('email', data.email); profile.append('bio', ''); profile.append('avatar', image)
        try { await api.put('/users/me', profile); await refresh() } catch (error) { await fail(error) }
      }
      toast(register ? 'Your creative journey starts here' : 'Welcome back'); navigate(location.state?.from || '/', { replace: true })
    } catch (error) { fail(error) } finally { setBusy(false) }
  }
  const googleLogin = async credential => { if (busy) return; setBusy(true); try { const response = await api.post('/auth/google', { credential }); accept(response.data); toast('Welcome to ReelLab'); navigate(location.state?.from || '/', { replace: true }) } catch (error) { fail(error) } finally { setBusy(false) } }
  return <><SEO title={register ? 'Create your account' : 'Sign in'} description={register ? 'Join ReelLab to share original reels and connect with creators.' : 'Sign in to your ReelLab creative space.'} path={register ? '/register' : '/login'} noindex/><div className="auth-page"><section className="auth-story"><Logo/><div className="story-art"><div className="story-ring ring-one"/><div className="story-ring ring-two"/><span className="story-play"><Play fill="currentColor" size={45}/></span><span className="story-spark"><Sparkles size={24}/></span><span className="story-label">YOUR PERSPECTIVE MATTERS</span></div><div><p className="eyebrow">A SPACE FOR YOUR ORIGINALITY</p><h1>Life moves fast.<br/><span>Make it a reel.</span></h1><p>Create a little. Connect a lot. Share the moments<br/>that make your world yours.</p></div><small>ReelLab · Your next idea belongs here.</small></section><section className="auth-form-wrap"><Link to="/" className="back-link">← Back to exploring</Link><div className="auth-form"><span className="pill"><span className="tiny-dot"/>{register ? 'START SOMETHING GOOD' : 'GOOD TO SEE YOU AGAIN'}</span><h1>{register ? 'Find your people.' : 'Welcome back.'}</h1><p className="muted">{register ? 'Create your account and put your ideas in motion.' : 'Sign in to pick up where you left off.'}</p>{googleClientId && <><GoogleButton onCredential={googleLogin}/><div className="auth-divider"><span>or use ReelLab credentials</span></div></>}<form onSubmit={submit} key={register ? 'register' : 'login'}>{register ? <><label>Username<input name="username" autoComplete="username" pattern="[A-Za-z0-9_]{3,50}" minLength={3} maxLength={50} placeholder="your_name" required/></label><label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" required/></label></> : <label>Username or email<input name="identity" autoComplete="username" placeholder="you@example.com" required maxLength={254}/></label>}<label>Password<div className="password-input"><input type={show ? 'text' : 'password'} name="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : 1} maxLength={72} placeholder={register ? 'At least 8 characters' : 'Enter your password'} required/><button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>{register && <><label>Confirm password<input type={show ? 'text' : 'password'} name="confirm" autoComplete="new-password" minLength={8} maxLength={72} placeholder="One more time" required/></label><label>Profile image <span className="muted">(optional · max 2 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setImage(e.target.files[0])}/></label></>}<button className="btn-primary auth-submit" disabled={busy}>{busy ? 'One moment…' : register ? 'Create account' : 'Sign in'}<ArrowRight size={18}/></button></form><p className="auth-switch">{register ? 'Already part of ReelLab?' : 'New around here?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p><div className="auth-trust"><ShieldCheck size={16}/> Secure sign-in · up to 30 days on this browser.</div></div></section></div></>
}

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heart, MessageCircle, Bookmark, Share2, MoreHorizontal, Play, Pause, Volume2, VolumeX, Maximize, Pencil, Trash2, ArrowUpRight } from 'lucide-react'
import { api, mediaUrl } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Avatar } from '../common/UI'
import CommentDrawer from '../comments/CommentDrawer'
import { count, duration, fail, shareVideo, confirm, toast } from '../../utils/format'

export default function VideoCard({ video: initial, removed, storyItems = [], onOpenStory }) {
  const savedSound = (() => { try { return localStorage.getItem('reellab-sound') } catch { return null } })()
  const [video, setVideo] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(savedSound === 'muted')
  const [soundBlocked, setSoundBlocked] = useState(false)
  const [volume, setVolume] = useState(1)
  const [progress, setProgress] = useState(0)
  const [length, setLength] = useState(initial.duration || 0)
  const [comments, setComments] = useState(false)
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)
  const container = useRef(null)
  const viewed = useRef(false)
  const mutedRef = useRef(muted)
  const volumeRef = useRef(volume)
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => setVideo(initial), [initial])

  useEffect(() => {
    mutedRef.current = muted
    volumeRef.current = volume
    if (ref.current) {
      ref.current.muted = muted
      ref.current.volume = volume
    }
  }, [muted, volume])

  const rememberSound = value => {
    try { localStorage.setItem('reellab-sound', value ? 'muted' : 'on') } catch {}
    window.dispatchEvent(new CustomEvent('reellab-sound-change', { detail: value ? 'muted' : 'on' }))
  }

  const playFocused = element => {
    element.muted = mutedRef.current
    element.volume = volumeRef.current
    element.play().then(() => setSoundBlocked(false)).catch(() => {
      // Autoplay with sound can be blocked until the user interacts once.
      element.muted = true
      mutedRef.current = true
      setMuted(true)
      setSoundBlocked(true)
      element.play().catch(() => {})
    })
  }

  useEffect(() => {
    const element = ref.current
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .65) playFocused(element)
      else element.pause()
    }, { threshold: [.2, .65] })
    observer.observe(element)
    const visibility = () => { if (document.hidden) element.pause() }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      element.pause()
    }
  }, [])

  useEffect(() => {
    const syncSound = event => {
      const nextMuted = event.detail !== 'on'
      mutedRef.current = nextMuted
      setMuted(nextMuted)
      setSoundBlocked(false)
      if (!nextMuted && ref.current && !ref.current.paused) ref.current.play().catch(() => setSoundBlocked(true))
    }
    window.addEventListener('reellab-sound-change', syncSound)
    return () => window.removeEventListener('reellab-sound-change', syncSound)
  }, [])

  const toggleSound = () => {
    const nextMuted = !mutedRef.current
    mutedRef.current = nextMuted
    setMuted(nextMuted)
    setSoundBlocked(false)
    rememberSound(nextMuted)
    if (!ref.current) return
    ref.current.muted = nextMuted
    ref.current.volume = volumeRef.current
    if (!nextMuted) {
      ref.current.play().then(() => setSoundBlocked(false)).catch(() => {
        mutedRef.current = true
        setMuted(true)
        setSoundBlocked(true)
        rememberSound(true)
      })
    }
  }

  const changeVolume = event => {
    const nextVolume = Number(event.target.value)
    const nextMuted = nextVolume === 0
    volumeRef.current = nextVolume
    setVolume(nextVolume)
    mutedRef.current = nextMuted
    setMuted(nextMuted)
    setSoundBlocked(false)
    rememberSound(nextMuted)
    if (!ref.current) return
    ref.current.volume = nextVolume
    ref.current.muted = nextMuted
    if (!nextMuted) ref.current.play().then(() => setSoundBlocked(false)).catch(() => setSoundBlocked(true))
  }

  const requireUser = () => {
    if (!user) { navigate('/login'); return false }
    return true
  }

  const reload = async () => {
    try { const { data } = await api.get(`/videos/${video.id}`); setVideo(data) } catch (e) { fail(e) }
  }

  const react = async kind => {
    if (!requireUser() || busy) return
    setBusy(true)
    const active = kind === 'like' ? !!Number(video.liked) : !!Number(video.bookmarked)
    try {
      const { data } = await api[active ? 'delete' : 'put'](`/videos/${video.id}/${kind}`)
      if (kind === 'like') setVideo(v => ({ ...v, liked: active ? 0 : 1, likeCount: data.likeCount }))
      else { setVideo(v => ({ ...v, bookmarked: active ? 0 : 1 })); toast(active ? 'Removed from saved' : 'Saved to your profile') }
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const follow = async () => {
    if (!requireUser() || busy) return
    setBusy(true)
    try {
      await api[Number(video.following) ? 'delete' : 'put'](`/users/${video.userId}/follow`)
      setVideo(v => ({ ...v, following: Number(v.following) ? 0 : 1 }))
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const toggle = () => {
    const element = ref.current
    if (element.paused) {
      element.muted = mutedRef.current
      element.volume = volumeRef.current
      element.play().catch(fail)
    } else element.pause()
  }

  const remove = async () => {
    if (!await confirm('Delete this video?', 'Its likes, comments and bookmarks will also be removed.')) return
    try { await api.delete(`/videos/${video.id}`); toast('Video deleted'); removed?.() } catch (e) { fail(e) }
  }
  const openStory = event => {
    if (!storyItems.length || !onOpenStory) return
    event.preventDefault()
    onOpenStory(storyItems)
  }

  return <article className="feed-item" ref={container} data-video-id={video.id}>
    <div className="video-frame">
      <video ref={ref} src={mediaUrl(video.id)} poster={video.thumbnailType ? mediaUrl(video.id, 'thumbnail') : undefined} loop playsInline muted={muted} preload="metadata" onClick={toggle} onLoadedMetadata={e => setLength(e.currentTarget.duration)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={e => {
        const element = e.currentTarget
        setProgress(element.currentTime)
        if (!viewed.current && element.currentTime >= 1 && user) {
          viewed.current = true
          const key = `viewed-${video.id}`
          if (!sessionStorage.getItem(key)) api.post(`/videos/${video.id}/view`).then(() => sessionStorage.setItem(key, '1')).catch(() => {})
        }
      }} aria-label={video.title}/>
      <div className="video-top">
        <span className="video-tag"><span className="tiny-dot"/> ORIGINAL REEL</span>
        <button className="glass-button" aria-label={muted ? 'Turn sound on' : 'Mute video'} onClick={toggleSound}>{muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
      </div>
      {soundBlocked && muted && <button className="sound-enable-button" aria-label="Enable video sound" onClick={toggleSound}><Volume2 size={16}/> Enable sound</button>}
      {!playing && <button className="big-play" aria-label="Play video" onClick={toggle}><Play size={32} fill="currentColor"/></button>}
      <div className="video-caption">
        <div className="creator-line"><Link to={`/profile/${video.userId}`}><Avatar id={video.userId} name={video.username} type={video.profileType}/><strong>@{video.username}</strong></Link>{user?.id !== video.userId && <button className="follow-small" onClick={follow} disabled={busy}>{Number(video.following) ? 'Following' : '+ Follow'}</button>}</div>
        <h2>{video.title}</h2>
        <p>{video.caption}</p>
        <div className="caption-hashtags">{video.hashtags?.map(tag => <Link key={tag} to={`/explore?tag=${encodeURIComponent(tag)}`}>#{tag}</Link>)}</div>
        <div className="audio-line"><span className="audio-bars"><i/><i/><i/><i/></span>Original audio · {video.username}</div>
      </div>
      <div className="video-controls">
        <button className="glass-button" aria-label={playing ? 'Pause video' : 'Play video'} onClick={toggle}>{playing ? <Pause size={16}/> : <Play size={16}/>}</button>
        <span>{duration(progress)} / {duration(length)}</span>
        <input type="range" aria-label="Video progress" min="0" max={Number.isFinite(length) ? length : 0} step="0.1" value={progress} onChange={e => { ref.current.currentTime = Number(e.target.value) }}/>
        <button className="glass-button sound-control" aria-label={muted ? 'Turn sound on' : 'Mute video'} onClick={toggleSound}>{muted ? <VolumeX size={15}/> : <Volume2 size={15}/>}</button>
        <input className="volume-slider" type="range" aria-label="Volume" min="0" max="1" step="0.05" value={muted ? 0 : volume} onChange={changeVolume}/>
        <button className="glass-button" aria-label="Fullscreen" onClick={() => container.current.querySelector('.video-frame').requestFullscreen?.().catch(fail)}><Maximize size={17}/></button>
      </div>
    </div>
    <div className="video-actions">
      <Link className={`action-avatar ${storyItems.length ? 'has-story' : ''}`} to={`/profile/${video.userId}`} onClick={openStory} aria-label={storyItems.length ? `Open ${video.username}'s Story` : `Open ${video.username}'s profile`}><span className="story-avatar-wrap"><Avatar id={video.userId} name={video.username} type={video.profileType}/>{storyItems.length > 0 && <em aria-hidden="true"><span/></em>}</span>{storyItems.length > 0 && <small className="story-action-label">{user?.id === video.userId ? 'Your story' : 'Story'}</small>}</Link>
      <button className={Number(video.liked) ? 'action-active' : ''} disabled={busy} aria-label={Number(video.liked) ? 'Unlike video' : 'Like video'} onClick={() => react('like')}><span><Heart fill={Number(video.liked) ? 'currentColor' : 'none'}/></span><small>{count(video.likeCount)}</small></button>
      <button aria-label="Open comments" onClick={() => setComments(true)}><span><MessageCircle/></span><small>{count(video.commentCount)}</small></button>
      <button aria-label="Share video" onClick={() => shareVideo(video.id)}><span><Share2/></span><small>Share</small></button>
      <button className={Number(video.bookmarked) ? 'saved-active' : ''} disabled={busy} aria-label={Number(video.bookmarked) ? 'Unsave video' : 'Save video'} onClick={() => react('bookmark')}><span><Bookmark fill={Number(video.bookmarked) ? 'currentColor' : 'none'}/></span><small>Save</small></button>
      <details className="video-more"><summary aria-label="More video options"><MoreHorizontal/></summary><div className="dropdown-menu-custom"><Link to={`/watch/${video.id}`}><ArrowUpRight size={15}/> Open video</Link>{user && (user.id === video.userId || user.role === 'ADMIN') && <><Link to={`/edit-video/${video.id}`}><Pencil size={15}/> Edit video</Link><button onClick={remove}><Trash2 size={15}/> Delete video</button></>}</div></details>
    </div>
    {comments && <CommentDrawer video={video} close={() => setComments(false)} changed={reload}/>}
  </article>
}

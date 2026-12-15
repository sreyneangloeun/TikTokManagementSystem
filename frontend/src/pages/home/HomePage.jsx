import { useEffect, useRef, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { Empty, ErrorState, Loading, Pagination } from '../../components/common/UI'
import VideoCard from '../../components/video/VideoCard'
import DiscoveryRail from '../../components/video/DiscoveryRail'
import SEO, { SITE_URL, absoluteUrl } from '../../components/common/SEO'
export default function HomePage({ following = false }) {
  const { id } = useParams(), { user } = useAuth(), [page, setPage] = useState(0), feed = useRef(null)
  const resource = useResource(id ? `/videos/${id}` : '/videos', { following, page, size: 10, session: user?.id })
  const videos = id ? resource.data ? [resource.data] : [] : Array.isArray(resource.data?.items) ? resource.data.items : []
  const video = id ? resource.data : null
  const title = id ? (video?.title || 'Watch a reel') : following ? 'Your following feed' : 'Discover fresh perspectives'
  const description = id ? (video?.caption || `Watch ${video?.username ? `@${video.username}'s ` : ''}short video on ReelLab.`) : following ? 'Catch the latest reels from creators you follow on ReelLab.' : 'Discover original short videos, creators, and ideas on ReelLab.'
  const videoSchema = video ? {
    '@context': 'https://schema.org', '@type': 'VideoObject', name: video.title, description: video.caption || `A ReelLab video by @${video.username}.`, url: `${SITE_URL}/watch/${video.id}`,
    contentUrl: absoluteUrl(`/api/videos/${video.id}/content`), thumbnailUrl: video.thumbnailType ? [absoluteUrl(`/api/videos/${video.id}/thumbnail`)] : undefined,
    uploadDate: video.createdAt, duration: video.duration ? `PT${Math.round(video.duration)}S` : undefined, publisher: { '@type': 'Organization', name: 'ReelLab', url: SITE_URL },
    interactionStatistic: { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: Number(video.viewCount || 0) },
  } : undefined
  const scroll = direction => {
    const items = [...feed.current?.querySelectorAll('.feed-item') || []]
    if (!items.length) return
    const line = 150; let active = items.findIndex(el => el.getBoundingClientRect().bottom > line + 180)
    items[Math.max(0, Math.min(items.length - 1, active + direction))]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  useEffect(() => {
    const key = e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('[role=dialog]') || e.target.isContentEditable) return; if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); scroll(e.key === 'ArrowDown' ? 1 : -1) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [videos.length])
  return <><SEO title={title} description={description} path={id ? `/watch/${id}` : following ? '/following' : '/'} noindex={following || Boolean(id && (!video || resource.error))} type={id ? 'video.other' : 'website'} schema={videoSchema}/><div className="home-layout"><section className="feed-column"><header className="feed-header"><div><p className="eyebrow">A LITTLE INSPIRATION, ON REPEAT</p><h1>Your daily scroll<span className="accent">.</span></h1></div><Sparkles size={22} className="teal"/></header><nav className="feed-tabs" aria-label="Feed selection"><NavLink to="/" end>For you</NavLink><NavLink to="/following">Following</NavLink><span><span className="tiny-dot"/> Fresh perspectives</span></nav><div className="feed-scroll" ref={feed}>{resource.loading ? <Loading rows={1}/> : resource.error ? <ErrorState error={resource.error} retry={resource.reload}/> : videos.length ? videos.map(v => <VideoCard key={v.id} video={v} removed={resource.reload}/>) : <Empty title={following ? 'Make this feed yours' : 'Every story starts somewhere'} text={following ? 'Follow a creator to see their latest reels here.' : 'No reels have been published yet. Share your first moment with the community.'}/>}</div>{!id && <Pagination page={page} setPage={setPage} total={resource.data?.total || 0} size={10}/>}<p className="feed-hint">↑ ↓ to explore · Space to pause a focused player</p></section><DiscoveryRail/>{videos.length > 1 && <div className="feed-navigation"><button aria-label="Previous video" onClick={() => scroll(-1)}><ChevronUp/></button><button aria-label="Next video" onClick={() => scroll(1)}><ChevronDown/></button></div>}</div></>
}

import { useEffect, useRef, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { useAuth } from '../../context/AuthContext'
import { Empty, ErrorState, Loading, Pagination } from '../../components/common/UI'
import VideoCard from '../../components/video/VideoCard'
import DiscoveryRail from '../../components/video/DiscoveryRail'
import { StoryViewer } from '../../components/stories/StoryStrip'
import SEO, { SITE_URL, absoluteUrl } from '../../components/common/SEO'
export default function HomePage({ following = false }) {
  const { id } = useParams(), { user } = useAuth(), [page, setPage] = useState(0), [loadedVideos, setLoadedVideos] = useState([]), [storyViewer, setStoryViewer] = useState(null), feed = useRef(null)
  const nextStart = useRef(null)
  const feedIdentity = `${following ? 'following' : 'for-you'}:${user?.id || 'visitor'}`
  const resource = useResource(id ? `/videos/${id}` : '/videos', { following, page, size: 10, session: user?.id })
  const activeStories = useResource(id ? null : '/stories/active')
  const storyItems = Array.isArray(activeStories.data?.items) ? activeStories.data.items : []
  const pageItems = Array.isArray(resource.data?.items) ? resource.data.items : []
  const videos = id ? resource.data ? [resource.data] : [] : loadedVideos
  const video = id ? resource.data : null
  const total = Number(resource.data?.total || 0)
  const openStory = items => setStoryViewer({ stories: items, start: 0 })
  const title = id ? (video?.title || 'Watch a reel') : following ? 'Your following feed' : 'Discover fresh perspectives'
  const description = id ? (video?.caption || `Watch ${video?.username ? `@${video.username}'s ` : ''}short video on ReelLab.`) : following ? 'Catch the latest reels from creators you follow on ReelLab.' : 'Discover original short videos, creators, and ideas on ReelLab.'
  const videoSchema = video ? {
    '@context': 'https://schema.org', '@type': 'VideoObject', name: video.title, description: video.caption || `A ReelLab video by @${video.username}.`, url: `${SITE_URL}/watch/${video.id}`,
    contentUrl: absoluteUrl(`/api/videos/${video.id}/content`), thumbnailUrl: video.thumbnailType ? [absoluteUrl(`/api/videos/${video.id}/thumbnail`)] : undefined,
    uploadDate: video.createdAt, duration: video.duration ? `PT${Math.round(video.duration)}S` : undefined, publisher: { '@type': 'Organization', name: 'ReelLab', url: SITE_URL },
    interactionStatistic: { '@type': 'InteractionCounter', interactionType: { '@type': 'WatchAction' }, userInteractionCount: Number(video.viewCount || 0) },
  } : undefined
  useEffect(() => {
    if (id || resource.loading || !pageItems.length) return
    setLoadedVideos(previous => {
      const existing = new Set(previous.map(item => item.id))
      const additions = pageItems.filter(item => !existing.has(item.id))
      return additions.length ? [...previous, ...additions] : previous
    })
  }, [id, pageItems, resource.loading])
  useEffect(() => {
    if (id) return
    setPage(0)
    setLoadedVideos([])
    nextStart.current = null
  }, [feedIdentity, id])
  useEffect(() => {
    if (nextStart.current === null || loadedVideos.length <= nextStart.current) return
    const targetIndex = nextStart.current
    nextStart.current = null
    requestAnimationFrame(() => feed.current?.querySelectorAll('.feed-item')[targetIndex]?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [loadedVideos.length])
  const loadNextPage = () => {
    const canLoadMore = !id && !resource.loading && !resource.error && nextStart.current === null && total > loadedVideos.length
    if (!canLoadMore) return false
    nextStart.current = loadedVideos.length
    setPage(current => current + 1)
    return true
  }
  const handleFeedScroll = event => {
    const element = event.currentTarget
    if (element.scrollTop + element.clientHeight >= element.scrollHeight - 120) loadNextPage()
  }
  const scroll = direction => {
    const items = [...feed.current?.querySelectorAll('.feed-item') || []]
    if (!items.length) return
    const bounds = feed.current.getBoundingClientRect()
    const line = bounds.top + bounds.height * 0.45
    let active = items.findIndex(el => {
      const rect = el.getBoundingClientRect()
      return rect.top <= line && rect.bottom > line
    })
    if (active < 0) active = items.findIndex(el => el.getBoundingClientRect().bottom > line)
    if (active < 0) active = 0
    const target = active + direction
    if (direction > 0 && target >= items.length) {
      loadNextPage()
      return
    }
    items[Math.max(0, Math.min(items.length - 1, target))]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  useEffect(() => {
    const key = e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('[role=dialog]') || e.target.isContentEditable) return; if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); scroll(e.key === 'ArrowDown' ? 1 : -1) } }
  }, [id, loadedVideos.length, resource.error, resource.loading, total, videos.length])
  const showInitialLoading = resource.loading && !videos.length
  const showInitialError = Boolean(resource.error && !videos.length)
  return <><SEO title={title} description={description} path={id ? `/watch/${id}` : following ? '/following' : '/'} noindex={following || Boolean(id && (!video || resource.error))} type={id ? 'video.other' : 'website'} schema={videoSchema}/><div className="home-layout"><section className="feed-column"><header className="feed-header"><div><p className="eyebrow">A LITTLE INSPIRATION, ON REPEAT</p><h1>Your daily scroll<span className="accent">.</span></h1></div><Sparkles size={22} className="teal"/></header><nav className="feed-tabs" aria-label="Feed selection"><NavLink to="/" end>For you</NavLink><NavLink to="/following">Following</NavLink><span><span className="tiny-dot"/> Fresh perspectives</span></nav><div className="feed-scroll" ref={feed} onScroll={handleFeedScroll}>{showInitialLoading ? <Loading rows={1}/> : showInitialError ? <ErrorState error={resource.error} retry={resource.reload}/> : videos.length ? videos.map(v => <VideoCard key={v.id} video={v} removed={resource.reload} storyItems={storyItems.filter(story => Number(story.userId) === Number(v.userId))} onOpenStory={openStory}/>) : <Empty title={following ? 'Make this feed yours' : 'Every story starts somewhere'} text={following ? 'Follow a creator to see their latest reels here.' : 'No reels have been published yet. Share your first moment with the community.'}/>}</div>{!id && <Pagination page={page} setPage={setPage} total={total} size={10}/>}<p className="feed-hint">↑ ↓ to explore · Space to pause a focused player</p></section><DiscoveryRail/>{videos.length > 1 && <div className="feed-navigation"><button aria-label="Previous video" onClick={() => scroll(-1)}><ChevronUp/></button><button aria-label="Next video" onClick={() => scroll(1)}><ChevronDown/></button></div>}</div>{storyViewer && <StoryViewer stories={storyViewer.stories} start={storyViewer.start} own={false} refreshed={activeStories.reload} close={() => setStoryViewer(null)}/>}</>
}

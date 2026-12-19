import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { Pencil, Grid2X2, Bookmark, UserPlus, Share2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useResource } from '../../hooks/useResource'
import { api } from '../../api/client'
import { Avatar, VideoGrid, Loading, ErrorState, Pagination } from '../../components/common/UI'
import StoryStrip from '../../components/stories/StoryStrip'
import { count, fail, toast } from '../../utils/format'
import SEO, { SITE_URL } from '../../components/common/SEO'
export default function ProfilePage() {
  const { id } = useParams(), { user } = useAuth(), nav = useNavigate(), userId = id || user?.id
  const own = Number(userId) === user?.id, [tab, setTab] = useState('videos'), [page, setPage] = useState(0), [busy, setBusy] = useState(false)
  const profile = useResource(`/users/${userId}`), videos = useResource('/videos', { creator: tab === 'saved' ? undefined : userId, saved: tab === 'saved', page, size: 12 })
  const follow = async () => { if (!user) return nav('/login'); if (busy) return; setBusy(true); try { await api[Number(profile.data?.following) ? 'delete' : 'put'](`/users/${userId}/follow`); profile.reload() } catch (e) { fail(e) } finally { setBusy(false) } }
  if (profile.loading) return <Loading/>
  if (profile.error) return <ErrorState error={profile.error} retry={profile.reload}/>
  const p = profile.data
  const videoItems = Array.isArray(videos.data?.items) ? videos.data.items : []
  const profileDescription = p.bio || `Discover ${p.videoCount || 0} reels from @${p.username} on ReelLab.`
  const profileSchema = id ? { '@context': 'https://schema.org', '@type': 'ProfilePage', name: `@${p.username} on ReelLab`, description: profileDescription, url: `${SITE_URL}/profile/${p.id}`, mainEntity: { '@type': 'Person', name: `@${p.username}`, url: `${SITE_URL}/profile/${p.id}`, description: profileDescription } } : undefined
  return <><SEO title={`@${p.username}`} description={profileDescription} path={id ? `/profile/${p.id}` : '/profile'} noindex={!id || own} schema={profileSchema}/><div className="page-content profile-page"><div className="profile-cover"><div className="cover-lines"/><span>EVERY PERSPECTIVE HAS A PLACE.</span></div><StoryStrip userId={p.id} username={p.username} profileType={p.profileType} own={own}/><section className="profile-info"><Avatar id={p.id} name={p.username} type={p.profileType} large stamp={p.createdAt}/><div className="profile-heading"><div><p className="eyebrow">REELLAB CREATOR</p><h1>@{p.username}</h1><p className="profile-bio">{p.bio || 'A little creativity. A new perspective.'}</p></div><div className="profile-buttons">{own ? <Link className="btn-secondary" to="/edit-profile"><Pencil size={16}/> Edit profile</Link> : <button className="btn-primary" disabled={busy} onClick={follow}><UserPlus size={16}/>{Number(p.following) ? 'Following' : 'Follow'}</button>}<button className="icon-btn bordered" aria-label="Copy profile link" onClick={() => navigator.clipboard.writeText(`${location.origin}/profile/${p.id}`).then(() => toast('Profile link copied')).catch(fail)}><Share2 size={18}/></button></div></div><div className="profile-stats"><span><strong>{count(p.followers)}</strong> Followers</span><span><strong>{count(p.followingCount)}</strong> Following</span><span><strong>{count(p.likeCount)}</strong> Likes</span><span><strong>{count(p.videoCount)}</strong> Reels</span></div></section><div className="tabs profile-tabs"><button className={tab === 'videos' ? 'selected' : ''} onClick={() => { setTab('videos'); setPage(0) }}><Grid2X2 size={17}/> Videos</button>{own && <button className={tab === 'saved' ? 'selected' : ''} onClick={() => { setTab('saved'); setPage(0) }}><Bookmark size={17}/> Saved</button>}</div>{videos.loading ? <Loading/> : videos.error ? <ErrorState error={videos.error} retry={videos.reload}/> : <VideoGrid videos={videoItems} emptyText={tab === 'saved' ? 'Save a reel from the feed to find it here.' : 'No reels published yet. Your next moment could be the first.'}/>}<Pagination page={page} setPage={setPage} total={videos.data?.total || 0} size={12}/></div></>
}

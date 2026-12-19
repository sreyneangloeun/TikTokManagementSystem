import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock3, ImagePlus, Plus, UploadCloud, Video } from 'lucide-react'
import { api, storyMediaUrl } from '../../api/client'
import { useResource } from '../../hooks/useResource'
import { Avatar, ErrorState, Loading, Modal } from '../common/UI'
import { fail, toast } from '../../utils/format'

function remaining(expiresAt) {
  const hours = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 3600000))
  return `${hours}h left`
}

function StoryViewer({ stories, start, close }) {
  const [index, setIndex] = useState(start)
  const story = stories[index]
  useEffect(() => {
    if (story?.id) api.post(`/stories/${story.id}/view`).catch(() => {})
  }, [story?.id])
  if (!story) return null
  const video = story.contentType?.startsWith('video/')
  return <Modal title={`@${story.username}'s story`} close={close} className="story-viewer-modal">
    <div className="story-progress" aria-hidden="true">{stories.map((item, itemIndex) => <span className={itemIndex <= index ? 'active' : ''} key={item.id}/>)}</div>
    <div className="story-viewer-stage">
      {video ? <video src={storyMediaUrl(story.id)} controls autoPlay playsInline /> : <img src={storyMediaUrl(story.id)} alt={story.caption || `${story.username}'s story`} />}
      {index > 0 && <button className="story-nav story-nav-left" aria-label="Previous story" onClick={() => setIndex(value => value - 1)}><ChevronLeft/></button>}
      {index < stories.length - 1 && <button className="story-nav story-nav-right" aria-label="Next story" onClick={() => setIndex(value => value + 1)}><ChevronRight/></button>}
    </div>
    <div className="story-viewer-footer"><div><strong>@{story.username}</strong>{story.caption && <p>{story.caption}</p>}</div><span><Clock3 size={13}/> {remaining(story.expiresAt)}</span></div>
  </Modal>
}

function StoryComposer({ close, created }) {
  const [file, setFile] = useState(null), [caption, setCaption] = useState(''), [busy, setBusy] = useState(false)
  const preview = useMemo(() => file ? URL.createObjectURL(file) : '', [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const choose = selected => {
    if (!selected) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(selected.type)) return fail('Choose a JPG, PNG, WebP, MP4 or WebM file')
    if (selected.size > 52428800) return fail('Story media must be 50 MB or smaller')
    setFile(selected)
  }
  const submit = async event => {
    event.preventDefault()
    if (!file || busy) return
    setBusy(true)
    try {
      const data = new FormData()
      data.append('media', file)
      data.append('caption', caption)
      await api.post('/stories', data)
      toast('Story added')
      created()
      close()
    } catch (error) { fail(error) } finally { setBusy(false) }
  }
  return <Modal title="Add to your story" close={close} className="story-composer-modal">
    <form onSubmit={submit}>
      <label className="story-picker">{preview ? (file.type.startsWith('video/') ? <video src={preview} controls /> : <img src={preview} alt="Story preview" />) : <><ImagePlus size={28}/><strong>Choose a photo or short video</strong><small>JPG, PNG, WebP, MP4 or WebM · up to 50 MB</small></>}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={event => choose(event.target.files[0])}/></label>
      <label>Caption <textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={280} placeholder="Add a little context…" rows={3} disabled={busy}/></label>
      <div className="story-composer-actions"><button type="button" className="btn-secondary" onClick={close} disabled={busy}>Cancel</button><button type="submit" className="btn-primary" disabled={!file || busy}><UploadCloud size={16}/>{busy ? 'Sharing…' : 'Share story'}</button></div>
    </form>
  </Modal>
}

export default function StoryStrip({ userId, username, profileType, own }) {
  const stories = useResource(`/users/${userId}/stories`), items = Array.isArray(stories.data?.items) ? stories.data.items : []
  const [composer, setComposer] = useState(false), [viewerIndex, setViewerIndex] = useState(null)
  return <section className="profile-stories" aria-label="Stories">
    <div className="story-strip-heading"><div><p className="eyebrow">STORIES</p><h2>Moments that disappear in 24 hours</h2></div>{items.length > 0 && <span className="story-count"><Clock3 size={14}/> Active now</span>}</div>
    {stories.loading ? <Loading rows={1}/> : stories.error ? <ErrorState error={stories.error} retry={stories.reload}/> : <div className="story-bubbles">
      {own && <button className="story-bubble story-add" onClick={() => setComposer(true)}><span className="story-ring"><Avatar id={userId} name={username} type={profileType}/><i><Plus size={15}/></i></span><small>Add story</small></button>}
      {items.map((story, index) => <button className="story-bubble" key={story.id} onClick={() => setViewerIndex(index)}><span className="story-ring active"><Avatar id={story.userId} name={story.username} type={story.profileType}/><em><Video size={11}/></em></span><small>{index === 0 && own ? 'Your story' : `@${story.username}`}</small></button>)}
      {!own && !items.length && <div className="story-empty"><ImagePlus size={18}/><span>No active stories right now.</span></div>}
    </div>}
    {composer && <StoryComposer close={() => setComposer(false)} created={stories.reload}/>} {viewerIndex !== null && <StoryViewer stories={items} start={viewerIndex} close={() => setViewerIndex(null)}/>} 
  </section>
}

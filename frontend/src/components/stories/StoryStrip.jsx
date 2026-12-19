import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock3, Edit3, ImagePlus, Plus, Trash2, UploadCloud, Video } from 'lucide-react'
import { api, storyMediaUrl } from '../../api/client'
import { useResource } from '../../hooks/useResource'
import { Avatar, ErrorState, Loading, Modal } from '../common/UI'
import { confirm, fail, toast } from '../../utils/format'

function remaining(expiresAt) {
  const hours = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 3600000))
  return `${hours}h left`
}

function overlayStyle(story) {
  return { left: `${Number(story.overlayX ?? 50)}%`, top: `${Number(story.overlayY ?? 50)}%`, color: story.overlayColor || '#FFFFFF', fontSize: `${Number(story.overlaySize ?? 24)}px` }
}

export function StoryViewer({ stories, start, close, own, edit, refreshed }) {
  const [index, setIndex] = useState(start), story = stories[index]
  useEffect(() => { if (story?.id) api.post(`/stories/${story.id}/view`).catch(() => {}) }, [story?.id])
  if (!story) return null
  const video = story.contentType?.startsWith('video/')
  const remove = async () => {
    if (!await confirm('Delete this Story?', 'This Story will be removed immediately.')) return
    try { await api.delete(`/stories/${story.id}`); toast('Story deleted'); refreshed(); close() } catch (error) { fail(error) }
  }
  return <Modal title={`@${story.username}'s story`} close={close} className="story-viewer-modal">
    <div className="story-progress" aria-hidden="true">{stories.map((item, itemIndex) => <span className={itemIndex <= index ? 'active' : ''} key={item.id}/>)}</div>
    <div className="story-viewer-stage">
      {video ? <video src={storyMediaUrl(story.id)} controls autoPlay playsInline /> : <img src={storyMediaUrl(story.id)} alt={story.caption || `${story.username}'s story`} />}
      {story.overlayText && <span className="story-overlay" style={overlayStyle(story)}>{story.overlayText}</span>}
      {index > 0 && <button className="story-nav story-nav-left" aria-label="Previous story" onClick={() => setIndex(value => value - 1)}><ChevronLeft/></button>}
      {index < stories.length - 1 && <button className="story-nav story-nav-right" aria-label="Next story" onClick={() => setIndex(value => value + 1)}><ChevronRight/></button>}
    </div>
    <div className="story-viewer-footer"><div><strong>@{story.username}</strong>{story.caption && <p>{story.caption}</p>}</div><div className="story-viewer-meta"><span><Clock3 size={13}/> {remaining(story.expiresAt)}</span>{own && <div className="story-owner-actions"><button className="icon-btn bordered" aria-label="Edit story" onClick={() => edit(story)}><Edit3 size={15}/></button><button className="icon-btn bordered danger" aria-label="Delete story" onClick={remove}><Trash2 size={15}/></button></div>}</div></div>
  </Modal>
}

function StoryComposer({ story, close, created }) {
  const editing = Boolean(story?.id)
  const [file, setFile] = useState(null), [caption, setCaption] = useState(story?.caption || ''), [overlayText, setOverlayText] = useState(story?.overlayText || ''), [position, setPosition] = useState({ x: Number(story?.overlayX ?? 50), y: Number(story?.overlayY ?? 50) }), [color, setColor] = useState(story?.overlayColor || '#FFFFFF'), [fontSize, setFontSize] = useState(Number(story?.overlaySize ?? 24)), [busy, setBusy] = useState(false), [dragging, setDragging] = useState(false)
  const stage = useRef(null)
  const preview = useMemo(() => file ? URL.createObjectURL(file) : editing ? storyMediaUrl(story.id) : '', [file, editing, story?.id])
  useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])
  const choose = selected => {
    if (!selected) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(selected.type)) return fail('Choose a JPG, PNG, WebP, MP4 or WebM file')
    if (selected.size > 52428800) return fail('Story media must be 50 MB or smaller')
    setFile(selected)
  }
  const moveOverlay = event => {
    if (!dragging || !stage.current) return
    const bounds = stage.current.getBoundingClientRect()
    const x = Math.max(4, Math.min(96, ((event.clientX - bounds.left) / bounds.width) * 100))
    const y = Math.max(5, Math.min(95, ((event.clientY - bounds.top) / bounds.height) * 100))
    setPosition({ x, y })
  }
  const submit = async event => {
    event.preventDefault()
    if ((!editing && !file) || busy) return
    setBusy(true)
    try {
      const data = new FormData()
      if (file) data.append('media', file)
      data.append('caption', caption)
      data.append('overlayText', overlayText)
      data.append('overlayX', String(position.x))
      data.append('overlayY', String(position.y))
      data.append('overlayColor', color)
      data.append('overlaySize', String(fontSize))
      await api[editing ? 'put' : 'post'](editing ? `/stories/${story.id}` : '/stories', data)
      toast(editing ? 'Story updated' : 'Story added')
      created()
      close()
    } catch (error) { fail(error) } finally { setBusy(false) }
  }
  return <Modal title={editing ? 'Edit your Story' : 'Create a Story'} close={close} className="story-composer-modal">
    <form onSubmit={submit}>
      <div className="story-compose-stage" ref={stage} onPointerMove={moveOverlay} onPointerUp={() => setDragging(false)} onPointerLeave={() => setDragging(false)}>
        {preview ? (file?.type.startsWith('video/') || story?.contentType?.startsWith('video/') ? <video src={preview} controls playsInline /> : <img src={preview} alt="Story preview" />) : <div className="story-compose-placeholder"><ImagePlus size={28}/><strong>Choose a photo or short video</strong></div>}
        {overlayText && <span className={`story-overlay ${dragging ? 'dragging' : ''}`} style={{ ...overlayStyle({ overlayX: position.x, overlayY: position.y, overlayColor: color, overlaySize: fontSize }), cursor: dragging ? 'grabbing' : 'grab' }} onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture?.(event.pointerId); setDragging(true) }}>{overlayText}</span>}
      </div>
      <label className="story-file-button"><ImagePlus size={15}/> {file ? 'Change media' : editing ? 'Replace media' : 'Choose media'}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={event => choose(event.target.files[0])}/></label>
      <div className="story-editor-grid"><label>Overlay text<input value={overlayText} onChange={event => setOverlayText(event.target.value)} maxLength={500} placeholder="Tap and drag this text" /></label><label>Story caption<textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={280} placeholder="Add a caption…" rows={2}/></label></div>
      <div className="story-style-controls"><label>Text color<input type="color" value={color} onChange={event => setColor(event.target.value)} /></label><label className="story-size-control">Text size <strong>{fontSize}px</strong><input type="range" min="12" max="72" value={fontSize} onChange={event => setFontSize(Number(event.target.value))} /></label><small>Drag the overlay text directly on the preview to position it.</small></div>
      <div className="story-composer-actions"><button type="button" className="btn-secondary" onClick={close} disabled={busy}>Cancel</button><button type="submit" className="btn-primary" disabled={(!editing && !file) || busy}><UploadCloud size={16}/>{busy ? 'Saving…' : editing ? 'Save changes' : 'Share story'}</button></div>
    </form>
  </Modal>
}

export default function StoryStrip({ userId, username, profileType, own }) {
  const stories = useResource(`/users/${userId}/stories`), items = Array.isArray(stories.data?.items) ? stories.data.items : []
  const [composerStory, setComposerStory] = useState(null), [viewerIndex, setViewerIndex] = useState(null)
  const openComposer = story => { setViewerIndex(null); setComposerStory(story || {}) }
  return <section className="profile-stories" aria-label="Stories">
    <div className="story-strip-heading"><div><p className="eyebrow">STORIES</p><h2>Moments that disappear in 24 hours</h2></div>{items.length > 0 && <span className="story-count"><Clock3 size={14}/> Active now</span>}</div>
    {stories.loading ? <Loading rows={1}/> : stories.error ? <ErrorState error={stories.error} retry={stories.reload}/> : <div className="story-bubbles">
      {own && <button className="story-bubble story-add" onClick={() => openComposer()}><span className="story-ring"><Avatar id={userId} name={username} type={profileType}/><i aria-hidden="true"><Plus size={15}/></i></span><small>Add story</small></button>}
      {items.map((story, index) => <button className="story-bubble" key={story.id} onClick={() => setViewerIndex(index)}><span className="story-ring active"><Avatar id={story.userId} name={story.username} type={story.profileType}/><em><Video size={11}/></em></span><small>{index === 0 && own ? 'Your story' : `@${story.username}`}</small></button>)}
      {!own && !items.length && <div className="story-empty"><ImagePlus size={18}/><span>No active stories right now.</span></div>}
    </div>}
    {composerStory !== null && <StoryComposer story={composerStory.id ? composerStory : null} close={() => setComposerStory(null)} created={stories.reload}/>} {viewerIndex !== null && <StoryViewer stories={items} start={viewerIndex} own={own} edit={openComposer} refreshed={stories.reload} close={() => setViewerIndex(null)}/>} 
  </section>
}

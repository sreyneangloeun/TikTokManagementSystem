import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { UploadCloud, Check, Film, ImagePlus, X, ArrowLeft, Camera, ShieldCheck, Lock, Globe, FileText } from 'lucide-react'
import { api, mediaUrl } from '../../api/client'
import { useResource } from '../../hooks/useResource'
import { PageHeader, Loading, ErrorState } from '../../components/common/UI'
import { bytes, duration as formatDuration, fail, toast } from '../../utils/format'

function useObjectUrl(file) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!file) { setUrl(''); return }
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  return url
}

export default function UploadPage() {
  const { id } = useParams()
  const existing = useResource(id ? `/videos/${id}` : null)
  const navigate = useNavigate()
  const [video, setVideo] = useState(null)
  const [thumbnail, setThumbnail] = useState(null)
  const [length, setLength] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [removeThumbnail, setRemoveThumbnail] = useState(false)
  const [visibility, setVisibility] = useState('PUBLIC')
  const [status, setStatus] = useState('PUBLISHED')
  const videoUrl = useObjectUrl(video)
  const thumbnailUrl = useObjectUrl(thumbnail)
  const videoRef = useRef(null)
  const input = useRef(null)
  const controller = useRef(null)
  const record = existing.data

  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (record) {
      setVisibility(record.visibility || 'PUBLIC')
      setStatus(record.status || 'PUBLISHED')
    }
  }, [record])

  const chooseVideo = file => {
    if (!file) return
    if (!['video/mp4', 'video/webm'].includes(file.type)) return fail('Choose an MP4 or WebM video')
    if (file.size > 52428800) return fail('Video must be 50 MB or smaller')
    setVideo(file)
  }
  const chooseImage = file => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2097152) return fail('Thumbnail must be JPEG, PNG or WebP, up to 2 MB')
    setThumbnail(file)
    setRemoveThumbnail(false)
  }
  const capture = async () => {
    const v = videoRef.current
    if (!v?.videoWidth) return fail('Wait for the video preview to load')
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 720 / v.videoWidth)
      canvas.width = v.videoWidth * scale
      canvas.height = v.videoHeight * scale
      canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height)
      canvas.toBlob(blob => { if (blob) chooseImage(new File([blob], 'cover.jpg', { type: 'image/jpeg' })) }, 'image/jpeg', .85)
    } catch (error) { fail(error) }
  }

  const submit = async event => {
    event.preventDefault()
    if (busy) return
    if (!id && !video) return fail('Choose a video before saving a draft or publishing')
    const requestedStatus = event.nativeEvent.submitter?.value || status
    const data = new FormData(event.currentTarget)
    if (video) data.append('video', video)
    if (thumbnail) data.append('thumbnail', thumbnail)
    if (length != null) data.append('duration', String(length))
    data.append('visibility', visibility)
    data.append('status', requestedStatus)
    data.append('removeThumbnail', String(removeThumbnail))
    setBusy(true)
    setProgress(0)
    controller.current = new AbortController()
    try {
      await api[id ? 'put' : 'post'](id ? `/videos/${id}` : '/videos', data, {
        signal: controller.current.signal,
        onUploadProgress: progressEvent => setProgress(Math.min(100, Math.round(progressEvent.loaded * 100 / (progressEvent.total || progressEvent.loaded))))
      })
      toast(requestedStatus === 'DRAFT' ? 'Draft saved' : id ? 'Your reel is updated' : 'Your reel is live')
      navigate('/my-videos')
    } catch (error) {
      if (error.code === 'ERR_CANCELED') toast('Upload request cancelled. Check My videos before retrying.')
      else fail(error)
    } finally { setBusy(false) }
  }

  if (id && existing.loading) return <Loading />
  if (existing.error) return <ErrorState error={existing.error} retry={existing.reload} />
  return <div className="page-content upload-page">
    <PageHeader eyebrow={id ? 'GIVE YOUR REEL A REFRESH' : 'YOUR NEXT GREAT MOMENT'} title={id ? 'Edit your reel.' : 'Put your idea in motion.'} text={id ? 'Update the details, replace your video, or change who can see it.' : 'Save a draft and finish it later, or publish it when it is ready.'} action={<Link to="/my-videos" className="btn-secondary"><ArrowLeft size={16} /> My videos</Link>} />
    <form className="upload-layout" onSubmit={submit} key={id || 'new'}>
      <section className="upload-main">
        <div className="panel">
          <div className="section-heading"><h2>01 <span>Your video</span></h2><span className="pill">MP4 · WEBM</span></div>
          <div className={`drop-zone ${dragging ? 'dragging' : ''}`} onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); if (!busy) chooseVideo(event.dataTransfer.files[0]) }}>
            <span className="upload-symbol"><UploadCloud size={32} /></span>
            <h3>{video ? video.name : 'Drop your next reel here'}</h3>
            <p>MP4 or WebM · Up to 50 MB</p>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current.click()}>{video || id ? 'Replace video' : 'Select video'}</button>
            <input ref={input} type="file" accept="video/mp4,video/webm" hidden onChange={event => chooseVideo(event.target.files[0])} />
            {video && <div className="file-selected"><Check size={15} /> {bytes(video.size)} · Ready to upload</div>}
          </div>
        </div>
        <div className="panel">
          <div className="section-heading"><h2>02 <span>The details</span></h2><span className="muted">Make it yours</span></div>
          <label>Video title <span className="required">*</span><input name="title" placeholder="Give your moment a name" defaultValue={record?.title || ''} maxLength={200} required disabled={busy} /></label>
          <label>Caption<textarea name="caption" placeholder="Tell the story behind your reel. English and Khmer welcome." defaultValue={record?.caption || ''} maxLength={100000} rows={4} disabled={busy} /></label>
          <label>Hashtags<input name="hashtags" placeholder="#creativity #dailyinspiration" defaultValue={record?.hashtags?.map(h => `#${h}`).join(' ') || ''} maxLength={810} disabled={busy} /><small>Separate with spaces or commas. Up to 10 tags. English and Khmer welcome.</small></label>
        </div>
        <div className="panel">
          <div className="section-heading"><h2>03 <span>Publish settings</span></h2><span className="muted">You are in control</span></div>
          <div className="visibility-grid" role="radiogroup" aria-label="Who can see this reel">
            <label className={`visibility-option ${visibility === 'PUBLIC' ? 'selected' : ''}`}><input type="radio" name="visibility-choice" value="PUBLIC" checked={visibility === 'PUBLIC'} onChange={() => setVisibility('PUBLIC')} disabled={busy} /><span className="visibility-icon"><Globe size={17} /></span><span><strong>Public</strong><small>Everyone can discover and watch this reel.</small></span></label>
            <label className={`visibility-option ${visibility === 'PRIVATE' ? 'selected' : ''}`}><input type="radio" name="visibility-choice" value="PRIVATE" checked={visibility === 'PRIVATE'} onChange={() => setVisibility('PRIVATE')} disabled={busy} /><span className="visibility-icon"><Lock size={17} /></span><span><strong>Private</strong><small>Only you can watch this reel.</small></span></label>
          </div>
          <div className="draft-note"><FileText size={16} /><span><strong>Save as draft</strong><small>A draft stays in My videos and never appears in public feeds.</small></span></div>
        </div>
        <div className="panel">
          <div className="section-heading"><h2>04 <span>Cover image</span></h2><span className="muted">Optional</span></div>
          <div className="thumbnail-upload">
            {thumbnailUrl || (record?.thumbnailType && !removeThumbnail) ? <img src={thumbnailUrl || mediaUrl(id, 'thumbnail')} alt="Thumbnail preview" /> : <span className="thumbnail-placeholder"><ImagePlus size={26} /></span>}
            <div><label className="btn-secondary file-button"><ImagePlus size={16} /> Choose thumbnail<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => chooseImage(event.target.files[0])} /></label><p className="muted">JPEG, PNG or WebP · Up to 2 MB</p>{(video || id) && <button type="button" className="text-button" onClick={capture} disabled={busy}><Camera size={15} /> Use current video frame</button>}{(thumbnail || record?.thumbnailType && !removeThumbnail) && <button type="button" className="text-button danger" disabled={busy} onClick={() => { setThumbnail(null); setRemoveThumbnail(true) }}><X size={15} /> Remove cover</button>}</div>
          </div>
        </div>
        <div className="publish-bar"><span className="muted"><ShieldCheck size={16} /> Stored securely in Oracle</span><div className="publish-actions"><Link className="btn-secondary" to="/my-videos" onClick={event => { if (busy) event.preventDefault() }}>Cancel</Link><button className="btn-secondary" type="submit" value="DRAFT" disabled={busy}><FileText size={16} /> Save draft</button><button className="btn-primary" type="submit" value="PUBLISHED" disabled={busy}>{busy ? `Uploading ${progress}%` : id ? 'Update reel' : 'Publish reel'}<UploadCloud size={17} /></button></div></div>
        {busy && <div className="upload-progress" role="status"><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><span>{progress === 100 ? 'Saving your reel in Oracle…' : `Uploading your reel · ${progress}%`}</span><button type="button" className="text-button" onClick={() => controller.current?.abort()}>Cancel request</button></div>}
      </section>
      <aside className="upload-preview"><div className="preview-label"><Film size={16} /> LIVE PREVIEW</div><div className="preview-phone">{videoUrl || id ? <video ref={videoRef} src={videoUrl || mediaUrl(id)} controls playsInline onLoadedMetadata={event => { if (Number.isFinite(event.target.duration)) setLength(event.target.duration) }} /> : <div><Film size={38} /><p>Your next story<br />starts here.</p></div>}</div><div className="preview-facts"><span>Duration<strong>{formatDuration(length || record?.duration)}</strong></span><span>File size<strong>{bytes(video?.size || record?.fileSize)}</strong></span></div><div className="creator-tip"><span className="teal">A LITTLE CREATOR TIP</span><p>Keep it vertical. Start with a moment that makes people stop scrolling.</p><small>9:16 looks great on every feed.</small></div></aside>
    </form>
  </div>
}

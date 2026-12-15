import { useEffect, useState } from 'react'
import { Check, Download, Share2, X } from 'lucide-react'

const isIOSDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandaloneMode = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

export default function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [installed, setInstalled] = useState(() => isStandaloneMode())
  const [helpOpen, setHelpOpen] = useState(false)
  const ios = isIOSDevice()

  useEffect(() => {
    const captureInstallPrompt = event => {
      event.preventDefault()
      setDeferredPrompt(event)
    }
    const markInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
      setHelpOpen(false)
    }
    const displayMode = window.matchMedia?.('(display-mode: standalone)')
    const updateDisplayMode = () => setInstalled(isStandaloneMode())
    window.addEventListener('beforeinstallprompt', captureInstallPrompt)
    window.addEventListener('appinstalled', markInstalled)
    displayMode?.addEventListener?.('change', updateDisplayMode)
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt)
      window.removeEventListener('appinstalled', markInstalled)
      displayMode?.removeEventListener?.('change', updateDisplayMode)
    }
  }, [])

  if (installed) return null

  const install = async () => {
    if (ios || !deferredPrompt) {
      setHelpOpen(true)
      return
    }
    await deferredPrompt.prompt()
    const result = await deferredPrompt.userChoice
    if (result.outcome === 'accepted') setInstalled(true)
    setDeferredPrompt(null)
  }

  const openShare = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'ReelLab', text: 'Add ReelLab to your Home Screen', url: window.location.href })
    } catch { /* The user may close the native share sheet. */ }
    setHelpOpen(true)
  }

  return <>
    <button className="pwa-install-trigger" type="button" onClick={install} aria-label={ios ? 'Add ReelLab to your Home Screen' : 'Install ReelLab'}>
      {ios ? <Share2 size={17}/> : <Download size={17}/>}<span>{ios ? 'Add to Home Screen' : 'Install app'}</span>
    </button>
    {helpOpen && <div className="pwa-install-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
      <section className="pwa-install-dialog" role="dialog" aria-modal="true" aria-labelledby="pwa-install-title">
        <header><div className="pwa-install-heading"><span className="pwa-install-icon">{ios ? <Share2 size={19}/> : <Download size={19}/>}</span><div><p className="eyebrow">REELLLAB APP</p><h2 id="pwa-install-title">Keep ReelLab close.</h2></div></div><button className="icon-btn" type="button" aria-label="Close install instructions" onClick={() => setHelpOpen(false)}><X size={19}/></button></header>
        {ios ? <>
          <p className="pwa-install-lead">Install ReelLab on your iPhone or iPad for a faster, app-like experience.</p>
          <ol className="pwa-install-steps"><li><span>1</span><p>Tap the <strong>Share</strong> button in Safari.</p></li><li><span>2</span><p>Choose <strong>Add to Home Screen</strong>.</p></li><li><span>3</span><p>Tap <strong>Add</strong> to finish.</p></li></ol>
          {navigator.share && <button className="btn-primary pwa-share-button" type="button" onClick={openShare}><Share2 size={16}/> Open Share menu</button>}
        </> : <>
          <p className="pwa-install-lead">Use ReelLab like an app with a shortcut on your phone or desktop.</p>
          <ol className="pwa-install-steps"><li><span>1</span><p>Open your browser menu <strong>⋮</strong>.</p></li><li><span>2</span><p>Choose <strong>Install ReelLab</strong> or <strong>Add to Home screen</strong>.</p></li><li><span>3</span><p>Confirm <strong>Install</strong>.</p></li></ol>
          <p className="pwa-install-note"><Check size={15}/> Your account and videos stay connected.</p>
        </>}
      </section>
    </div>}
  </>
}

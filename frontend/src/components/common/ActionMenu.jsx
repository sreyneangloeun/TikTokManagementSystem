import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'

export default function ActionMenu({ label, className = 'table-menu', children }) {
  const ref = useRef(null), [position, setPosition] = useState(null)
  useEffect(() => {
    const close = e => { if (!ref.current?.contains(e.target)) ref.current?.removeAttribute('open') }
    const escape = e => { if (e.key === 'Escape') { ref.current?.removeAttribute('open'); ref.current?.querySelector('summary')?.focus() } }
    const scroll = () => ref.current?.removeAttribute('open')
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', scroll)
    window.addEventListener('scroll', scroll, true)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); window.removeEventListener('resize', scroll); window.removeEventListener('scroll', scroll, true) }
  }, [])
  const toggle = e => {
    if (!e.currentTarget.open) { setPosition(null); return }
    const rect = ref.current.querySelector('summary').getBoundingClientRect()
    const menu = ref.current.querySelector('.dropdown-menu-custom')
    setPosition({ position: 'fixed', right: 'auto', bottom: 'auto',
      left: Math.max(8, Math.min(rect.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8)),
      top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - menu.offsetHeight - 8)), zIndex: 150 })
  }
  return <details ref={ref} className={className} onToggle={toggle}><summary aria-label={label}><MoreHorizontal size={20}/></summary><div className="dropdown-menu-custom" style={position || { visibility: 'hidden' }}>{children}</div></details>
}

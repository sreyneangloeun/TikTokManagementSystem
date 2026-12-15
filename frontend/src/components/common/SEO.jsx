import { useEffect } from 'react'

export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://reellab.site').replace(/\/$/, '')
export const SITE_NAME = 'ReelLab'
export const DEFAULT_DESCRIPTION = 'ReelLab is a creator-first short-video community for sharing original ideas, discovering new perspectives, and connecting through reels.'
export const DEFAULT_IMAGE = '/og-image.svg'

const absoluteUrl = value => {
  if (!value) return SITE_URL
  if (/^https?:\/\//i.test(value)) return value
  return `${SITE_URL}/${String(value).replace(/^\//, '')}`
}

const setMeta = (attribute, name, content) => {
  let element = document.head.querySelector(`meta[${attribute}="${name}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, name)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

const setLink = (rel, href) => {
  let element = document.head.querySelector(`link[rel="${rel}"]`)
  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', rel)
    document.head.appendChild(element)
  }
  element.setAttribute('href', href)
}

export default function SEO({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  noindex = false,
  image = DEFAULT_IMAGE,
  type = 'website',
  schema,
}) {
  useEffect(() => {
    const canonicalPath = path.split('?')[0] || '/'
    const canonical = absoluteUrl(canonicalPath)
    const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | Create. Connect. Share.`
    const socialImage = absoluteUrl(image)

    document.title = fullTitle
    setMeta('name', 'description', description)
    setMeta('name', 'robots', noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large')
    setMeta('name', 'googlebot', noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large')
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:url', canonical)
    setMeta('property', 'og:image', socialImage)
    setMeta('property', 'og:image:alt', `${SITE_NAME} — ${description}`)
    setMeta('property', 'og:site_name', SITE_NAME)
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', socialImage)
    setLink('canonical', canonical)

    const existing = document.head.querySelector('#reellab-jsonld')
    if (existing) existing.remove()
    const script = document.createElement('script')
    script.id = 'reellab-jsonld'
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(schema || {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: fullTitle,
      description,
      url: canonical,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
    })
    document.head.appendChild(script)

    return () => { if (script.isConnected) script.remove() }
  }, [description, image, noindex, path, schema, title, type])

  return null
}

export { absoluteUrl }

import { useEffect } from 'react'

const BASE_TITLE = 'Mera — montažni objekti po meri'

function metaTag(name) {
  let tag = document.head.querySelector(`meta[name="${name}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', name)
    document.head.appendChild(tag)
  }
  return tag
}

// Naslov i opis strane za pretraživače; noindex dok vlasnik ne pregleda tekst.
export function useMeta({ title, description, noindex = false }) {
  useEffect(() => {
    const description0 = metaTag('description').getAttribute('content')
    document.title = title ? `${title} | Mera` : BASE_TITLE
    if (description) metaTag('description').setAttribute('content', description)
    const robots = metaTag('robots')
    robots.setAttribute('content', noindex ? 'noindex, follow' : 'index, follow')
    return () => {
      document.title = BASE_TITLE
      if (description0) metaTag('description').setAttribute('content', description0)
      robots.setAttribute('content', 'index, follow')
    }
  }, [title, description, noindex])
}

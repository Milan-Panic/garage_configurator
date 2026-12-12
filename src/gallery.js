import { useEffect, useState } from 'react'

// Fotografije završenih objekata iz ocena stvarnih kupaca. Bez izmišljenih slika:
// dok nema nijedne, deo na naslovnoj se ne prikazuje.
export function useGallery() {
  return useGalleryData()?.items ?? null
}

// Fotografije iz ocena i radovi koje su izvođači sami poslali.
export function useGalleryData() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let stop = false
    fetch('/api/gallery')
      .then((response) => (response.ok ? response.json() : {}))
      .then((payload) => !stop && setData({ items: payload.items || [], works: payload.works || [] }))
      .catch(() => !stop && setData({ items: [], works: [] }))
    return () => {
      stop = true
    }
  }, [])
  return data
}

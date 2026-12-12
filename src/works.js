// Vrste objekata za radove izvođača; iste kao kategorije gotovih modela, plus samo konstrukcija.
export const WORK_CATEGORIES = [
  { id: 'garaze', name: 'Garaže' },
  { id: 'nadstresnice', name: 'Nadstrešnice' },
  { id: 'terase', name: 'Terase i ulazi' },
  { id: 'ostave', name: 'Ostave i šupe' },
  { id: 'radionice', name: 'Radionice' },
  { id: 'servis', name: 'Auto-servisi' },
  { id: 'magacini', name: 'Hale i magacini' },
  { id: 'poljoprivreda', name: 'Poljoprivreda' },
  { id: 'poslovni', name: 'Kancelarije i lokali' },
  { id: 'hobi', name: 'Teretane i druženje' },
  { id: 'konstrukcija', name: 'Čelične konstrukcije' },
]

export const workCategoryName = (id) => WORK_CATEGORIES.find((entry) => entry.id === id)?.name || ''

// three.js je najveći deo sajta. Učitava se tek kad strana zaista prikazuje 3D,
// pa se naslovna, katalog i ostale strane otvaraju brže na sporoj mreži.
export const loadView = () => import('./components/GarageView')
export const loadCanvas = () => import('./components/GarageCanvas')

// Kad se strana smiri, 3D se tiho učita unapred, da konfigurator posle odmah radi.
// Ne radi se kad je u telefonu uključena ušteda podataka.
export function prefetch3D() {
  if (typeof window === 'undefined' || navigator.connection?.saveData) return
  const start = () => {
    loadCanvas()
    loadView()
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 4000 })
  else setTimeout(start, 2500)
}

// three.js je najveći deo sajta. Učitava se tek kad strana zaista prikazuje 3D,
// pa se naslovna, katalog i ostale strane otvaraju brže na sporoj mreži.
export const loadView = () => import('./components/GarageView')
export const loadCanvas = () => import('./components/GarageCanvas')

// 3D se preuzima odmah po pokretanju, uporedo sa učitavanjem naloga i projekata,
// a ne tek kad se strana nacrta. Tekst strane ga ne čeka.
// Uz uključenu uštedu podataka preuzima se tek kad ga strana zatraži.
export function prefetch3D() {
  if (typeof window === 'undefined' || navigator.connection?.saveData) return
  loadView()
  loadCanvas()
}

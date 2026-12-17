import { PRIVACY_PATH, TERMS_PATH } from '../legal'

// Kratka napomena ispod obrazaca. Linkovi se otvaraju u novom tabu da se ne izgubi ono što je upisano.
export function LegalNote({ children, className = 'text-xs text-stone-500' }) {
  return (
    <p className={className}>
      {children}{children ? ' ' : ''}Više u{' '}
      <a href={TERMS_PATH} target="_blank" rel="noopener" className="underline">
        uslovima korišćenja
      </a>{' '}
      i{' '}
      <a href={PRIVACY_PATH} target="_blank" rel="noopener" className="underline">
        politici privatnosti
      </a>
      .
    </p>
  )
}

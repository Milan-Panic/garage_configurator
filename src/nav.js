import { useEffect, useState } from 'react'

export const ROUTES = [
  { path: '/', label: 'Početna', main: true },
  { path: '/modeli', label: 'Gotovi modeli', main: true },
  { path: '/konfigurator', label: 'Konfigurator', main: true },
  { path: '/majstori', label: 'Majstori', main: true },
  { path: '/dozvole', label: 'Dozvole', main: true },
]

// Put do ponude u četiri koraka. Koraci su postojeće strane, pa može da se ide i napred i nazad.
export const FLOW = [
  { path: '/konfigurator', name: 'Objekat', hint: 'Mere, boje i oprema' },
  { path: '/racunica', name: 'Računica', hint: 'Posao, materijal i cena' },
  { path: '/ponuda', name: 'Pregled', hint: 'Crteži i PDF' },
  { path: '/majstori', name: 'Podaci', hint: 'Upit, besplatno i bez obaveze' },
]

const listeners = new Set()

export function usePath() {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname))

  useEffect(() => {
    const sync = () => setPath(normalizePath(window.location.pathname))
    listeners.add(sync)
    window.addEventListener('popstate', sync)
    return () => {
      listeners.delete(sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  return path
}

export function navigate(path) {
  const next = normalizePath(path)
  if (normalizePath(window.location.pathname) === next) return
  window.history.pushState({}, '', next)
  listeners.forEach((listener) => listener())
}

function normalizePath(path) {
  if (!path || path === '/') return '/'
  return path.replace(/\/+$/, '')
}

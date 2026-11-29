import { useEffect, useState } from 'react'

export const ROUTES = [
  { path: '/', label: 'Početna', main: true },
  { path: '/modeli', label: 'Gotovi modeli', main: true },
  { path: '/konfigurator', label: 'Konfigurator', main: true },
  { path: '/majstori', label: 'Majstori', main: true },
  { path: '/dozvole', label: 'Dozvole', main: true },
  { path: '/paketi', label: 'Paketi', main: true },
]

// Prijava za majstore i dobavljače materijala: nije u glavnom meniju, nego u burger meniju i podnožju.
// Nalog im otvara Mera (poziv iz admina), pa ovde nema registracije.
export const PORTALS = [
  { path: '/radionica', label: 'Prijava za majstore' },
  { path: '/partner', label: 'Prijava za dobavljače materijala' },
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

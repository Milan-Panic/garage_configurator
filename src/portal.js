import { useEffect, useState } from 'react'

// Majstor i dobavljač materijala prijavljuju se istim dugmetom kao kupci,
// ali dobijaju samo pristup svom portalu. Pristup se pamti u pregledaču po ulozi.
export const PORTAL_KEYS = { craftsman: 'mera-workshop-token', partner: 'mera-partner-token' }
export const PORTAL_PATHS = { craftsman: '/radionica', partner: '/partner' }
const EVENT = 'mera-portal'

export function notifyPortal() {
  window.dispatchEvent(new Event(EVENT))
}

export function readPortal() {
  try {
    return ['craftsman', 'partner'].find((role) => localStorage.getItem(PORTAL_KEYS[role])) ?? null
  } catch {
    return null
  }
}

export function enterPortal(role, token) {
  try {
    localStorage.setItem(PORTAL_KEYS[role], token)
  } catch {
    // Bez localStorage portal traži prijavu posle osvežavanja.
  }
  notifyPortal()
}

// Uloga prijavljenog majstora ili dobavljača, ažurna posle prijave i odjave.
export function usePortal() {
  const [role, setRole] = useState(readPortal)
  useEffect(() => {
    const update = () => setRole(readPortal())
    window.addEventListener(EVENT, update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [])
  return role
}

// Za stranu portala: kad se neko prijavi preko zajedničkog prozora, strana preuzme novi pristup.
export function onPortalChange(callback) {
  window.addEventListener(EVENT, callback)
  return () => window.removeEventListener(EVENT, callback)
}

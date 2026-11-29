// Upit bez naloga: server daje tajni ključ koji je i link za praćenje. Pamti se u pregledaču,
// a posle prijave upiti prelaze na nalog.
const KEY = 'mera-guest-key'
const VALID = /^gost-[a-f0-9]{24}$/

export function readGuestKey() {
  try {
    const value = localStorage.getItem(KEY) || ''
    return VALID.test(value) ? value : ''
  } catch {
    return ''
  }
}

export function writeGuestKey(value) {
  if (!VALID.test(String(value || ''))) return
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Bez localStorage ostaje link iz imejla.
  }
}

export function trackUrl(key) {
  return `${window.location.origin}/pracenje/${key}`
}

export async function claimGuestInquiries() {
  const key = readGuestKey()
  if (!key) return 0
  const response = await fetch('/api/customer/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })
  if (!response.ok) return 0
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nije bitno.
  }
  return (await response.json()).moved || 0
}

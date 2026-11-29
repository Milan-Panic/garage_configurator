// Deljenje crteža: server čuva kopiju i daje kratak link koji otvara isti objekat u konfiguratoru.
export async function createShareLink(scene, name, channel) {
  const response = await fetch('/api/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scene, name, channel }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'Link nije napravljen.')
  return `${window.location.origin}/deljeno/${payload.id}`
}

// Viber prima tekst sa linkom preko svoje adrese; radi besplatno na telefonu i na računaru gde je Viber instaliran.
export function viberUrl(text) {
  return `viber://forward?text=${encodeURIComponent(text)}`
}

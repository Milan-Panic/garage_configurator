import { useState } from 'react'
import { Copy, Share2, X } from 'lucide-react'
import { createShareLink, viberUrl } from '../share'

// Pošalji crtež na Viber: link otvara isti objekat u konfiguratoru, a na telefonu ide i slika pogleda.
// Sve je besplatno: Viber adresa za prosleđivanje i deljenje iz pregledača, bez plaćenog servisa.
export function ShareDialog({ scene, name, getImage, onClose }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const title = name || 'Moj objekat'
  const text = (url) => `${title}: pogledaj objekat u 3D i okvirnu cenu na Meri. ${url}`

  async function ensureLink(channel) {
    if (link) return link
    setBusy(true)
    try {
      const url = await createShareLink(scene, title, channel)
      setLink(url)
      return url
    } finally {
      setBusy(false)
    }
  }

  async function viber() {
    setNote('')
    try {
      const url = await ensureLink('viber')
      window.location.href = viberUrl(text(url))
      setNote('Ako se Viber nije otvorio, kopiraj link ispod i nalepi ga u poruku.')
    } catch (error) {
      setNote(error.message)
    }
  }

  async function share() {
    setNote('')
    try {
      const url = await ensureLink('share')
      const blob = await getImage?.()
      const file = blob ? new File([blob], `${title.replace(/[^\p{L}\p{N}-]+/gu, '-').toLowerCase() || 'objekat'}.png`, { type: 'image/png' }) : null
      const data = { title, text: text(url) }
      if (file && navigator.canShare?.({ files: [file] })) data.files = [file]
      await navigator.share(data)
    } catch (error) {
      if (error?.name !== 'AbortError') setNote(error.message || 'Deljenje nije uspelo.')
    }
  }

  async function copy() {
    setNote('')
    try {
      const url = await ensureLink('copy')
      await navigator.clipboard.writeText(text(url))
      setNote('Kopirano. Nalepi u poruku.')
    } catch {
      setNote('Kopiranje nije uspelo. Označi link ispod i kopiraj ga.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="Pošalji crtež">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl leading-tight font-bold text-stone-950">Pošalji crtež</h2>
          <button type="button" onClick={onClose} aria-label="Zatvori" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm text-stone-700">Ko otvori link vidi isti objekat u 3D i okvirnu cenu, i može da ga menja kod sebe. Tvoj crtež ostaje kakav jeste.</p>
        <div className="mt-4 grid gap-2">
          <button type="button" disabled={busy} onClick={viber} className="flex items-center justify-center gap-2 rounded-xl bg-[#7360f2] px-4 py-3 font-semibold text-white disabled:opacity-60">
            Pošalji na Viber
          </button>
          {typeof navigator !== 'undefined' && navigator.share && (
            <button type="button" disabled={busy} onClick={share} className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 py-3 font-semibold text-stone-900 disabled:opacity-60">
              <Share2 size={18} />
              Podeli sa slikom (Viber, WhatsApp…)
            </button>
          )}
          <button type="button" disabled={busy} onClick={copy} className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 py-3 font-semibold text-stone-900 disabled:opacity-60">
            <Copy size={18} />
            Kopiraj link
          </button>
        </div>
        {link && <input readOnly value={link} onFocus={(event) => event.target.select()} className="mt-3 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm" />}
        {note && <p className="mt-2 text-sm text-stone-600">{note}</p>}
      </div>
    </div>
  )
}

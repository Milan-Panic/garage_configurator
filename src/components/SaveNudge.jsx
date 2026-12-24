import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { ACCOUNT_PERKS } from '../account'

// Kupcu bez naloga, posle malo rada u konfiguratoru, nudi nalog da ne izgubi crtež.
// Pojavljuje se najviše dva puta, drugi put tek posle tri dana.
const KEY = 'mera-save-nudge'
const MIN_EDITS = 6
const MIN_SECONDS = 120
const AGAIN_MS = 3 * 24 * 3600 * 1000

function readSeen() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null')
    return value && typeof value.count === 'number' ? value : { count: 0, at: 0 }
  } catch {
    return { count: 0, at: 0 }
  }
}

function writeSeen(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Bez pamćenja se samo ponovo pojavi.
  }
}

function allowed() {
  const seen = readSeen()
  return seen.count === 0 || (seen.count === 1 && Date.now() - seen.at >= AGAIN_MS)
}

export function SaveNudge({ scene, enabled, onCreate }) {
  const [open, setOpen] = useState(false)
  const edits = useRef(0)
  const seconds = useRef(0)
  const lastEdit = useRef(0)
  const first = useRef(true)

  // Izmena se broji najviše jednom u dve sekunde, da jedno vučenje klizača ne bude deset izmena.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const now = Date.now()
    if (now - lastEdit.current > 2000) edits.current += 1
    lastEdit.current = now
  }, [scene])

  useEffect(() => {
    if (!enabled || open || !allowed()) return undefined
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      seconds.current += 5
      if (seconds.current >= MIN_SECONDS && edits.current >= MIN_EDITS && Date.now() - lastEdit.current > 1500) {
        const seen = readSeen()
        writeSeen({ count: seen.count + 1, at: Date.now() })
        setOpen(true)
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [enabled, open])

  if (!open || !enabled) return null

  return (
    <aside
      role="dialog"
      aria-label="Sačuvaj objekat na nalog"
      className="no-print fixed inset-x-3 top-[7.5rem] z-40 rounded-xl bg-white p-4 text-sm shadow-2xl ring-1 ring-stone-200 md:inset-x-auto md:top-auto md:right-5 md:bottom-5 md:w-80"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-base font-semibold text-stone-950">Sačuvaj ovaj objekat</p>
        <button type="button" aria-label="Zatvori" onClick={() => setOpen(false)} className="-m-1.5 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
          <X size={16} />
        </button>
      </div>
      <p className="mt-1 leading-relaxed text-stone-600">
        Crtež se sada pamti samo u ovom pregledaču. Ako obrišeš njegove podatke ili pređeš na drugi uređaj, rad se gubi.
      </p>
      <ul className="mt-2 space-y-1 text-stone-800">
        {ACCOUNT_PERKS.map((perk) => (
          <li key={perk} className="flex gap-2">
            <Check size={15} className="mt-0.5 shrink-0 text-emerald-600" />
            {perk}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            onCreate()
          }}
          className="btn-tape flex-1 px-3 py-2 text-sm"
        >
          Napravi nalog, besplatno
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm text-stone-600 hover:bg-stone-100">
          Kasnije
        </button>
      </div>
    </aside>
  )
}

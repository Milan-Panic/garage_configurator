import { useEffect, useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { navigate } from '../nav'
import { shrinkPhoto } from '../photo'
import { WORK_CATEGORIES, workCategoryName } from '../works'

// Fotografije radova izvođača, sa vrstom objekta i mestom.
export function WorksGrid({ works, showTarget = false }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {works.map((item) => {
        const profile = `/${item.kind === 'partner' ? 'firma' : 'majstor'}/${item.targetId}`
        return (
          <li key={item.id} className={`overflow-hidden rounded-xl bg-white ring-1 ring-stone-200 ${item.hidden ? 'opacity-60' : ''}`}>
            <a href={item.photo} target="_blank" rel="noreferrer">
              <img src={item.photo} alt={item.caption || workCategoryName(item.category)} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </a>
            <div className="p-2.5 text-sm">
              <p className="text-xs font-semibold text-stone-500">{workCategoryName(item.category)}</p>
              {item.caption && <p className="mt-0.5 line-clamp-2 text-stone-800">{item.caption}</p>}
              <p className="mt-1 text-xs text-stone-500">
                {item.city}
                {showTarget && (
                  <>
                    {item.city ? ' · ' : ''}
                    <a href={profile} onClick={(event) => { event.preventDefault(); navigate(profile) }} className="underline">
                      {item.targetName || 'izvođač'}
                    </a>
                  </>
                )}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// Portal firme ili majstora: dodavanje i brisanje fotografija sopstvenih radova.
export function WorksManager({ base, token }) {
  const [works, setWorks] = useState([])
  const [category, setCategory] = useState('')
  const [caption, setCaption] = useState('')
  const [city, setCity] = useState('')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }

  useEffect(() => {
    let stop = false
    fetch(base, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : { works: [] }))
      .then((payload) => !stop && setWorks(payload.works || []))
      .catch(() => {})
    return () => {
      stop = true
    }
  }, [base, token])

  async function send(request) {
    setBusy(true)
    setProblem('')
    try {
      const response = await request
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Nije sačuvano.')
      setWorks(payload.works || [])
      return true
    } catch (error) {
      setProblem(error.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (!photo) return setProblem('Dodaj fotografiju.')
    if (!category) return setProblem('Izaberi vrstu objekta.')
    const done = await send(fetch(base, { method: 'POST', headers, body: JSON.stringify({ photo, category, caption, city }) }))
    if (done) {
      setPhoto(null)
      setCaption('')
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="grid gap-2 rounded-xl border border-stone-300 bg-white p-4 text-sm sm:grid-cols-2">
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-stone-400 px-3 py-2 text-stone-800 hover:bg-stone-50 sm:col-span-2">
          {photo ? <img src={photo} alt="" className="h-14 w-20 rounded object-cover" /> : <Camera size={16} />}
          {photo ? 'Zameni fotografiju' : 'Dodaj fotografiju objekta koji si uradio'}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) shrinkPhoto(file).then(setPhoto).catch(() => setProblem('Fotografija nije mogla da se učita.'))
            }}
          />
        </label>
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-stone-300 px-3 py-2">
          <option value="">Vrsta objekta…</option>
          {WORK_CATEGORIES.map((entry) => (
            <option key={entry.id} value={entry.id}>{entry.name}</option>
          ))}
        </select>
        <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={60} placeholder="Mesto, npr. Kraljevo" className="rounded-lg border border-stone-300 px-3 py-2" />
        <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={140} placeholder="Kratak opis, npr. Hala 12 × 20 m, rešetke i Z rožnjače" className="rounded-lg border border-stone-300 px-3 py-2 sm:col-span-2" />
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={busy} className="rounded-lg bg-stone-900 px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? 'Šaljem…' : 'Dodaj u radove'}
          </button>
          <span className="text-xs text-stone-500">Samo tvoji radovi i fotografije na koje imaš pravo. Admin može da skloni fotografiju koja nije objekat.</span>
        </div>
        {problem && <p className="text-xs text-red-700 sm:col-span-2">{problem}</p>}
      </form>
      {works.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {works.map((item) => (
            <li key={item.id} className={`relative overflow-hidden rounded-lg ring-1 ring-stone-200 ${item.hidden ? 'opacity-50' : ''}`}>
              <img src={item.photo} alt="" className="aspect-[4/3] w-full object-cover" />
              <p className="truncate bg-white px-2 py-1 text-xs text-stone-700">{item.hidden ? 'Sklonjeno · ' : ''}{workCategoryName(item.category)}</p>
              <button
                type="button"
                aria-label="Obriši fotografiju"
                disabled={busy}
                onClick={() => send(fetch(`${base}/${encodeURIComponent(item.id)}`, { method: 'DELETE', headers }))}
                className="absolute top-1 right-1 rounded-full bg-white/90 p-1 text-stone-700 shadow"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

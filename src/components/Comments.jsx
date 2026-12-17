import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { LegalNote } from './LegalNote'

const day = (value) => new Date(value).toLocaleDateString('sr-Latn-RS', { day: 'numeric', month: 'long', year: 'numeric' })

// Pitanja i iskustva ispod dozvola i vodiča. Poruka se vidi tek kad je Mera odobri, uz odgovor ako ga ima.
export function Comments({ topic, title = 'Pitanja i iskustva' }) {
  const [comments, setComments] = useState([])
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [body, setBody] = useState('')
  const [trap, setTrap] = useState('')
  const [state, setState] = useState('idle')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let stop = false
    fetch(`/api/comments?topic=${encodeURIComponent(topic)}`)
      .then((response) => (response.ok ? response.json() : { comments: [] }))
      .then((payload) => !stop && setComments(payload.comments || []))
      .catch(() => {})
    return () => {
      stop = true
    }
  }, [topic])

  async function submit(event) {
    event.preventDefault()
    setProblem('')
    setState('sending')
    try {
      const response = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, name, city, body, website: trap }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || 'Poruka nije poslata.')
      setBody('')
      setState('sent')
    } catch (error) {
      setProblem(error.message)
      setState('idle')
    }
  }

  return (
    <section className="mt-10">
      <h2 className="flex items-center gap-2 text-2xl font-semibold text-stone-950">
        <MessageCircle size={22} className="text-stone-500" />
        {title}
      </h2>
      <p className="mt-1 text-sm text-stone-600">Pitaj ili napiši kako je prošlo kod tebe. Poruke čita Mera i objavljuje ih uz odgovor. Ne piši telefon ni adresu.</p>

      {comments.length > 0 && (
        <ul className="mt-4 space-y-3">
          {comments.map((item) => (
            <li key={item.id} className="rounded-xl bg-white p-4 text-sm ring-1 ring-stone-200">
              <p className="whitespace-pre-line text-stone-800">{item.body}</p>
              <p className="mt-1 text-xs text-stone-500">
                {item.name}
                {item.city ? `, ${item.city}` : ''} · {day(item.createdAt)}
              </p>
              {item.reply && (
                <div className="mt-3 rounded-lg bg-stone-50 p-3 ring-1 ring-stone-200">
                  <p className="text-xs font-semibold text-stone-900">Odgovor Mere</p>
                  <p className="mt-1 whitespace-pre-line text-stone-800">{item.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {state === 'sent' ? (
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">Hvala. Poruka će se pojaviti ovde kad je pročitamo, uz odgovor.</p>
      ) : (
        <form onSubmit={submit} className="mt-4 grid gap-2 rounded-xl bg-white p-4 text-sm ring-1 ring-stone-200 sm:grid-cols-2">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} required placeholder="Ime" className="rounded-lg border border-stone-300 px-3 py-2" />
          <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={60} placeholder="Mesto (nije obavezno)" className="rounded-lg border border-stone-300 px-3 py-2" />
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={1500}
            required
            rows={3}
            placeholder="Tvoje pitanje ili iskustvo"
            className="rounded-lg border border-stone-300 px-3 py-2 sm:col-span-2"
          />
          {/* Polje koje ljudi ne vide; popunjavaju ga samo programi za spam. */}
          <input value={trap} onChange={(event) => setTrap(event.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={state === 'sending'} className="rounded-lg bg-stone-900 px-4 py-2 font-medium text-white disabled:opacity-50">
              {state === 'sending' ? 'Šaljem…' : 'Pošalji'}
            </button>
            {problem && <span className="text-red-700">{problem}</span>}
          </div>
          <LegalNote className="text-xs text-stone-500 sm:col-span-2">Komentar se objavljuje sa imenom i mestom koje upišeš, posle odobrenja.</LegalNote>
        </form>
      )}
    </section>
  )
}

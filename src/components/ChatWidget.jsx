import { useEffect, useRef, useState } from 'react'
import { Send, X } from 'lucide-react'
import { navigate } from '../nav'
import { PRIVACY_PATH } from '../legal'

const HELLO = 'Zdravo! Pitaj me kako radi Mera, šta ulazi u cenu ili da li ti treba dozvola.'
const SUGGESTIONS = ['Kako da dobijem ponudu?', 'Šta nije u ceni?', 'Da li mi treba dozvola?']

// Putanje koje asistent sme da pomene postaju linkovi; sve ostalo ostaje običan tekst.
const PAGES = /(\/(?:konfigurator|modeli|racunica|ponuda|majstori|dozvole|vodici|nalog)(?![\w/-]))/

function Text({ children }) {
  return children.split(PAGES).map((part, index) =>
    index % 2 ? (
      <a
        key={index}
        href={part}
        onClick={(event) => {
          event.preventDefault()
          navigate(part)
        }}
        className="font-semibold text-accent-600 underline"
      >
        {part}
      </a>
    ) : (
      part
    ),
  )
}

// Radnik: ravan znak bez lica, glava i žuti šlem sa čekićem. Beli obrub ga odvaja od svake pozadine.
const HEAD = 'M10 22h20v5a10 10 0 0 1-20 0z'
const HELMET = 'M6 19.5a14 15.5 0 0 1 28 0h1.5a2 2 0 0 1 0 4h-31a2 2 0 0 1 0-4z'

function WorkerIcon() {
  return (
    <svg viewBox="0 0 40 40" className="size-10" aria-hidden="true">
      <path d={HEAD + HELMET} fill="white" stroke="white" strokeWidth="3" strokeLinejoin="round" />
      <path d={HEAD} fill="var(--color-stone-700)" />
      <path d={HELMET} fill="var(--color-tape)" />
      <path d="M13.5 7.5h9q4 0 5.5 4-2.5-1.5-5.5-1.2V11h-1.2v9h-2.8v-9h-5z" transform="rotate(30 20 13)" fill="var(--color-stone-900)" />
    </svg>
  )
}

// Razgovor živi samo dok je strana otvorena: ne čuva se ni u pregledaču ni na serveru.
export function ChatWidget({ hidden }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef(null)
  const input = useRef(null)
  const panel = useRef(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  // Klik van prozora ga spušta; razgovor i započeta poruka ostaju.
  useEffect(() => {
    if (!open) return
    const close = (event) => {
      if (panel.current && !panel.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close, true)
    return () => document.removeEventListener('pointerdown', close, true)
  }, [open])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages, busy, open])

  if (hidden) return null

  async function send(value) {
    const message = value.trim()
    if (!message || busy) return
    const history = messages.filter((entry) => !entry.failed).map(({ role, content }) => ({ role, content }))
    setText('')
    setBusy(true)
    setMessages((current) => [...current, { role: 'user', content: message }])
    let answer
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history }),
      })
      const data = await response.json()
      answer = response.ok ? { role: 'assistant', content: data.reply } : { role: 'assistant', content: data.error, failed: true }
    } catch {
      answer = { role: 'assistant', content: 'Nema veze sa serverom. Pokušaj ponovo.', failed: true }
    }
    setMessages((current) => [...current, answer])
    setBusy(false)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="no-print group fixed right-3 bottom-3 z-30 flex cursor-pointer flex-col items-center gap-0.5 text-xs leading-tight font-bold text-stone-900"
      >
        <span className="transition-transform group-hover:-translate-y-0.5">
          <WorkerIcon />
        </span>
        {/* Bez pozadine; svetli obrub drži natpis čitljivim i preko tamnog podnožja. */}
        <span style={{ WebkitTextStroke: '3px white', paintOrder: 'stroke fill' }}>Pitaj Meru</span>
      </button>
    )
  }

  return (
    <aside
      ref={panel}
      role="dialog"
      aria-label="Asistent"
      onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
      className="no-print fixed inset-x-3 bottom-3 z-30 flex h-[min(32rem,calc(100dvh-5rem))] flex-col overflow-hidden rounded-xl bg-white text-sm shadow-2xl ring-1 ring-stone-300 sm:left-auto sm:w-96"
    >
      <div className="flex items-center justify-between bg-stone-900 px-4 py-2.5 text-white">
        <p className="font-semibold">Asistent</p>
        <button type="button" aria-label="Zatvori" onClick={() => setOpen(false)} className="-m-1.5 rounded-lg p-1.5 text-stone-300 hover:bg-white/10 hover:text-white">
          <X size={18} />
        </button>
      </div>
      <div ref={list} aria-live="polite" className="flex-1 space-y-2.5 overflow-y-auto bg-stone-50 p-3 leading-relaxed">
        <p className="mr-8 rounded-xl bg-white px-3 py-2 text-stone-800 ring-1 ring-stone-200">{HELLO}</p>
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((entry) => (
              <button key={entry} type="button" onClick={() => send(entry)} className="rounded-lg bg-white px-2.5 py-1.5 text-accent-600 ring-1 ring-stone-300 hover:bg-stone-100">
                {entry}
              </button>
            ))}
          </div>
        )}
        {messages.map((entry, index) => (
          <p
            key={index}
            className={`rounded-xl px-3 py-2 break-words whitespace-pre-line ${entry.role === 'user' ? 'ml-8 bg-stone-900 text-white' : 'mr-8 bg-white text-stone-800 ring-1 ring-stone-200'}`}
          >
            {entry.role === 'user' ? entry.content : <Text>{entry.content}</Text>}
          </p>
        ))}
        {busy && <p className="mr-8 px-3 py-2 text-stone-500">Piše…</p>}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          send(text)
        }}
        className="border-t border-stone-200 p-3"
      >
        <div className="flex gap-2">
          <input
            ref={input}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            aria-label="Tvoje pitanje"
            placeholder="Napiši pitanje"
            className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-base"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Pošalji" className="btn-tape px-3 disabled:opacity-50">
            <Send size={18} />
          </button>
        </div>
        <p className="mt-2 text-xs text-stone-500">
          Odgovara AI i može da pogreši. Ne upisuj lične podatke.{' '}
          <a href={PRIVACY_PATH} target="_blank" rel="noopener" className="underline">
            Privatnost
          </a>
        </p>
      </form>
    </aside>
  )
}

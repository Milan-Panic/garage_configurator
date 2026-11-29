import { useState } from 'react'
import { Copy, Mail } from 'lucide-react'
import { PasswordInput } from '../components/PasswordInput'
import { SKILLS } from './craftsmen'

const STATE = { open: 'čeka', used: 'iskorišćen', revoked: 'povučen', expired: 'istekao' }

// Poziv za nalog: link stiže na imejl, a admin ga vidi i može da ga prosledi i sam (npr. Viberom).
export function InviteBox({ token, kind, invites, onInvites }) {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [result, setResult] = useState(null)
  const [problem, setProblem] = useState('')
  const who = kind === 'craftsman' ? 'majstora' : 'dobavljača materijala'

  async function send(event) {
    event.preventDefault()
    setProblem('')
    setResult(null)
    const response = await fetch('/api/admin/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind, email, name }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) return setProblem(payload.error || 'Poziv nije napravljen.')
    setResult(payload)
    onInvites(payload.invites || [])
    setEmail('')
    setName('')
  }

  async function revoke(inviteToken) {
    const response = await fetch(`/api/admin/invites/${inviteToken}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    const payload = await response.json().catch(() => ({}))
    if (response.ok) onInvites(payload.invites || [])
  }

  const mine = invites.filter((invite) => invite.kind === kind)
  const link = (inviteToken) => `${window.location.origin}/poziv/${inviteToken}`

  return (
    <div className="space-y-3 rounded-xl border border-stone-300 bg-white p-4 text-sm">
      <h3 className="flex items-center gap-2 font-semibold text-stone-950">
        <Mail size={16} />
        Pošalji poziv za nalog {who}
      </h3>
      <p className="text-stone-600">Na imejl stiže link na kom {kind === 'craftsman' ? 'majstor' : 'firma'} upisuje podatke i lozinku. Link važi 14 dana i radi jednom.</p>
      <form onSubmit={send} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required placeholder="Imejl" className="rounded-lg border border-stone-300 px-3 py-2" />
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === 'craftsman' ? 'Ime ili radionica (nije obavezno)' : 'Naziv firme (nije obavezno)'} className="rounded-lg border border-stone-300 px-3 py-2" />
        <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 font-medium text-white">Pošalji poziv</button>
      </form>
      {problem && <p className="text-red-700">{problem}</p>}
      {result && (
        <div className="rounded-lg bg-stone-50 p-3 ring-1 ring-stone-200">
          <p className="text-stone-800">{result.mailed ? 'Poziv je poslat imejlom.' : 'Imejl nije poslat jer pošta (SMTP) nije podešena. Pošalji link sam:'}</p>
          <CopyLink value={result.link} />
        </div>
      )}
      {mine.length > 0 && (
        <ul className="divide-y divide-stone-200">
          {mine.map((invite) => (
            <li key={invite.token} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-medium text-stone-900">{invite.email}</span>
                {invite.name ? ` · ${invite.name}` : ''}
                <span className="block text-xs text-stone-500">
                  {STATE[invite.state]} · poslat {new Date(invite.createdAt).toLocaleDateString('sr-Latn-RS')}
                </span>
              </span>
              {invite.state === 'open' && (
                <>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(link(invite.token))} className="flex items-center gap-1 text-xs text-stone-700 underline">
                    <Copy size={12} /> Kopiraj link
                  </button>
                  <button type="button" onClick={() => revoke(invite.token)} className="text-xs text-red-700 underline">
                    Povuci
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CopyLink({ value }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="mt-2 flex gap-2">
      <input readOnly value={value} onFocus={(event) => event.target.select()} className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs" />
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true))}
        className="flex shrink-0 items-center gap-1 rounded-lg border border-stone-300 px-3 py-2 text-xs"
      >
        <Copy size={12} /> {copied ? 'Kopirano' : 'Kopiraj'}
      </button>
    </div>
  )
}

// Ručni unos majstora kad ne želi sam da popunjava: admin upisuje sve, a lozinku daje majstoru.
export function CraftsmanForm({ token, onCreated }) {
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState('')
  const [created, setCreated] = useState(null)

  async function submit(event) {
    event.preventDefault()
    setProblem('')
    const element = event.currentTarget
    const form = new FormData(element)
    const response = await fetch('/api/admin/craftsmen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        profession: form.get('profession'),
        shop: form.get('shop'),
        city: form.get('city'),
        phone: form.get('phone'),
        email: form.get('email'),
        bio: form.get('bio'),
        password: form.get('password'),
        skills: form.getAll('skills'),
      }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) return setProblem(payload.error || 'Majstor nije dodat.')
    element.reset()
    setCreated({ email: payload.craftsman ? form.get('email') : '', password: payload.password })
    onCreated(payload.craftsmen || [])
  }

  if (!open) {
    return (
      <div className="text-sm">
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium text-stone-900">
          Dodaj majstora ručno
        </button>
        {created && (
          <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-950">
            Majstor je dodat. Prijava: {created.email}, lozinka <span className="font-mono font-semibold">{created.password}</span>. Pošalji mu je.
          </p>
        )}
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="grid gap-2 rounded-xl border border-stone-300 bg-white p-4 text-sm sm:grid-cols-2">
      <h3 className="font-semibold text-stone-950 sm:col-span-2">Novi majstor (unosi admin)</h3>
      <input name="profession" required placeholder="Zanimanje, npr. Bravar" className="rounded-lg border border-stone-300 px-3 py-2" />
      <input name="shop" required placeholder="Radionica ili firma" className="rounded-lg border border-stone-300 px-3 py-2" />
      <input name="city" required placeholder="Grad" className="rounded-lg border border-stone-300 px-3 py-2" />
      <input name="phone" required placeholder="Telefon" className="rounded-lg border border-stone-300 px-3 py-2" />
      <input name="email" type="email" required placeholder="Imejl za prijavu i upite" className="rounded-lg border border-stone-300 px-3 py-2" />
      <PasswordInput name="password" placeholder="Lozinka (prazno = napravi sama)" autoComplete="new-password" className="w-full rounded-lg border border-stone-300 px-3 py-2" />
      <textarea name="bio" rows={2} placeholder="Šta radi (nije obavezno)" className="rounded-lg border border-stone-300 px-3 py-2 sm:col-span-2" />
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1 sm:col-span-2">
        <legend className="mb-1 font-medium text-stone-800">Skilovi</legend>
        {SKILLS.map((skill) => (
          <label key={skill.id} className="flex items-center gap-1.5">
            <input type="checkbox" name="skills" value={skill.id} />
            {skill.name}
          </label>
        ))}
      </fieldset>
      {problem && <p className="text-red-700 sm:col-span-2">{problem}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" className="rounded-lg bg-stone-900 px-4 py-2 font-medium text-white">Dodaj majstora</button>
        <button type="button" onClick={() => setOpen(false)} className="text-stone-600">Odustani</button>
      </div>
    </form>
  )
}

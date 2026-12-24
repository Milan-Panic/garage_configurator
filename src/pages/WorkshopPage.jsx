import { useEffect, useState } from 'react'
import { SketchList } from '../components/Sketches'
import { InquiryViews } from '../components/InquiryViews'
import { PasswordInput } from '../components/PasswordInput'
import { openAccountPrompt } from '../account'
import { notifyPortal, onPortalChange } from '../portal'
import { formatDin } from '../prices'
import { ProtectionInfo } from '../components/Protection'
import { WorksManager } from '../components/Works'
import { FeaturePicker } from '../components/FeatureChips'
import { SKILLS, skillName } from './craftsmen'

const TOKEN_KEY = 'mera-workshop-token'

// Portal za majstore. Nalog se otvara samo preko poziva Mere (invite), inače je ovde samo prijava.
export function WorkshopPage({ invite = null }) {
  // Link iz poziva uvek otvara formu za novi nalog, i kad je u pregledaču već neko prijavljen.
  const [token, setToken] = useState(() => (invite ? '' : localStorage.getItem(TOKEN_KEY) || ''))
  const [craftsman, setCraftsman] = useState(null)
  const [inquiries, setInquiries] = useState([])
  const [mode, setMode] = useState(invite ? 'register' : 'login')
  const [error, setError] = useState('')

  // Prijava ide preko zajedničkog prozora; kad se završi, strana preuzme novi pristup.
  useEffect(() => onPortalChange(() => setToken(localStorage.getItem(TOKEN_KEY) || '')), [])

  useEffect(() => {
    if (!token) return undefined
    let stop = false
    async function load() {
      const response = await fetch('/api/workshop/inquiries', { headers: { Authorization: `Bearer ${token}` } })
      const payload = await response.json()
      if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY)
        notifyPortal()
        if (!stop) {
          setToken('')
          setCraftsman(null)
        }
        return
      }
      if (!stop) {
        setCraftsman(payload.craftsman)
        setInquiries(payload.inquiries || [])
      }
    }
    load().catch(() => {})
    const timer = setInterval(() => load().catch(() => {}), 4000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [token])

  async function register(event) {
    event.preventDefault()
    setError('')
    const element = event.currentTarget
    const form = new FormData(element)
    const response = await fetch('/api/workshop/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profession: form.get('profession'),
        shop: form.get('shop'),
        city: form.get('city'),
        phone: form.get('phone'),
        email: invite?.email,
        invite: invite?.token,
        password: form.get('password'),
        bio: form.get('bio'),
        skills: form.getAll('skills'),
      }),
    })
    const payload = await response.json()
    if (!response.ok) {
      setError(payload.error || 'Nalog nije otvoren.')
      return
    }
    setMode('login')
    setError('')
    element.reset()
    setMode('registered')
  }

  async function saveProtection(accepted) {
    const response = await fetch('/api/workshop/protection', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ accepted }),
    })
    const payload = await response.json().catch(() => ({}))
    if (response.ok) setCraftsman(payload.craftsman)
  }

  async function saveFeatures(features) {
    const response = await fetch('/api/workshop/features', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ features }),
    })
    const payload = await response.json().catch(() => ({}))
    if (response.ok) setCraftsman(payload.craftsman)
  }

  async function respond(id, decision, price) {
    const response = await fetch(`/api/workshop/inquiries/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ decision, price }),
    })
    const payload = await response.json()
    if (!response.ok) throw new Error(payload.error || 'Odgovor nije sačuvan.')
    setInquiries((current) => current.map((item) => (item.id === id ? payload.inquiry : item)))
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">{invite && !token ? 'Otvori nalog majstora' : 'Portal za majstore'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-700">
          Upit vidiš tek kad bude odobren, i stiže na imejl sa kojim si otvorio nalog. Prihvatanjem kažeš svoju cenu i kupac vidi baš nju. Čim prihvatiš, vidiš telefon kupca, pa ga ti zoveš.
        </p>

        {!token && (
          <div className="mt-8 space-y-4">
            {mode !== 'register' ? (
              <div className="space-y-3 rounded-xl border border-stone-300 bg-white p-4 text-sm">
                <h2 className="font-semibold text-stone-950">Prijava</h2>
                {mode === 'registered' && <p className="text-emerald-900">Nalog je otvoren. Prijavi se imejlom i lozinkom koje si upisao.</p>}
                <p className="text-stone-700">Prijavljuješ se istim dugmetom „Prijava“ kao i svi na sajtu. Sa nalogom majstora otvara ti se samo ovaj portal.</p>
                <button type="button" onClick={() => openAccountPrompt('', 'login')} className="rounded-lg bg-stone-900 px-4 py-3 font-medium text-white">
                  Prijavi se
                </button>
                {!invite && <p className="text-xs text-stone-500">Nalog majstora otvara Mera: dobiješ poziv na imejl sa linkom.</p>}
              </div>
            ) : (
              <form onSubmit={register} className="space-y-3 rounded-xl border border-stone-300 bg-white p-4">
                <h2 className="font-semibold text-stone-950">Novi majstor</h2>
                <p className="text-sm text-stone-600">Nalog se otvara za imejl iz poziva: <span className="font-medium text-stone-900">{invite?.email}</span></p>
                <Field name="profession" label="Profesija" />
                <Field name="shop" label="Radionica ili firma" defaultValue={invite?.name} />
                <Field name="city" label="Grad" />
                <Field name="phone" label="Telefon" />
                <Field name="password" label="Lozinka" type="password" />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-stone-800">Šta radiš</span>
                  <textarea name="bio" rows={3} className="w-full rounded-lg border border-stone-300 px-3 py-2" />
                </label>
                <fieldset className="space-y-1 text-sm">
                  <legend className="font-medium text-stone-800">Skilovi</legend>
                  {SKILLS.map((skill) => (
                    <label key={skill.id} className="flex items-center gap-2">
                      <input type="checkbox" name="skills" value={skill.id} />
                      {skill.name}
                    </label>
                  ))}
                </fieldset>
                {error && <p className="text-sm text-red-700">{error}</p>}
                <button type="submit" className="rounded-lg bg-stone-900 px-4 py-3 text-sm font-medium text-white">Sačuvaj nalog</button>
                <button type="button" onClick={() => setMode('login')} className="ml-3 text-sm text-stone-700">Već imam nalog</button>
              </form>
            )}
          </div>
        )}

        {token && craftsman && (
          <div className="mt-8 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-stone-700">
                {craftsman.profession} · {craftsman.shop}, {craftsman.city}. Skilovi: {craftsman.skills.map(skillName).join(', ')}.
              </p>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem(TOKEN_KEY)
                  notifyPortal()
                  setToken('')
                  setCraftsman(null)
                }}
                className="text-sm text-stone-600"
              >
                Odjava
              </button>
            </div>
            <div className="space-y-2">
              <ProtectionInfo accepted={Boolean(craftsman.protected)} />
              <label className="flex items-start gap-2 text-sm text-stone-800">
                <input type="checkbox" className="mt-1" checked={Boolean(craftsman.protected)} onChange={(event) => saveProtection(event.target.checked)} />
                <span>Izjavljujem da ovako radim na svakom poslu preko Mere. Kupci vide oznaku „Pisani uslovi“ na mom profilu i pri izboru majstora. Ako se uslovi ne poštuju, Mera skida oznaku.</span>
              </label>
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-stone-950">Moji radovi</h2>
              <WorksManager base="/api/workshop/works" token={token} />
            </div>
            <div className="rounded-xl border border-stone-300 bg-white p-4">
              <FeaturePicker value={craftsman.features || []} onChange={saveFeatures} />
            </div>
            {inquiries.length === 0 && <p className="text-sm text-stone-600">Nema odobrenih upita. Upit vidiš tek kad ga admin pošalje.</p>}
            {inquiries.map((item) => (
              <WorkshopInquiry key={item.id} item={item} onRespond={respond} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function WorkshopInquiry({ item, onRespond }) {
  const [price, setPrice] = useState(item.orientationTotal || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(decision) {
    setError('')
    setBusy(true)
    try {
      await onRespond(item.id, decision, price)
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="rounded-xl border border-stone-300 bg-white p-4 text-sm">
      <p className="font-medium text-stone-950">
        {skillName(item.skill)} · {item.projectName || 'Objekat'}
      </p>
      <p className="mt-1 text-stone-600">{workshopStatus(item.status)}</p>
      {item.orientationTotal > 0 && <p className="mt-1 text-stone-600">Orijentacija sa sajta {formatDin(item.orientationTotal)}</p>}
      {item.note && <p className="mt-2 text-stone-700">{item.note}</p>}
      <SketchList files={item.sketches} />
      {item.estimate?.lines?.length > 0 && (
        <ul className="mt-2 space-y-1 text-stone-600">
          {item.estimate.lines.map((line) => (
            <li key={`${line.item}-${line.detail}`}>{line.item}: {Number(line.quantity).toLocaleString('sr-Latn-RS')} {line.unit}</li>
          ))}
        </ul>
      )}
      <InquiryViews files={item.views} />
      {item.status === 'sent' && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium text-stone-800">Tvoja cena, RSD</span>
            <input value={price} onChange={(event) => setPrice(event.target.value)} className="w-40 rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <button type="button" disabled={busy} onClick={() => send('accept')} className="rounded-lg bg-stone-900 px-3 py-2 font-medium text-white">Prihvati</button>
          <button type="button" disabled={busy} onClick={() => send('decline')} className="rounded-lg border border-stone-300 px-3 py-2">Odbij</button>
        </div>
      )}
      {item.craftsmanPrice != null && (
        <p className="mt-2 text-stone-800">
          Tvoja cena {formatDin(item.craftsmanPrice)}. Kupac vidi isti iznos.
          {item.feeAmount > 0 ? ` Provizija platforme po tvom dogovoru: ${formatDin(item.feeAmount)}.` : ''}
        </p>
      )}
      {item.customer && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-emerald-950">
          Kontakt je otvoren. Pozovi {item.customer.name} na {item.customer.phone}
          {item.customer.email ? `, ${item.customer.email}` : ''}. Dalji dogovor i plaćanje idu direktno između vas.
        </p>
      )}
      {error && <p className="mt-2 text-red-700">{error}</p>}
    </article>
  )
}

function workshopStatus(status) {
  if (status === 'accepted') return 'Prihvaćeno. Kontakt kupca je otvoren.'
  if (status === 'declined') return 'Odbijeno.'
  if (status === 'paid') return 'Prihvaćeno. Kontakt kupca je otvoren.'
  return 'Novo. Odgovori cenom ili odbij.'
}

function Field({ name, label, type = 'text', defaultValue }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-800">{label}</span>
      {type === 'password' ? (
        <PasswordInput name={name} required className="w-full rounded-lg border border-stone-300 px-3 py-2" />
      ) : (
        <input name={name} type={type} required defaultValue={defaultValue} className="w-full rounded-lg border border-stone-300 px-3 py-2" />
      )}
    </label>
  )
}

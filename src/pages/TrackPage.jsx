import { useEffect, useState } from 'react'
import { openAccountPrompt, useAccount } from '../account'
import { useMeta } from '../meta'
import { navigate } from '../nav'
import { packageName } from '../prices'
import { formatRange } from '../pricing'
import { TrackSteps } from '../components/TrackSteps'
import { skillName } from './craftsmen'

// Praćenje upita poslatih bez naloga, preko tajnog linka iz imejla.
export function TrackPage({ guestKey }) {
  useMeta({ title: 'Praćenje upita', noindex: true })
  const account = useAccount()
  const [data, setData] = useState(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let stop = false
    fetch(`/api/track/${encodeURIComponent(guestKey)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (stop) return
        if (payload) setData(payload)
        else setMissing(true)
      })
      .catch(() => !stop && setMissing(true))
    return () => {
      stop = true
    }
  }, [guestKey])

  // Prijavljen kupac koji otvori svoj link: upiti prelaze na nalog, pa ih vidi tamo.
  const userId = account.user?.id
  useEffect(() => {
    if (!userId) return
    fetch('/api/customer/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: guestKey }) })
      .then((response) => (response.ok ? response.json() : { moved: 0 }))
      .then((payload) => {
        if (payload.moved > 0) navigate('/nalog')
      })
      .catch(() => {})
  }, [userId, guestKey])

  const empty = data && data.inquiries.length === 0 && data.leads.length === 0

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Praćenje upita</h1>
        <p className="mt-3 text-sm text-stone-700">Ovaj link je samo tvoj. Ne šalji ga drugima, jer pokazuje tvoje upite.</p>
        {missing && <p className="mt-6 text-stone-700">Link nije ispravan ili je istekao.</p>}
        {!data && !missing && <p className="mt-6 text-stone-500">Učitavam upite…</p>}
        {empty && (
          <p className="mt-6 text-stone-700">
            Ovde više nema upita. Ako si napravio nalog, upiti su prešli na njega.{' '}
            <button type="button" onClick={() => navigate('/nalog')} className="underline">
              Otvori nalog
            </button>
          </p>
        )}
        {data && !empty && (
          <>
            <div className="mt-6 space-y-3">
              {data.inquiries.map((item) => (
                <article key={item.id} className="rounded-xl border border-stone-300 bg-white p-4 text-sm">
                  <p className="font-medium text-stone-950">
                    {skillName(item.skill)} · {item.craftsman?.shop}, {item.craftsman?.city}
                  </p>
                  <p className="mt-1 text-stone-600">
                    {item.projectName || 'Objekat'}
                    {item.orientationTotal > 0 ? ` · okvirno ${formatRange(item.orientationTotal)}` : ''}
                  </p>
                  {item.craftsman?.phone && <p className="mt-1 text-stone-800">Telefon majstora: {item.craftsman.phone}</p>}
                  <TrackSteps track={item.track} who="majstor" protectedBy={item.craftsman?.protected} />
                </article>
              ))}
              {data.leads.map((lead) => (
                <article key={lead.id} className="rounded-xl border border-stone-300 bg-white p-4 text-sm">
                  <p className="font-medium text-stone-950">
                    {packageName(lead.package)} · {lead.partner?.name}
                  </p>
                  <p className="mt-1 text-stone-600">
                    {lead.projectName || 'Objekat'} · kod {lead.code}
                  </p>
                  {lead.partner?.phone && <p className="mt-1 text-stone-800">Telefon firme: {lead.partner.phone}</p>}
                  <TrackSteps track={lead.track} who="firma" protectedBy={lead.partner?.protected} />
                </article>
              ))}
            </div>
            <div className="mt-6 rounded-xl bg-white p-4 text-sm ring-1 ring-stone-200">
              <p className="font-semibold text-stone-950">Kad posao bude gotov</p>
              <p className="mt-1 text-stone-700">
                Napravi nalog ili se prijavi u ovom pregledaču. Upiti prelaze na nalog, pa možeš da potvrdiš završen posao i oceniš izvođača.
              </p>
              {!account.user && (
                <button type="button" onClick={() => openAccountPrompt('', 'register')} className="mt-3 rounded-lg bg-stone-900 px-4 py-2 font-medium text-white">
                  Napravi nalog
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useMeta } from '../meta'
import { PartnerPage } from './PartnerPage'
import { WorkshopPage } from './WorkshopPage'

// Link iz poziva Mere: majstor ili dobavljač materijala ovde otvara nalog sa imejlom iz poziva.
export function InvitePage({ token }) {
  useMeta({ title: 'Poziv za nalog', noindex: true })
  const [invite, setInvite] = useState(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let stop = false
    fetch(`/api/invites/${token}`)
      .then((response) => response.json().then((payload) => ({ ok: response.ok, payload })))
      .then(({ ok, payload }) => {
        if (stop) return
        if (ok) setInvite({ ...payload.invite, token })
        else setProblem(payload.error || 'Poziv nije važeći.')
      })
      .catch(() => !stop && setProblem('Poziv nije mogao da se proveri. Pokušaj ponovo.'))
    return () => {
      stop = true
    }
  }, [token])

  if (problem) {
    return (
      <div className="mx-auto max-w-xl px-6 py-10">
        <h1 className="text-3xl font-bold text-stone-950">Poziv nije važeći</h1>
        <p className="mt-3 text-stone-700">{problem}</p>
        <p className="mt-2 text-sm text-stone-600">Poziv važi 14 dana i može da se iskoristi jednom. Ako već imaš nalog, prijavi se preko linka „Prijava za majstore“ ili „Prijava za dobavljače“ u dnu naslovne strane.</p>
      </div>
    )
  }
  if (!invite) return <div className="mx-auto max-w-xl px-6 py-10 text-stone-500">Proveravam poziv…</div>
  return invite.kind === 'craftsman' ? <WorkshopPage invite={invite} /> : <PartnerPage invite={invite} />
}

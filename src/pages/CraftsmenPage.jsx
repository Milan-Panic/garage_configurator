import { useEffect, useMemo, useRef, useState } from 'react'
import { GarageDrawings } from '../components/Drawings'
import { LockedPreview } from '../components/LockedPreview'
import { GarageView } from '../components/Lazy3D'
import { buildEstimate } from '../estimate'
import { sceneViewProps } from '../modelView'
import { applyOffers, packageOffers, useOfferPartners } from '../partners'
import { formatDin, mergePrices, orientationQuote, packageName, quoteItems, quoteTotal } from '../prices'
import { formatRange } from '../pricing'
import { TrustBadge } from '../components/TrustBadge'
import { SketchPicker } from '../components/Sketches'
import { InquiryObjects } from '../components/InquiryObjects'
import { sceneSummary, useExtras } from '../basket'
import { ConfirmDone } from '../components/ConfirmDone'
import { TrackSteps } from '../components/TrackSteps'
import { badgeFor } from '../badges'
import { navigate } from '../nav'
import { openAccountPrompt, useAccount } from '../account'
import { readGuestKey, trackUrl, writeGuestKey } from '../guest'
import { jobsFor, skillName } from './craftsmen'
import { levelOf } from '../levels'
import { briefText } from '../scene'
import { LegalNote } from '../components/LegalNote'

const SHOTS = [
  { id: 'ugao', label: 'Ugao', theta: 0.55 },
  { id: 'prednja', label: 'Prednja', theta: 0.05 },
  { id: 'strana', label: 'Strana', theta: 1.55 },
]

const withSlab = (scene) => ({ ...scene, structure: { ...scene.structure, slabPriced: true } })

export function CraftsmenPage({ scene, projectName, billing, onSaveProject, onAddObject, onOpenObject }) {
  const others = useExtras(scene)
  const othersKey = others.map((entry) => entry.id).join()
  // Firma izabrana na bilo kom objektu važi za ceo upit; izbor na trenutnom crtežu ima prednost.
  const picked = useMemo(
    () => Object.assign({}, ...others.map((entry) => entry.scene.offers || {}).reverse(), scene.offers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [othersKey, scene.offers],
  )
  // Poslovi svih objekata iz upita: isti posao ide istom majstoru u jednom upitu.
  const jobs = useMemo(() => {
    const merged = jobsFor(scene)
    others.forEach((entry) =>
      jobsFor(entry.scene).forEach((job) => {
        const known = merged.find((item) => item.skill === job.skill)
        if (!known) merged.push(job)
        else if (job.send) known.send = true
      }),
    )
    return merged
    // Spisak objekata je nov pri svakom crtanju, a menja se samo kad se promeni ključ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, othersKey])
  // Ploča je van cene objekta, ali upit majstoru za ploču nosi njen materijal.
  const estimate = useMemo(() => buildEstimate(withSlab(scene)), [scene])
  const [prices, setPrices] = useState(() => mergePrices(null))
  const [craftsmen, setCraftsmen] = useState([])
  const account = useAccount()
  const userId = account.user?.id ?? null
  const [loadedInquiries, setMyInquiries] = useState([])
  const [loadedLeads, setMyLeads] = useState([])
  // Posle odjave tuđi upiti ne smeju da ostanu na ekranu.
  const myInquiries = userId ? loadedInquiries : []
  const myLeads = userId ? loadedLeads : []
  const partners = useOfferPartners()
  const [skipped, setSkipped] = useState({})
  const [included, setIncluded] = useState(() => Object.fromEntries(jobs.map((job) => [job.skill, job.send])))
  const [chosen, setChosen] = useState({})
  const [shots, setShots] = useState({})
  const shotsRef = useRef(shots)
  useEffect(() => {
    shotsRef.current = shots
  })
  // Podaci za upit dolaze sa profila; mogu se promeniti za ovaj upit.
  const [firstName, setFirstName] = useState(() => splitName(account.user?.name)[0])
  const [lastName, setLastName] = useState(() => splitName(account.user?.name)[1])
  const [phone, setPhone] = useState(() => account.user?.phone || '')
  const [email, setEmail] = useState(() => account.user?.email || '')
  const [filledFor, setFilledFor] = useState(userId)
  if (filledFor !== userId) {
    setFilledFor(userId)
    const [first, last] = splitName(account.user?.name)
    setFirstName((current) => current || first)
    setLastName((current) => current || last)
    setPhone((current) => current || account.user?.phone || '')
    setEmail((current) => current || account.user?.email || '')
  }
  const [note, setNote] = useState('')
  const [sketches, setSketches] = useState([])
  const [error, setError] = useState('')
  const [sent, setSent] = useState([])
  // Upit bez naloga: link za praćenje i polje koje popunjavaju samo programi za spam.
  const [trackLink, setTrackLink] = useState('')
  const [trap, setTrap] = useState('')
  const [pending, setPending] = useState(false)
  const quote = useMemo(
    () => orientationQuote(scene, estimate, applyOffers(prices, partners, picked)),
    [scene, estimate, prices, partners, picked],
  )
  // Ostali objekti sa svojom računicom, po istim cenama.
  const extras = useMemo(() => {
    const catalog = applyOffers(prices, partners, picked)
    return others.map((entry) => {
      const own = buildEstimate(withSlab(entry.scene))
      return {
        ...entry,
        segments: own.segments,
        quote: orientationQuote(entry.scene, own, catalog),
        total: quoteTotal(orientationQuote(entry.scene, buildEstimate(entry.scene), catalog)),
        items: quoteItems(entry.scene, buildEstimate(entry.scene)),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [othersKey, prices, partners, picked])
  const mainTotal = useMemo(() => quoteTotal(orientationQuote(scene, buildEstimate(scene), applyOffers(prices, partners, picked))), [scene, prices, partners, picked])
  const skillTotal = (skill) => (quote[skill]?.total || 0) + extras.reduce((sum, entry) => sum + (entry.quote[skill]?.total || 0), 0)
  const offers = useMemo(() => {
    // Paketi materijala prate cenu iz konfiguratora, pa ploča ulazi samo ako je tamo uključena.
    const items = [...quoteItems(scene, buildEstimate(scene)), ...extras.flatMap((entry) => entry.items)]
    return packageOffers(partners, items).flatMap((entry) => {
      const offer = entry.offers.find((item) => item.partner.id === picked[entry.pack.id])
      return offer ? [{ pack: entry.pack, items: entry.items, offer }] : []
    })
  }, [partners, scene, extras, picked])

  useEffect(() => {
    fetch('/api/prices')
      .then((response) => response.json())
      .then((payload) => setPrices(mergePrices(payload.prices)))
      .catch(() => {})
    fetch('/api/craftsmen')
      .then((response) => response.json())
      .then((payload) => setCraftsmen(payload.craftsmen || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!userId) return undefined
    let stop = false
    async function load() {
      const response = await fetch('/api/customer/inquiries')
      const payload = await response.json()
      const leads = await fetch('/api/customer/leads').then((result) => result.json())
      if (!stop) {
        setMyInquiries(payload.inquiries || [])
        setMyLeads(leads.leads || [])
      }
    }
    load().catch(() => {})
    const timer = setInterval(() => load().catch(() => {}), 4000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [userId])

  useEffect(() => {
    setIncluded((current) => {
      const next = {}
      jobs.forEach((job) => {
        next[job.skill] = Object.prototype.hasOwnProperty.call(current, job.skill) ? current[job.skill] : job.send
      })
      return next
    })
    setChosen((current) => {
      const next = { ...current }
      jobs.forEach((job) => {
        const options = craftsmen.filter((entry) => entry.skills.includes(job.skill))
        if (!options.some((entry) => entry.id === next[job.skill])) next[job.skill] = options[0]?.id ?? ''
      })
      return next
    })
    }, [jobs, craftsmen])

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSent([])
    if (!firstName.trim() || !lastName.trim() || !phone.trim() || !email.trim()) {
      setError('Ime, prezime, imejl i telefon su obavezni.')
      return
    }
    const selected = jobs.filter((job) => included[job.skill])
    const selectedOffers = offers.filter((entry) => !skipped[entry.pack.id])
    if (selected.length === 0 && selectedOffers.length === 0) {
      setError('Uključi bar jedan posao ili ponudu firme.')
      return
    }
    if (selected.some((job) => !chosen[job.skill])) {
      setError('Za svaki uključen posao izaberi majstora koji ima taj skil.')
      return
    }
    setPending(true)
    // Sa nalogom upit ide uz projekat sačuvan na nalogu. Bez naloga ide sa crtežom i pogledima,
    // pod tajnim ključem koji je i link za praćenje; posle prijave prelazi na nalog.
    let record = null
    if (account.user) {
      record = await onSaveProject()
      if (!record) {
        setPending(false)
        setError('Upit nije poslat jer projekat nije sačuvan na nalogu. Pokušaj ponovo.')
        return
      }
    }
    let guestKey = account.user ? null : readGuestKey()
    const remember = (payload) => {
      if (!payload.guestKey) return
      guestKey = payload.guestKey
      writeGuestKey(guestKey)
    }
    // Firma i majstor odmah vide koji nivo usluge kupac želi.
    const withLevel = (text) => [`Nivo usluge: ${levelOf(scene.level).name}.`, briefText(scene), text.trim()].filter(Boolean).join('\n')
    // Majstor i firma u poruci vide koji objekti su u upitu i njihove mere.
    const objectsLine = extras.length ? `Objekti u upitu: ${[sceneSummary(scene), ...extras.map((entry) => sceneSummary(entry.scene))].map((text, index) => `${index + 1}) ${text}`).join('; ')}.\n` : ''
    // Na sporom uređaju slike kasne: sačekaju se do 6 sekundi, da upit ne ode bez njih.
    const wanted = [...SHOTS, ...extras].map((item) => item.id)
    for (let wait = 0; wait < 30 && wanted.some((id) => !shotsRef.current[id]); wait += 1) {
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
    const images = shotsRef.current
    const mainViews = SHOTS.map((shot) => images[shot.id]).filter(Boolean)
    const saved = []
    try {
      for (const job of selected) {
        const objects = extras
          .filter((entry) => entry.segments[job.skill]?.length || entry.quote[job.skill]?.total)
          .map((entry) => ({ id: entry.id, name: entry.name, summary: sceneSummary(entry.scene), total: entry.quote[job.skill]?.total || 0, lines: entry.segments[job.skill] || [] }))
        const views = [...mainViews, ...objects.map((entry) => images[entry.id]).filter(Boolean)]
        const response = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: record?.id ?? null,
            guestKey,
            website: trap,
            craftsmanId: chosen[job.skill],
            skill: job.skill,
            firstName,
            lastName,
            phone,
            email,
            note: objectsLine + withLevel(note),
            projectName,
            orientationTotal: skillTotal(job.skill),
            objects,
            estimate: {
              lines: estimate.segments[job.skill] || [],
              quote: quote[job.skill] || null,
            },
            views,
            sketches,
          }),
        })
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error || 'Upit nije sačuvan.')
        remember(payload)
        const craftsman = craftsmen.find((entry) => entry.id === chosen[job.skill])
        saved.push(`${skillName(job.skill)} → ${craftsman?.shop ?? payload.id}`)
      }
      for (const entry of selectedOffers) {
        const response = await fetch('/api/partner-leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: record?.id ?? null,
            guestKey,
            website: trap,
            partnerId: entry.offer.partner.id,
            package: entry.pack.id,
            firstName,
            lastName,
            phone,
            email,
            note: objectsLine + withLevel(note),
            projectName,
            items: entry.items,
            sketches,
          }),
        })
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error || 'Upit firmi nije sačuvan.')
        remember(payload)
        saved.push(`${entry.pack.name} → ${entry.offer.partner.name} (kod ${payload.code})`)
      }
      setSent(saved)
      setTrackLink(guestKey ? trackUrl(guestKey) : '')
      setNote('')
      setSketches([])
    } catch (reason) {
      setError(reason.message || 'Upit nije sačuvan.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Poseban upit za svaki posao</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
          Biraš majstora po skilu. Upit prvo čeka odobrenje, pa majstor unosi svoju cenu. Čim je unese, vidiš je ovde zajedno sa
          njegovim telefonom, a on tvoj. Upit i kontakt su besplatni, a dalje se dogovarate sami.
        </p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-700">
          Oluk, betonska ploča, rolo vrata, struja i metalna konstrukcija ne idu u isti upit. Majstor se nudi samo ako ima
          skil za taj deo. Objekat {projectName ? `„${projectName}”` : 'iz konfiguratora'} ide uz računicu, crteže i tri pogleda. Majstor ih dobija i kad ti nemaš paket.
        </p>

        <InquiryObjects
          scene={scene}
          name={projectName}
          total={mainTotal}
          extras={extras}
          onAdd={onAddObject}
          onOpen={onOpenObject}
          onShot={(id, image) => setShots((current) => (current[id] === image ? current : { ...current, [id]: image }))}
        />

        <section className="mt-8">
          <h2 className="text-xl font-semibold text-stone-950">Prikazi koji idu uz upit</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {SHOTS.map((shot) => (
              <figure key={shot.id} className="overflow-hidden rounded-xl border border-stone-300 bg-white">
                <GarageView
                  {...sceneViewProps(scene)}
                  theta={shot.theta}
                  onShot={(image) => setShots((current) => (current[shot.id] === image ? current : { ...current, [shot.id]: image }))}
                  className="h-52 w-full"
                />
                <figcaption className="px-3 py-2 text-sm text-stone-600">{shot.label}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-3 md:grid-cols-2">
          {craftsmen.map((entry) => (
            <article key={entry.id} className="rounded-xl border border-stone-300 bg-white p-4">
              <h2 className="text-sm font-semibold text-stone-950">{entry.profession}</h2>
              <p className="mt-1 text-sm text-stone-600">
                {entry.shop} · {entry.city}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-stone-700">{entry.does}</p>
              <p className="mt-2 text-xs text-stone-500">{entry.skills.map(skillName).join(' · ')}</p>
            </article>
          ))}
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-stone-950">Crteži glavnih delova</h2>
          <div className="mt-4">
            {billing.access.full ? (
              <GarageDrawings scene={scene} />
            ) : (
              <div className="max-w-md">
                <LockedPreview
                  title="Crteži sa kotama su u paketu Uradi sam"
                  text="Majstor ih dobija uz upit. Ti ih vidiš i štampaš kad otključaš paket za ovaj projekat."
                  rows={[
                    ['Osnova sa pozicijama stubova', '1 : 50'],
                    ['Četiri izgleda sa otvorima', '1 : 50'],
                    ['Krovna konstrukcija i presek', '1 : 50'],
                  ]}
                  billing={billing}
                  compact
                />
              </div>
            )}
          </div>
        </section>

        <form onSubmit={submit} className="mt-10 space-y-4 rounded-xl border border-stone-300 bg-white p-4">
          <h2 className="text-lg font-semibold text-stone-950">Šta se šalje</h2>
          {jobs.map((job) => {
            const options = craftsmen.filter((entry) => entry.skills.includes(job.skill))
            const money = skillTotal(job.skill)
            return (
              <fieldset key={job.skill} className="space-y-2 rounded-lg border border-stone-200 p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={Boolean(included[job.skill])}
                    onChange={(event) => setIncluded((current) => ({ ...current, [job.skill]: event.target.checked }))}
                  />
                  <span>
                    <span className="font-medium text-stone-950">{job.title}</span>
                    <span className="mt-1 block text-stone-600">{job.detail}</span>
                    {money > 0 && <span className="mt-1 block text-stone-800">Okvirno {formatRange(money)}{extras.length > 0 ? ', za sve objekte u upitu' : ''}</span>}
                  </span>
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-stone-700">Majstor sa skilom</span>
                  <select
                    value={chosen[job.skill] || ''}
                    onChange={(event) => setChosen((current) => ({ ...current, [job.skill]: event.target.value }))}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  >
                    {options.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.profession} · {entry.shop}, {entry.city}
                        {badgeFor(entry.completedJobs) ? ` · ${badgeFor(entry.completedJobs).name}, ${entry.completedJobs} poslova` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {(() => {
                  const pick = options.find((entry) => entry.id === chosen[job.skill])
                  if (!pick) return null
                  return (
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                      <TrustBadge jobs={pick.completedJobs} verified={pick.verified} protectedBy={pick.protected} reviews={pick.reviews} features={pick.features} />
                      <a href={`/majstor/${pick.id}`} onClick={(event) => { event.preventDefault(); navigate(`/majstor/${pick.id}`) }} className="text-stone-700 underline">
                        Profil
                      </a>
                    </p>
                  )
                })()}
              </fieldset>
            )
          })}
          {offers.map((entry) => (
            <fieldset key={entry.pack.id} className="rounded-lg border border-accent-200 bg-accent-50/40 p-3">
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!skipped[entry.pack.id]}
                  onChange={(event) => setSkipped((current) => ({ ...current, [entry.pack.id]: !event.target.checked }))}
                />
                <span>
                  <span className="font-medium text-stone-950">Materijal: {entry.pack.name} · {entry.offer.partner.name}</span>
                  <span className="mt-1 block text-stone-800">
                    {formatDin(entry.offer.total)} po cenovniku firme, {entry.offer.covered} od {entry.offer.articles} artikala
                  </span>
                  <span className="mt-1 block"><TrustBadge jobs={entry.offer.partner.completedJobs} verified={entry.offer.partner.verified} protectedBy={entry.offer.partner.protected} reviews={entry.offer.partner.reviews} features={entry.offer.partner.terms?.features} /></span>
                  <span className="mt-1 block text-stone-600">Firma potvrđuje konačnu cenu i dostavu kad dobije upit.</span>
                </span>
              </label>
            </fieldset>
          ))}
          <p className="text-sm text-stone-600">
            {account.user
              ? 'Podaci su sa tvog profila i idu uz upit. Projekat se čuva na nalogu, a odgovor majstora vidiš i na profilu.'
              : 'Nalog nije potreban. Upit šalješ sa imenom, imejlom i telefonom, a na imejl stiže link za praćenje. Sa nalogom vidiš sve upite na jednom mestu i možeš da oceniš posao.'}
          </p>
          <Field label="Ime" value={firstName} onChange={setFirstName} />
          <Field label="Prezime" value={lastName} onChange={setLastName} />
          <Field label="Imejl" value={email} onChange={setEmail} />
          <Field label="Telefon" value={phone} onChange={setPhone} />
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-stone-800">Poruka</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} className="w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <SketchPicker value={sketches} onChange={setSketches} onProblem={setError} />
          <p className="text-sm text-stone-700">
            Nivo usluge: <span className="font-semibold text-stone-950">{levelOf(scene.level).name}</span>. Ide uz poruku, a menjaš ga u Računici.
          </p>
          {scene.brief?.length > 0 && (
            <details className="rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-700">
              <summary className="cursor-pointer font-medium text-stone-900">Majstor vidi i tvoje odgovore iz čarobnjaka ({scene.brief.length})</summary>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {scene.brief.map((entry) => (
                  <div key={entry.id} className="contents">
                    <dt className="text-stone-500">{entry.short}</dt>
                    <dd className="text-stone-900">{entry.label}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {error && <p className="text-sm text-red-700">{error}</p>}
          {sent.length > 0 && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-950">
              Upiti čekaju odobrenje: {sent.join('; ')}. Majstor i firma ih još ne vide.
            </p>
          )}
          {trackLink && (
            <div className="rounded-lg bg-white px-3 py-2 text-sm ring-1 ring-stone-200">
              <p className="text-stone-800">
                Prati upit na linku (stiže i na imejl):{' '}
                <a href={trackLink} className="font-medium break-all underline">
                  {trackLink}
                </a>
              </p>
              <p className="mt-1 text-stone-600">
                Hoćeš sve na jednom mestu?{' '}
                <button type="button" onClick={() => openAccountPrompt('', 'register')} className="underline">
                  Napravi nalog
                </button>{' '}
                i upiti prelaze na njega.
              </p>
            </div>
          )}
          <input value={trap} onChange={(event) => setTrap(event.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <button type="submit" disabled={pending} className="rounded-lg bg-stone-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50">
            {pending ? 'Šaljem…' : 'Pošalji poseban upit za svaki uključen posao i ponudu'}
          </button>
          <p className="text-sm text-stone-600">Besplatno i bez obaveze: ponudu možeš da odbiješ, a radove i plaćanje dogovaraš direktno sa izvođačem.</p>
          <LegalNote>Slanjem upita tvoje ime, kontakt, napomena i projekat idu izabranim firmama i majstorima da bi ti odgovorili. Mera nije strana u ugovoru sa izvođačem.</LegalNote>
        </form>
        {myLeads.length > 0 && (
          <section className="mt-8 space-y-3">
            <h2 className="text-xl font-semibold text-stone-950">Tvoji upiti firmama</h2>
            {myLeads.map((lead) => (
              <article key={lead.id} className="rounded-xl border border-stone-300 bg-white p-4 text-sm">
                <p className="font-medium text-stone-950">{packageName(lead.package)} · {lead.partner?.name}, {lead.partner?.city}</p>
                <p className="mt-1 text-stone-600">Kod ponude {lead.code} · {formatDin(lead.offerTotal)} po cenovniku firme</p>
                <p className="mt-1 text-stone-600">{leadLabel(lead.status)}</p>
                {lead.partner?.phone && <p className="mt-1 text-stone-800">Telefon firme: {lead.partner.phone}</p>}
                <TrackSteps track={lead.track} who="firma" protectedBy={lead.partner?.protected} />

                <ConfirmDone kind="lead" item={lead} />
              </article>
            ))}
          </section>
        )}
        <InquiryBoard
          inquiries={myInquiries}
          onWithdraw={async (id) => {
            const response = await fetch(`/api/customer/inquiries/${id}/withdraw`, {
              method: 'POST',
            })
            const payload = await response.json()
            if (!response.ok) throw new Error(payload.error || 'Upit nije povučen.')
            setMyInquiries((current) => current.map((item) => (item.id === id ? payload.inquiry : item)))
          }}
        />
      </div>
    </div>
  )
}

function InquiryBoard({ inquiries, onWithdraw }) {
  const [busy, setBusy] = useState(null)
  const [problem, setProblem] = useState('')
  if (inquiries.length === 0) return null
  return (
    <section className="mt-8 space-y-3">
      <h2 className="text-xl font-semibold text-stone-950">Tvoji upiti</h2>
      {inquiries.map((item) => (
        <article key={item.id} className="rounded-xl border border-stone-300 bg-white p-4 text-sm">
          <p className="font-medium text-stone-950">
            {skillName(item.skill)} · {item.craftsman?.shop}, {item.craftsman?.city}
          </p>
          <p className="mt-1 text-stone-600">{statusLabel(item.status)}</p>
          {item.orientationTotal > 0 && <p className="mt-1 text-stone-600">Okvirno {formatRange(item.orientationTotal)}</p>}
          {item.craftsmanPrice != null && (
            <p className="mt-2 text-stone-800">
              Cena majstora za ovaj posao: {formatDin(item.craftsmanPrice)}.
            </p>
          )}
          {(item.canWithdraw || item.canSwitch) && (
            <button
              type="button"
              disabled={busy === item.id}
              onClick={() => {
                setProblem('')
                setBusy(item.id)
                onWithdraw(item.id)
                  .catch((reason) => setProblem(reason.message))
                  .finally(() => setBusy(null))
              }}
              className="mt-3 rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              {item.canSwitch ? 'Povuci i izaberi drugog majstora' : 'Povuci upit'}
            </button>
          )}
          {item.craftsman?.phone && (
            <p className="mt-2 text-stone-800">
              Kontakt je otvoren. {item.craftsman?.profession} iz {item.craftsman?.shop}: {item.craftsman.phone}. Cena se plaća direktno majstoru.
            </p>
          )}
          <TrackSteps track={item.track} who="majstor" protectedBy={item.craftsman?.protected} />

          <ConfirmDone kind="inquiry" item={item} />
        </article>
      ))}
      {problem && <p className="text-sm text-red-700">{problem}</p>}
    </section>
  )
}

function leadLabel(status) {
  if (status === 'pending') return 'Čeka odobrenje. Firma još ne vidi upit.'
  if (status === 'rejected') return 'Upit nije odobren.'
  if (status === 'sold') return 'Firma je prijavila kupovinu.'
  return 'Poslato firmi. Javiće ti se sa konačnom ponudom.'
}

function statusLabel(status) {
  if (status === 'pending') return 'Čeka odobrenje. Majstor još ne vidi upit.'
  if (status === 'rejected') return 'Upit nije odobren.'
  if (status === 'withdrawn') return 'Upit je povučen.'
  if (status === 'sent') return 'Poslato majstoru. Čeka se njegova cena.'
  if (status === 'accepted') return 'Majstor je prihvatio i uneo cenu. Kontakt je otvoren.'
  if (status === 'declined') return 'Majstor je odbio ovaj upit.'
  if (status === 'paid') return 'Kontakt je otvoren.'
  return 'Čeka odgovor majstora.'
}

function splitName(name) {
  const parts = String(name || '').trim().split(' ').filter(Boolean)
  return [parts[0] || '', parts.slice(1).join(' ')]
}

function Field({ label, value, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-800">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2" />
    </label>
  )
}

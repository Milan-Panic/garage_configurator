import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { navigate } from '../nav'
import { RAL_COLORS, ROOF_MATERIALS, WALL_MATERIALS, sceneMaterials } from '../materials'
import { clampDoor, clampPedestrian, clampWindow } from '../layout'
import { DIMENSION_LIMITS } from '../config'
import { buildEstimate } from '../estimate'
import { useOfferPartners } from '../partners'
import { PACKAGES, mergePrices, orientationQuote, packageName, quoteTotal } from '../prices'
import { VAT_LABEL, formatRange } from '../pricing'
import { MODELS } from '../catalog'
import { useModelViews, recordModelView } from '../views'
import { CostBox } from '../components/CostBox'
import { ModelCard, ShotQueue } from '../components/ModelCard'
import { TrustBadge } from '../components/TrustBadge'
import { GalleryGrid } from '../components/Gallery'
import { useGallery } from '../gallery'
import { initialScene, normalizeScene } from '../scene'
import { GarageView } from '../components/Lazy3D'
import { SKILLS } from './craftsmen'
import { PURPOSES, WIZARD_LEVELS, WIZARD_TOTAL } from '../wizard'

const PRICES = mergePrices(null)

// Redosled na naslovnoj dok modeli nemaju dovoljno otvaranja.
const FEATURED = ['garaza-jedan-auto', 'garaza-dva-auta', 'ostava-alat', 'hobi-radionica', 'garaza-i-nadstresnica', 'mali-magacin', 'kucna-teretana', 'servis-jedno-mesto']

// `object` je vrsta u akuzativu, za naslov „Složi … po meri".
const SAMPLES = [
  {
    name: 'Garaža za dva vozila',
    type: 'Garaža',
    object: 'garažu',
    tag: 'Fasadni panel, falcovani krov',
    scene: normalizeScene({
      ...initialScene,
      buildingType: 'garaza',
      dimensions: { width: 6.4, length: 6.5, height: 2.7 },
      wallMaterialId: 'fasadni-panel-grafit',
      wallColor: '7016',
      roofMaterialId: 'falc-antracit',
      doorMaterialId: 'sekcijska-glatka-crna',
      roof: { kind: 'mono', pitch: 6, fall: 'back', ridge: 'length' },
      door: { style: 'sectional', open: 0.15, wall: 'front', along: 0, width: 5, height: 2.2, motor: true },
      windows: [{ id: 'window-1', type: 'strip', wall: 'right', along: 0, sill: 1.9, width: 2.4, height: 0.42, frame: 'antracit' }],
    }),
  },
  {
    name: 'Nadstrešnica za dva auta',
    type: 'Nadstrešnica',
    object: 'nadstrešnicu',
    tag: 'Stubovi i krov, bez zidova',
    scene: normalizeScene({
      ...initialScene,
      buildingType: 'nadstresnica',
      dimensions: { width: 5.8, length: 5.5, height: 2.4 },
      roofMaterialId: 'krov-trapez-antracit',
      roof: { kind: 'mono', pitch: 5, fall: 'back', ridge: 'length' },
    }),
  },
  {
    name: 'Ostava u dvorištu',
    type: 'Ostava',
    object: 'ostavu',
    tag: 'Lim sa dekorom hrasta, limeni crep',
    scene: normalizeScene({
      ...initialScene,
      buildingType: 'ostava',
      dimensions: { width: 3, length: 4, height: 2.4 },
      wallMaterialId: 'trapez-drvo-hrast',
      roofMaterialId: 'limeni-crep-antracit',
      doorMaterialId: 'krilna-lim',
      roof: { kind: 'duo', pitch: 20, fall: 'back', ridge: 'length' },
      door: { style: 'double', open: 0.3, wall: 'front', along: 0, width: 1.8, height: 2 },
      windows: [{ id: 'window-1', type: 'tilt', wall: 'left', along: 0, sill: 1.6, width: 1, height: 0.5, frame: 'bela' }],
    }),
  },
  {
    name: 'Radionica za mehaničara',
    type: 'Radionica',
    object: 'radionicu',
    tag: 'Sendvič panel, rolo vrata',
    scene: normalizeScene({
      ...initialScene,
      buildingType: 'radionica',
      dimensions: { width: 7, length: 9, height: 3.2 },
      wallMaterialId: 'sendvic-antracit',
      roofMaterialId: 'krovni-sendvic',
      doorMaterialId: 'rolo-antracit',
      insulation: 'full',
      roof: { kind: 'mono', pitch: 6, fall: 'back', ridge: 'length' },
      door: { style: 'roller', open: 0.5, wall: 'front', along: 0, width: 3.6, height: 2.7, motor: true },
      pedestrianDoors: [{ id: 'pesacka-1', wall: 'right', along: 2, width: 0.9, height: 2.05 }],
      windows: [{ id: 'window-1', type: 'strip', wall: 'left', along: 0, sill: 2, width: 3, height: 0.5, frame: 'antracit' }],
      electric: { enabled: true, phase: 'three', sockets: 8, lights: 6, distance: 20, charger: 'charger' },
    }),
  },
  {
    name: 'Magacin za robu',
    type: 'Magacin',
    object: 'magacin',
    tag: 'Sinusni lim, sekcijska vrata',
    scene: normalizeScene({
      ...initialScene,
      buildingType: 'magacin',
      dimensions: { width: 8, length: 12, height: 3.5 },
      wallMaterialId: 'sinus-lim',
      roofMaterialId: 'krov-trapez-antracit',
      doorMaterialId: 'sekcijska-rebro-srebro',
      roof: { kind: 'duo', pitch: 12, fall: 'back', ridge: 'length' },
      door: { style: 'sectional', open: 0.2, wall: 'front', along: 0, width: 4, height: 3 },
      windows: [{ id: 'window-1', type: 'strip', wall: 'left', along: 0, sill: 2.4, width: 4, height: 0.5, frame: 'bela' }],
      electric: { enabled: true, sockets: 4, lights: 8, distance: 25 },
    }),
  },
]

const STEPS = [
  { title: 'Složi objekat', text: `Kreni od jednog od ${MODELS.length} gotovih modela ili odgovori na pitanja čarobnjaka. Mere, krov, boje i vrata menjaš mišem, a cena se preračunava odmah.` },
  { title: 'Pošalji upit', text: 'Firme i majstori dobijaju crtež sa merama i spisak materijala, pa cenu daju bez izlaska na teren. Tvoj broj vide tek kad pošalju ponudu.' },
  { title: 'Izaberi i gradi', text: 'Uporediš cene i broj poslova koje su završili preko Mere. Posao se računa tek kad kupac potvrdi da je gotov.' },
]

// Šta majstor dobija uz upit. Brojevi iznad ovoga dolaze iz računice za objekat sa vrha strane.
const DOCS = [
  ['Osnova, fasade i presek', 'Crteži sa kotama otvora, stubova i visina.'],
  ['Spisak profila', 'Svaki komad sa merom i kilažom, spreman za bravara.'],
  ['Raspored rezanja', 'Table lima složene tako da otpada bude što manje.'],
  ['Lista za nabavku', 'Samorezi, lajsne, oluci i beton, sa količinama.'],
]

const QUESTIONS = [
  ['Da li je cena ponuda?', 'Ne. To je okvirna cena materijala sa PDV-om, data kao raspon. Pored nje piše šta nije uračunato (montaža, prevoz, ploča, dozvola) i koliko to okvirno košta. Ponuda je cena koju firma ili majstor da za tvoj objekat.'],
  ['Da li treba nalog?', 'Ne treba za crtanje, računicu ni upit: crtež se pamti u pregledaču, a upit šalješ sa imenom, imejlom i telefonom i pratiš ga preko linka. Nalog treba kad čuvaš projekte na više uređaja ili kupuješ paket „Uradi sam“. Pravi se imejlom ili preko Google-a.'],
  ['Kada majstor dobija moj broj?', 'Kad prihvati upit i unese svoju cenu. Tada i ti vidiš njegov telefon. Upit i kontakt ne plaćaš.'],
  ['Šta se plaća?', 'Dokumentacija za izradu: crteži sa kotama, spisak profila, raspored rezanja i lista za nabavku. Konfigurator, orijentaciona cena i upiti su besplatni. Cene su na strani Paketi.'],
  ['Da li je ponuda firme konačna?', 'Ne. Računa se iz cenovnika firme za tvoje količine. Firma potvrđuje konačnu cenu i dostavu kad dobije upit.'],
  ['Ko vidi moje projekte?', 'Samo ti, kad se prijaviš na svoj nalog, sa bilo kog uređaja. Majstor ili firma dobija crteže i računicu samo za projekat uz koji pošalješ upit.'],
  ['Mogu li da menjam objekat posle kupovine paketa?', 'Paket Uradi sam zaključava širinu i dužinu, jer je cena vezana za površinu. Visinu, krov, fasadu, vrata, prozore i dodatke menjaš 30 dana i štampaš dokumentaciju koliko god puta treba.'],
  ['Kako znam da je majstor pouzdan?', 'Uz svaku firmu i majstora piše koliko su poslova završili preko Mere. Posao se broji tek kad kupac potvrdi da je završen. Posle prvog posla dobijaju oznaku Proveren, a posle 10, 20, 50 i 100 poslova jače oznake.'],
  ['Da li je ovo statički proračun?', 'Ne. Preseci profila su uobičajeni za lake montažne objekte. Za velike raspone treba statičar, a sajt upozorava kad mere pređu tu granicu.'],
  ['Da li mi treba dozvola?', 'Zavisi od toga čemu objekat služi i gde stoji. Kratak pregled je u Vodiču za dozvole, a konačan odgovor daje opštinski urbanizam.'],
]

const SHOWCASE = [
  ['Moja slika', 'Fotografija placa kao pozadina, na računaru i telefonu.'],
  ['Kamera', 'Objekat u dvorištu kroz kameru telefona, u pravoj veličini.'],
  ['Bez opreme', 'Sakrij nameštaj i auto da vidiš sam objekat.'],
  ['Zaključaj raspored', 'Prozori, vrata i nameštaj se ne pomeraju slučajno.'],
]

const CANVAS = '#d3d9de'
const STILL = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// Primer sa novim merama: otvori se pomeraju da stanu na kraće zidove.
function resize(scene, width, length) {
  const dimensions = { ...scene.dimensions, width, length }
  const door = clampDoor(scene.door, dimensions)
  return {
    ...scene,
    dimensions,
    door,
    windows: scene.windows.map((item) => clampWindow(item, dimensions)),
    pedestrianDoors: (scene.pedestrianDoors || []).map((item) => clampPedestrian(item, dimensions, door)),
  }
}

export function HomePage({ onStartFrom, onQuiz, onQuick }) {
  const partners = useOfferPartners()
  const views = useModelViews()
  const featured = MODELS.filter((model) => FEATURED.includes(model.id))
    .map((model) => ({ model, rank: (views[model.id] || 0) * 100 - FEATURED.indexOf(model.id) }))
    .concat(MODELS.filter((model) => !FEATURED.includes(model.id) && (views[model.id] || 0) > 0).map((model) => ({ model, rank: (views[model.id] || 0) * 100 - 50 })))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 8)
    .map((entry) => entry.model)
  const [cities, setCities] = useState(['Beograd', 'Zemun', 'Novi Sad', 'Pančevo', 'Subotica'])
  const [pick, setPick] = useState(0)
  // Objekat se sam rastavi pa sastavi, na po 5 sekundi; ikonica u uglu to zaustavlja.
  const [cycling, setCycling] = useState(!STILL)
  const [phase, setPhase] = useState(false)
  const apart = cycling && phase
  useEffect(() => {
    if (!cycling) return undefined
    const timer = setInterval(() => setPhase((value) => !value), 5000)
    return () => clearInterval(timer)
  }, [cycling])
  const [size, setSize] = useState(SAMPLES[0].scene.dimensions)
  const sample = SAMPLES[pick]
  const live = useMemo(() => resize(sample.scene, size.width, size.length), [sample, size.width, size.length])
  const shown = useDeferredValue(live)
  const estimate = useMemo(() => buildEstimate(shown), [shown])
  const quote = useMemo(() => orientationQuote(shown, estimate, PRICES), [shown, estimate])
  const facts = useMemo(() => shopFacts(estimate), [estimate])
  const hero = useRef(null)
  const total = quoteTotal(quote)
  const jobs = SKILLS.filter((skill) => quote[skill.id]?.total > 0).map((skill) => ({ ...skill, total: quote[skill.id].total }))
  const largest = Math.max(1, ...jobs.map((job) => job.total))

  useEffect(() => {
    fetch('/api/craftsmen')
      .then((response) => response.json())
      .then((payload) => {
        const next = [...new Set((payload.craftsmen || []).map((entry) => entry.city).filter(Boolean))]
        next.sort((left, right) => left.localeCompare(right, 'sr'))
        if (next.length > 0) setCities(next)
      })
      .catch(() => {})
  }, [])

  const gallery = useGallery()

  function openModel(model) {
    recordModelView(model.id)
    start(model.scene)
  }

  function start(scene) {
    if (onStartFrom) onStartFrom(scene)
    else navigate('/konfigurator')
  }

  function choose(index) {
    setPick(index)
    setSize(SAMPLES[index].scene.dimensions)
  }

  return (
    <div className="relative h-full overflow-y-auto">
      <section ref={hero} className="mx-auto grid max-w-7xl gap-x-12 gap-y-8 px-4 pt-10 pb-14 md:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:pt-14">
        <div>
          <h1 className="text-[2.75rem] leading-[0.95] font-extrabold text-stone-950 sm:text-6xl xl:text-7xl">
            Nacrtaj {sample.object} u 3D. Vidi cenu odmah.
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-stone-700">
            Okvirna cena sa PDV-om i spisak šta je uračunato, a šta nije. Kad odlučiš, dobijaš ponude
            domaćih firmi i majstora koji su već završili poslove preko Mere.
          </p>

          <div className="mt-8 max-w-[34rem] space-y-5">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-300/60 p-1 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5" role="group" aria-label="Vrsta objekta">
              {SAMPLES.map((entry, index) => (
                <button
                  key={entry.type}
                  type="button"
                  aria-pressed={index === pick}
                  onClick={() => choose(index)}
                  className={`rounded-md px-2 py-2 text-sm font-semibold transition-colors sm:text-[15px] ${
                    index === pick ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-white/70'
                  }`}
                >
                  {entry.type}
                </button>
              ))}
            </div>
            <Kota label="Širina" limits={DIMENSION_LIMITS.width} value={size.width} onChange={(width) => setSize((current) => ({ ...current, width }))} />
            <Kota label="Dužina" limits={DIMENSION_LIMITS.length} value={size.length} onChange={(length) => setSize((current) => ({ ...current, length }))} />
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" onClick={() => start(live)} className="btn-tape px-6 py-3.5 text-base">
              Nastavi sa ovim objektom
            </button>
            {onQuick && (
              <button type="button" onClick={onQuick} className="rounded-lg border-[1.5px] border-stone-900 px-5 py-3 text-base font-semibold text-stone-900 hover:bg-stone-900 hover:text-white">
                Brzi izbor u 3 koraka
              </button>
            )}
            {onQuiz && (
              <button type="button" onClick={() => onQuiz()} className="font-semibold text-stone-800 underline decoration-stone-400 underline-offset-4 hover:decoration-stone-900">
                Pomozi mi da izaberem
              </button>
            )}
            <a
              href="/dozvole"
              onClick={(event) => {
                event.preventDefault()
                navigate('/dozvole')
              }}
              className="font-semibold text-stone-800 underline decoration-stone-400 underline-offset-4 hover:decoration-stone-900"
            >
              Treba li mi dozvola?
            </a>
          </div>
        </div>

        {/* List crteža: model u okviru, ispod njega pečat sa merama i cenom. */}
        <figure className="relative overflow-hidden rounded-lg border-[1.5px] border-stone-900 bg-white">
          <GarageView
            {...viewProps(shown)}
            theta={0.7}
            orbit
            autoRotate={!STILL}
            autoRotateSpeed={0.9}
            exploded={apart}
            background={CANVAS}
            className="h-[300px] w-full cursor-grab active:cursor-grabbing sm:h-[400px] xl:h-[460px]"
          />
          <button
            type="button"
            onClick={() => {
              setPhase(false)
              setCycling((value) => !value)
            }}
            aria-pressed={!cycling}
            aria-label={cycling ? 'Zaustavi rastavljanje objekta' : 'Pokreni rastavljanje objekta'}
            title={cycling ? 'Zaustavi rastavljanje objekta' : 'Pokreni rastavljanje objekta'}
            className="absolute top-2 right-2 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow-sm backdrop-blur hover:bg-white"
          >
            {cycling ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <figcaption className="border-t-[1.5px] border-stone-900">
            <dl className="grid grid-cols-2 sm:grid-cols-[1fr_1.3fr_0.8fr_1.6fr]">
              <Stamp label="Objekat" value={sample.type} className="border-r border-b sm:border-b-0" />
              <Stamp label="Širina × dužina" value={`${fmt(shown.dimensions.width)} × ${fmt(shown.dimensions.length)} m`} className="border-b sm:border-r sm:border-b-0" />
              <Stamp label="Osnova" value={`${Math.round(shown.dimensions.width * shown.dimensions.length)} m²`} className="border-r" />
              <Stamp label={`Okvirno, ${VAT_LABEL}`} value={formatRange(total)} strong />
            </dl>
          </figcaption>
        </figure>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-6">
          <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Tri koraka do objekta</h2>
          <ol className="mt-8 grid md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="pb-8 md:pb-0">
                <div className="tape flex h-8 items-start">
                  <span className="font-display bg-stone-950 px-2.5 text-lg leading-8 font-bold text-tape">{index + 1}</span>
                </div>
                <h3 className="font-display mt-4 pr-6 text-2xl font-bold text-stone-950">{step.title}</h3>
                <p className="mt-1.5 max-w-xs pr-6 text-[15px] leading-relaxed text-stone-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-stone-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <div className="max-w-xl">
              <h2 className="text-4xl leading-none font-bold md:text-5xl">Cena bez iznenađenja</h2>
              <p className="mt-4 leading-relaxed text-stone-300">
                Svaki red je jedan posao i jedan majstor: bravar, limar, betonar. Ponudu tražiš za svaki posao posebno ili za ceo objekat od jedne firme.
              </p>
            </div>
            {/* Isti izbor kao na vrhu strane: menja i 3D prikaz gore. */}
            <div>
              <p className="text-xs font-semibold text-stone-400">Računica za</p>
              <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-white/10 p-1 sm:grid-cols-5" role="group" aria-label="Objekat za računicu">
                {SAMPLES.map((entry, index) => (
                  <button
                    key={entry.type}
                    type="button"
                    aria-pressed={index === pick}
                    onClick={() => choose(index)}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${index === pick ? 'bg-tape text-stone-950' : 'text-stone-200 hover:bg-white/10'}`}
                  >
                    {entry.type}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-stone-300">
                {fmt(shown.dimensions.width)} × {fmt(shown.dimensions.length)} m, {Math.round(shown.dimensions.width * shown.dimensions.length)} m² ·{' '}
                <button type="button" onClick={() => hero.current?.scrollIntoView({ behavior: 'smooth' })} className="font-semibold text-white underline underline-offset-4">
                  promeni mere
                </button>
              </p>
            </div>
          </div>
          <div className="mt-10 grid gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <table aria-label="Okvirna cena po poslovima" className="w-full self-start text-left tabular-nums">
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.id} className="border-b border-white/15">
                    <th scope="row" className="py-2.5 pr-4 text-[15px] font-medium text-stone-200">
                      {job.name}
                    </th>
                    <td className="hidden w-2/5 py-2.5 sm:table-cell" aria-hidden="true">
                      <span className="block h-2 rounded-sm bg-tape" style={{ width: `${Math.max(2, (job.total / largest) * 100)}%` }} />
                    </td>
                    <td className="font-display py-2.5 pl-4 text-right text-lg font-semibold whitespace-nowrap">{formatRange(job.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <aside className="self-start rounded-xl bg-tape p-5 text-stone-950">
              <p className="text-sm font-semibold">
                {sample.type} {fmt(shown.dimensions.width)} × {fmt(shown.dimensions.length)} m, okvirno {VAT_LABEL}
              </p>
              <p className="font-display mt-1 text-3xl leading-tight font-bold whitespace-nowrap tabular-nums xl:text-4xl">{formatRange(total)}</p>
              <p className="mt-3 text-sm leading-relaxed text-stone-800">To nije ponuda, već cena materijala. Ispod piše šta nije uračunato i koliko to okvirno košta.</p>
              <button type="button" onClick={() => start(live)} className="mt-4 w-full rounded-lg bg-stone-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">
                Otvori ovaj objekat
              </button>
              {onQuiz && (
                <button type="button" onClick={() => onQuiz({ scene: live, label: sample.name })} className="mt-2 w-full rounded-lg border-[1.5px] border-stone-950 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-stone-950/10">
                  Doteraj ga kroz pitanja
                </button>
              )}
            </aside>
          </div>
          {/* Šta je u ceni i šta nije, a pored toga sam čelični skelet koji je u ceni. */}
          <div className="mt-10 grid gap-x-6 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="rounded-xl bg-white/5 p-4 ring-1 ring-white/15 sm:p-6">
              <CostBox scene={shown} quote={quote} tone="dark" wide />
            </div>
            <figure className="flex flex-col overflow-hidden rounded-xl bg-white text-stone-950">
              <GarageView {...viewProps(shown)} scene={shown} bare theta={0.75} phi={1.1} zoom={1.05} orbit autoRotate={!STILL} autoRotateSpeed={0.7} background="#f5f5f4" className="h-64 w-full flex-1 cursor-grab active:cursor-grabbing" />
              <figcaption className="border-t border-stone-200 px-4 py-3">
                <p className="font-display text-lg leading-tight font-bold">Konstrukcija koja je u ceni</p>
                <p className="mt-1 text-sm leading-snug text-stone-600">
                  {sample.type} {fmt(shown.dimensions.width)} × {fmt(shown.dimensions.length)} × {fmt(shown.dimensions.height)} m: {facts.map((fact) => `${fact.value} ${fact.label}`).slice(0, 2).join(', ')}. Isti skelet bravar dobija sa spiskom rezanja.
                </p>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {onQuiz && (
        <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Ne znaš odakle da kreneš?</h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-stone-600">
                Čarobnjak pita ono što bi pitao majstor, ali bez stručnih reči. Uz svaki odgovor vidiš koliko menja cenu, a posle svakog nivoa biraš da li otvaraš objekat ili ideš u detalje.
              </p>
              <p className="mt-7 font-semibold text-stone-950">Šta želiš da smestiš?</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PURPOSES.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onQuiz({ purpose: entry.id })}
                    className="rounded-lg border-[1.5px] border-stone-300 bg-white px-3 py-2.5 text-left text-sm font-semibold text-stone-900 transition hover:border-stone-900"
                  >
                    {entry.name}
                  </button>
                ))}
              </div>
            </div>
            <ol className="self-start lg:pt-2">
              {WIZARD_LEVELS.map((level, index) => (
                <li key={level.id} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-4 border-t-[1.5px] border-stone-900 py-3">
                  <span className="font-display bg-stone-950 px-2 text-lg leading-7 font-bold text-tape">{index + 1}</span>
                  <span>
                    <strong className="font-display block text-xl text-stone-950">{level.name}</strong>
                    <span className="text-sm text-stone-600">{level.detail}</span>
                  </span>
                  <span className="text-sm font-semibold whitespace-nowrap text-stone-700">{level.questions.length} pitanja</span>
                </li>
              ))}
              <li className="border-t-[1.5px] border-stone-900 pt-3 text-sm text-stone-600">
                Ukupno {WIZARD_TOTAL} pitanja, a staješ kad hoćeš. Čarobnjak je i u konfiguratoru, pod „Vodi me”, i menja objekat koji već crtaš.
              </li>
            </ol>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Gotovi modeli</h2>
            <p className="mt-3 text-stone-600">Kreni od objekta koji liči na tvoj, pa ga prilagodi. Najotvaraniji su prvi.</p>
          </div>
          <button type="button" onClick={() => navigate('/modeli')} className="rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700">
            Svih {MODELS.length} modela
          </button>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {featured.map((model) => (
            <ModelCard key={model.id} model={model} views={views[model.id]} onOpen={openModel} onGuide={onQuiz ? () => onQuiz({ modelId: model.id }) : undefined} compact />
          ))}
        </div>
        <ShotQueue models={featured} />
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 md:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Vidi objekat u svom dvorištu</h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-stone-600">
              U konfiguratoru izaberi „Moja slika“ i stavi fotografiju svog placa u pozadinu, pa okreni objekat da legne na mesto. Na telefonu izaberi „Kamera“ i
              postavi objekat u dvorište kroz kameru, u pravoj veličini.
            </p>
            <button type="button" onClick={() => navigate('/konfigurator')} className="mt-5 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700">
              Otvori konfigurator
            </button>
          </div>
          <ul className="grid gap-3 text-[15px] text-stone-700 sm:grid-cols-2">
            {SHOWCASE.map(([title, text]) => (
              <li key={title} className="border-t-[1.5px] border-stone-900 pt-3">
                <strong className="font-display block text-xl text-stone-950">{title}</strong>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-6">
        <div className="max-w-2xl">
          <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Majstor ne dolazi da izmeri</h2>
          <p className="mt-3 text-stone-600">
            Za {sample.object} {fmt(shown.dimensions.width)} × {fmt(shown.dimensions.length)} m sa vrha strane računica je već izbrojala svaki komad. Majstor to dobija uz upit.
          </p>
        </div>
        <dl className="mt-8 grid grid-cols-2 border-t-[1.5px] border-stone-900 sm:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="border-b border-stone-300 py-4 pr-4">
              <dd className="font-display text-4xl leading-none font-bold text-stone-950 tabular-nums md:text-5xl">{fact.value}</dd>
              <dt className="mt-1.5 text-sm text-stone-600">{fact.label}</dt>
            </div>
          ))}
        </dl>
        <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <figure className="rounded-lg border-[1.5px] border-stone-900 bg-white">
            <figcaption className="flex items-baseline justify-between gap-3 border-b-[1.5px] border-stone-900 px-4 py-2.5">
              <span className="font-display text-lg font-bold text-stone-950">Spisak materijala, izvod</span>
              <span className="text-xs text-stone-500">{estimate.lines.length} stavki ukupno</span>
            </figcaption>
            <table className="w-full text-left text-sm tabular-nums">
              <tbody>
                {estimate.lines.slice(0, 8).map((line, index) => (
                  <tr key={`${line.item}-${index}`} className="border-b border-stone-200 last:border-0">
                    <td className="px-4 py-2 text-xs text-stone-500">{line.section}</td>
                    <th scope="row" className="py-2 pr-3 font-medium text-stone-900">{line.item}</th>
                    <td className="px-4 py-2 text-right whitespace-nowrap text-stone-900">
                      {amount(line.quantity)} {line.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </figure>
          <div>
            <dl className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {DOCS.map(([title, text]) => (
                <div key={title} className="border-t-[1.5px] border-stone-900 pt-3 pb-6">
                  <dt className="font-display text-xl font-bold text-stone-950">{title}</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-stone-600">{text}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-stone-600">
              U konfiguratoru: {WALL_MATERIALS.length} obloga zidova, {ROOF_MATERIALS.length} krovnih pokrivača i {RAL_COLORS.length} RAL boja. Crteže i spiskove dobijaš u paketu Uradi sam, a majstor uz upit.
            </p>
          </div>
        </div>
      </section>

      {gallery?.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="max-w-2xl">
              <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Završeni objekti</h2>
              <p className="mt-3 text-stone-600">Fotografije šalju kupci kad ocene posao, posle potvrđenog završetka.</p>
            </div>
            <button type="button" onClick={() => navigate('/galerija')} className="text-sm font-semibold text-stone-900 underline">
              Sve fotografije
            </button>
          </div>
          <div className="mt-6">
            <GalleryGrid items={gallery.slice(0, 8)} />
          </div>
        </section>
      )}

      {partners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
          <div className="max-w-2xl">
            <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Uporedi komplet ponude</h2>
            <p className="mt-3 text-stone-600">
              Firma daje cene za ceo paket, pa ne skupljaš lim i šrafove sa više strana. Ponuda se računa za tvoj objekat u delu Računica.
            </p>
          </div>
          <ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {partners.map((partner) => (
              <li key={partner.id} className="border-t border-stone-300 py-3">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-xl font-bold text-stone-950">{partner.name}</span>
                  {partner.sponsored && <span className="rounded-sm bg-tape-soft px-1.5 text-xs text-stone-800">Sponzorisano</span>}
                </p>
                <p className="text-[15px] text-stone-600">{partner.city}</p>
                <p className="mt-1 text-sm text-stone-500">{partner.packages.map(packageName).join(', ')}</p>
                <p className="mt-1.5"><TrustBadge jobs={partner.completedJobs} verified={partner.verified} protectedBy={partner.protected} reviews={partner.reviews} features={partner.terms?.features} /></p>
                <a href={`/firma/${partner.id}`} onClick={(event) => { event.preventDefault(); navigate(`/firma/${partner.id}`) }} className="mt-1 inline-block text-sm text-stone-800 underline">
                  Profil firme
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-x-12 gap-y-12 px-4 py-16 md:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Radiš ili prodaješ?</h2>
            <div className="mt-6 border-t-[1.5px] border-stone-900 pt-4">
              <h3 className="font-display text-2xl font-bold text-stone-950">Radiš montažne objekte, krovove ili vrata</h3>
              <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-stone-600">
                Majstori na Meri dobijaju upite sa gotovom računicom i crtežom. Plaćaš samo kad posao prihvatiš. Nalog majstora otvara Mera, na poziv.
              </p>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600" aria-label="Gradovi sa radionicama">
                {cities.map((city) => (
                  <li key={city}>{city}</li>
                ))}
              </ul>
            </div>
            <div className="mt-8 border-t-[1.5px] border-stone-900 pt-4">
              <h3 className="font-display text-2xl font-bold text-stone-950">Prodaješ lim, panele, vrata ili elektro opremu</h3>
              <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-stone-600">
                Dobavljač materijala unese cenovnik jednom. Kupci vide njegovu komplet ponudu za svoj objekat, a stižu mu upiti sa gotovim spiskom stavki. Nalog dobavljača otvara Mera, na poziv.
                Paketi su: {PACKAGES.map((pack) => pack.name.toLowerCase()).join(', ')}.
              </p>
            </div>
          </div>
          <div>
            <h2 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Kratki odgovori</h2>
            <div className="mt-6 border-t-[1.5px] border-stone-900">
              {QUESTIONS.map(([title, text]) => (
                <details key={title} className="group border-b border-stone-300">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 py-3 font-semibold text-stone-950">
                    {title}
                    <span aria-hidden="true" className="font-display text-2xl leading-none text-stone-500 transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="max-w-xl pb-4 text-[15px] leading-relaxed text-stone-600">{text}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

    </div>
  )
}

// Kota: mera se menja povlačenjem po kotnoj liniji.
function Kota({ label, limits, value, onChange }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[15px] font-semibold text-stone-700">{label}</span>
        <span className="font-display text-2xl leading-none font-bold text-stone-950 tabular-nums">{fmt(value)} m</span>
      </span>
      <input
        type="range"
        className="kota"
        min={limits.min}
        max={limits.max}
        step={limits.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function Stamp({ label, value, strong = false, className = '' }) {
  return (
    <div className={`border-stone-300 px-3 py-2.5 ${strong ? 'bg-tape' : ''} ${className}`}>
      <dt className={`text-xs ${strong ? 'text-stone-800' : 'text-stone-500'}`}>{label}</dt>
      <dd className="font-display text-xl leading-tight font-bold whitespace-nowrap text-stone-950 tabular-nums sm:text-2xl">{value}</dd>
    </div>
  )
}

function fmt(value) {
  return value.toFixed(1).replace('.', ',')
}

function amount(value) {
  return Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 1 })
}

// Brojevi za majstora iz računice: komadi profila, kilaža, lim i samorezi.
function shopFacts(estimate) {
  const sum = (test) => estimate.lines.filter(test).reduce((total, line) => total + (Number(line.quantity) || 0), 0)
  const pieces = sum((line) => line.section === 'Konstrukcija' && line.unit === 'kom')
  const steel = estimate.lines.find((line) => line.section === 'Konstrukcija' && line.unit === 'kg')?.quantity
  const sheet = sum((line) => line.unit === 'm²' && (line.item === 'Zidna obloga, neto' || line.item === 'Krovna površina'))
  const screws = sum((line) => line.section === 'Spojni materijal' && line.unit === 'kom')
  return [
    { label: 'komada čeličnih profila', value: amount(pieces) },
    steel ? { label: 'kg čelika u konstrukciji', value: amount(Math.round(steel)) } : null,
    { label: 'm² lima i panela', value: amount(Math.round(sheet)) },
    screws ? { label: 'samoreza i ankera', value: amount(screws) } : { label: 'stavki na spisku', value: amount(estimate.lines.length) },
  ].filter(Boolean)
}

function viewProps(scene) {
  return {
    dimensions: scene.dimensions,
    ...sceneMaterials(scene),
    windows: scene.windows,
    door: scene.door,
    roof: scene.roof,
    gutters: scene.gutters !== false,
    pedestrianDoors: scene.pedestrianDoors || [],
    canopy: scene.canopy,
    buildingType: scene.buildingType,
    theta: 0.6,
  }
}

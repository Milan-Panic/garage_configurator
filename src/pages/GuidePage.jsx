import { useEffect, useMemo, useState } from 'react'
import { BookOpen, MapPin } from 'lucide-react'
import { MODELS } from '../catalog'
import { buildEstimate } from '../estimate'
import { CITIES, CITY_PAGES_REVIEWED, GUIDES, cityPath, guideBySlug, guidePath } from '../guides'
import { useMeta } from '../meta'
import { modelPrice } from '../modelView'
import { navigate } from '../nav'
import { mergePrices, orientationQuote, packageName } from '../prices'
import { VAT_LABEL, costBreakdown, formatRange, formatSpan } from '../pricing'
import { Comments } from '../components/Comments'
import { TrustBadge } from '../components/TrustBadge'

const PRICES = mergePrices(null)

function Link({ to, children, className = 'underline' }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        event.preventDefault()
        navigate(to)
      }}
      className={className}
    >
      {children}
    </a>
  )
}

function Page({ children }) {
  return (
    <div className="h-full overflow-y-auto">
      <article className="mx-auto max-w-3xl px-5 py-10 text-[16px] leading-relaxed text-stone-800 md:px-6">{children}</article>
    </div>
  )
}

function H2({ children }) {
  return <h2 className="mt-8 text-2xl font-semibold text-stone-950">{children}</h2>
}

function Cta({ text = 'Nacrtaj svoj objekat i vidi cenu' }) {
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <button type="button" onClick={() => navigate('/konfigurator')} className="btn-tape px-5 py-2.5 text-base">
        {text}
      </button>
      <button type="button" onClick={() => navigate('/modeli')} className="rounded-lg border border-stone-300 bg-white px-5 py-2.5 font-medium text-stone-900">
        Gotovi modeli
      </button>
    </div>
  )
}

function Draft({ reviewed }) {
  if (reviewed) return null
  return <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">Radna verzija teksta: strana još nije prijavljena pretraživačima.</p>
}

const garages = MODELS.filter((model) => model.category === 'garaze')

// „6 × 6,5 m“, a za objekte u nizu „3 × (3,2 × 6 m)“.
function sizeLabel(scene) {
  const { width, length } = scene.dimensions
  const one = `${String(width).replace('.', ',')} × ${String(length).replace('.', ',')} m`
  return (scene.units || 1) > 1 ? `${scene.units} × (${one})` : one
}

/* ---------- Spisak vodiča ---------- */

export function GuidesIndex() {
  useMeta({ title: 'Vodiči', description: 'Vodiči za kupce montažnih garaža, ostava i hala: cene, lim, šta ulazi u ponudu, i stranice po gradovima.' })
  return (
    <Page>
      <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Vodiči</h1>
      <p className="mt-3 text-stone-700">Kratko i bez reklame: šta treba da znaš pre nego što naručiš montažni objekat.</p>
      <ul className="mt-6 space-y-3">
        {GUIDES.map((guide) => (
          <li key={guide.slug} className="rounded-xl bg-white p-4 ring-1 ring-stone-200">
            <Link to={guidePath(guide.slug)} className="flex items-center gap-2 text-lg font-semibold text-stone-950 hover:underline">
              <BookOpen size={18} className="text-stone-500" />
              {guide.title}
            </Link>
            <p className="mt-1 text-sm text-stone-600">{guide.description}</p>
          </li>
        ))}
      </ul>
      <H2>Montažne garaže po gradovima</H2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {CITIES.map((city) => (
          <li key={city.slug}>
            <Link to={cityPath(city.slug)} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-sm text-stone-800 ring-1 ring-stone-300 hover:bg-stone-50">
              <MapPin size={13} />
              {city.name}
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  )
}

/* ---------- Pojedinačni vodič ---------- */

export function GuidePage({ slug }) {
  const guide = guideBySlug(slug)
  useMeta({ title: guide?.title || 'Vodič nije pronađen', description: guide?.description, noindex: !guide?.reviewed })
  if (!guide) {
    return (
      <Page>
        <h1 className="text-3xl font-bold text-stone-950">Vodič nije pronađen</h1>
        <p className="mt-3">
          <Link to="/vodici">Svi vodiči</Link>
        </p>
      </Page>
    )
  }
  const Body = BODIES[slug]
  return (
    <Page>
      <Draft reviewed={guide.reviewed} />
      <p className="text-sm text-stone-500">
        <Link to="/vodici">Vodiči</Link>
      </p>
      <h1 className="mt-1 text-4xl leading-tight font-bold text-stone-950 md:text-5xl">{guide.title}</h1>
      <Body />
      <Comments topic={`vodic-${slug}`} />
    </Page>
  )
}

function PriceGuide() {
  const rows = useMemo(() => garages.map((model) => ({ model, total: modelPrice(model.scene) })).sort((a, b) => a.total - b.total), [])
  const sample = garages.find((model) => model.id === 'garaza-dva-auta') ?? garages[0]
  const extras = useMemo(() => {
    const quote = orientationQuote(sample.scene, buildEstimate(sample.scene), PRICES)
    return costBreakdown(sample.scene, quote).extras
  }, [sample])
  const { width, length } = sample.scene.dimensions
  return (
    <>
      <p className="mt-4">
        Cena montažne garaže najviše zavisi od veličine, vrste zidova (trapezni lim ili sendvič panel) i vrata. Ispod su okvirne cene materijala za gotove modele sa Mere,
        {` ${VAT_LABEL}`}. Računaju se iz istog cenovnika kao konfigurator, pa se slažu sa onim što vidiš kad nacrtaš svoj objekat.
      </p>
      <H2>Okvirne cene po modelu</H2>
      <div className="mt-3 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 text-stone-600">
            <tr>
              <th className="px-3 py-2 font-medium">Model</th>
              <th className="px-3 py-2 font-medium">Mere</th>
              <th className="px-3 py-2 text-right font-medium">Materijal, okvirno</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ model, total }) => (
              <tr key={model.id} className="border-t border-stone-200">
                <td className="px-3 py-2 font-medium text-stone-900">{model.name}</td>
                <td className="px-3 py-2 text-stone-600 tabular-nums">
                  {sizeLabel(model.scene)}
                </td>
                <td className="px-3 py-2 text-right text-stone-900 tabular-nums">{formatRange(total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-stone-600">Cene su procena za materijal. Tačnu cenu daje firma kad pošalješ upit sa svojim crtežom.</p>
      <H2>Šta se plaća pored materijala</H2>
      <p className="mt-2">
        Za garažu {String(width).replace('.', ',')} × {String(length).replace('.', ',')} m treba računati i na ove troškove. Neki su u ponudi firme, a neki ne, pa pitaj za svaki:
      </p>
      <ul className="mt-3 space-y-1.5">
        {extras.map((item) => (
          <li key={item.name} className="flex flex-wrap justify-between gap-x-4 border-b border-stone-200 pb-1.5">
            <span>{item.name}</span>
            <span className="font-medium text-stone-950 tabular-nums">{formatSpan(item.span)}</span>
          </li>
        ))}
      </ul>
      <H2>Kako da platiš manje</H2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>Jednovodni krov je jednostavniji i obično jeftiniji od dvovodnog.</li>
        <li>Trapezni lim je jeftiniji od sendvič panela. Panel se isplati ako garažu greješ ili u njoj radiš.</li>
        <li>Ručna sekcijska ili rolo vrata koštaju manje od vrata sa motorom; motor može da se doda kasnije.</li>
        <li>Uporedi bar dve ponude za isti crtež, sa istim stavkama. Pogledaj vodič <Link to={guidePath('sta-ulazi-u-cenu')}>Šta ulazi u cenu</Link>.</li>
      </ul>
      <Cta />
    </>
  )
}

function SheetGuide() {
  return (
    <>
      <p className="mt-4">
        Na slici lim od 0,5 mm i lim od 0,7 mm izgledaju isto. Razlika je u tome koliko nose, koliko traju pod snegom i gradom, i koliko koštaju. Zato debljina mora da piše u ponudi.
      </p>
      <H2>Šta znači debljina</H2>
      <p className="mt-2">
        Debljina je debljina čeličnog lima, obično od 0,4 do 0,8 mm. Neki prodavci navode debljinu zajedno sa slojem boje i cinka, pa je lim tanji nego što piše. Pitaj da li je navedena
        debljina čelika ili ukupna.
      </p>
      <H2>Poređenje</H2>
      <div className="mt-3 overflow-hidden rounded-xl bg-white ring-1 ring-stone-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 text-stone-600">
            <tr>
              <th className="px-3 py-2 font-medium" />
              <th className="px-3 py-2 font-medium">0,5 mm</th>
              <th className="px-3 py-2 font-medium">0,7 mm</th>
            </tr>
          </thead>
          <tbody className="[&_td]:px-3 [&_td]:py-2 [&_tr]:border-t [&_tr]:border-stone-200">
            <tr>
              <td className="font-medium text-stone-900">Težina ravnog lima</td>
              <td>oko 4 kg/m²</td>
              <td>oko 5,5 kg/m²</td>
            </tr>
            <tr>
              <td className="font-medium text-stone-900">Krutost</td>
              <td>dovoljna za manje raspone</td>
              <td>nosi veći razmak između rožnjača</td>
            </tr>
            <tr>
              <td className="font-medium text-stone-900">Sneg i grad</td>
              <td>lakše se ulubi</td>
              <td>otporniji na udare i opterećenje</td>
            </tr>
            <tr>
              <td className="font-medium text-stone-900">Cena</td>
              <td>niža</td>
              <td>viša, otprilike srazmerno težini</td>
            </tr>
          </tbody>
        </table>
      </div>
      <H2>Šta da izabereš</H2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>
          <strong>Garaža i ostava</strong> u ravnici, sa uobičajenim razmakom rožnjača: 0,5 mm je najčešći izbor.
        </li>
        <li>
          <strong>Krov u brdskom kraju</strong>, gde pada više snega, ili veći razmak rožnjača: biraj 0,6 ili 0,7 mm. Debljina i razmak rožnjača idu zajedno, pa to proveri sa firmom.
        </li>
        <li>
          <strong>Hala i magacin</strong> sa većim rasponima: deblji lim ili deblji profil (T35, T55), prema proračunu firme.
        </li>
        <li>Na zidovima je opterećenje manje nego na krovu, pa se zid često radi tanjim limom od krova.</li>
      </ul>
      <H2>Pitaj pre plaćanja</H2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>Koja je debljina čelika, i da li je ista za krov i zidove?</li>
        <li>Koji je profil (T18, T35…) i koliki je razmak rožnjača?</li>
        <li>Kakva je zaštita: cink, boja, i koliko godina garancije daju na boju?</li>
      </ul>
      <p className="mt-4 text-sm text-stone-600">
        U konfiguratoru biraš profil i boju lima, a Mera proverava da li konstrukcija nosi sneg za tvoj kraj. Debljinu lima napiši u poruci uz upit.
      </p>
      <Cta />
    </>
  )
}

function CostGuide() {
  const sample = garages.find((model) => model.id === 'garaza-dva-auta') ?? garages[0]
  const breakdown = useMemo(() => costBreakdown(sample.scene, orientationQuote(sample.scene, buildEstimate(sample.scene), PRICES)), [sample])
  return (
    <>
      <p className="mt-4">
        Dve ponude za istu garažu mogu da se razlikuju i za trećinu, a da nijedna nije prevara: jedna ima montažu i prevoz, druga samo materijal. Pre poređenja proveri šta je u
        kojoj ponudi.
      </p>
      <H2>Obično je u ceni materijala</H2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {breakdown.included.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <H2>Često se doplaćuje</H2>
      <p className="mt-2 text-sm text-stone-600">Primer za garažu {sample.scene.dimensions.width} × {String(sample.scene.dimensions.length).replace('.', ',')} m, okvirno:</p>
      <ul className="mt-2 space-y-1.5">
        {breakdown.extras.map((item) => (
          <li key={item.name} className="border-b border-stone-200 pb-1.5">
            <span className="flex flex-wrap justify-between gap-x-4">
              <span>{item.name}</span>
              <span className="font-medium text-stone-950 tabular-nums">{formatSpan(item.span)}</span>
            </span>
            {item.note && <span className="block text-xs text-stone-500">{item.note}</span>}
          </li>
        ))}
      </ul>
      <H2>Kako da uporediš dve ponude</H2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5">
        <li>Traži pisanu ponudu sa stavkama, ne samo ukupnu cenu.</li>
        <li>Proveri da li su cene sa PDV-om. Razlika je 20%.</li>
        <li>Uporedi debljinu lima, vrstu panela i vrata. Vidi vodič <Link to={guidePath('lim-0-5-ili-0-7')}>Lim 0,5 ili 0,7 mm</Link>.</li>
        <li>Pitaj za prevoz, montažu, oluke i opšivke. Te stavke se često izostave pa dodaju na kraju.</li>
        <li>Avans daj samo uz avansni račun, po fazama, ne ceo iznos unapred.</li>
      </ol>
      <p className="mt-4">U Računici na Meri sve ponude firmi stoje u istim kolonama, sa PDV-om, garancijom i rokom montaže, pa ih porediš jednu do druge.</p>
      <Cta text="Nacrtaj objekat i uporedi ponude" />
    </>
  )
}

const BODIES = {
  'koliko-kosta-montazna-garaza': PriceGuide,
  'lim-0-5-ili-0-7': SheetGuide,
  'sta-ulazi-u-cenu': CostGuide,
}

/* ---------- Stranica po gradu ---------- */

function sameCity(value, city) {
  const norm = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj')
  return norm(value).includes(norm(city.name))
}

export function CityPage({ slug }) {
  const city = CITIES.find((entry) => entry.slug === slug) ?? null
  useMeta({
    title: city ? `Montažne garaže ${city.name}` : 'Grad nije pronađen',
    description: city ? `Montažne garaže, ostave i hale u ${city.in}: okvirne cene, firme i majstori sa Mere, i šta treba znati o dozvoli.` : undefined,
    noindex: !CITY_PAGES_REVIEWED,
  })
  const [partners, setPartners] = useState([])
  const [craftsmen, setCraftsmen] = useState([])

  useEffect(() => {
    let stop = false
    fetch('/api/offers')
      .then((response) => response.json())
      .then((payload) => !stop && setPartners(payload.partners || []))
      .catch(() => {})
    fetch('/api/craftsmen')
      .then((response) => response.json())
      .then((payload) => !stop && setCraftsmen(payload.craftsmen || []))
      .catch(() => {})
    return () => {
      stop = true
    }
  }, [])

  const rows = useMemo(() => garages.slice(0, 5).map((model) => ({ model, total: modelPrice(model.scene) })), [])
  if (!city) {
    return (
      <Page>
        <h1 className="text-3xl font-bold text-stone-950">Grad nije pronađen</h1>
        <p className="mt-3">
          <Link to="/vodici">Svi vodiči i gradovi</Link>
        </p>
      </Page>
    )
  }
  const localPartners = partners.filter((partner) => sameCity(partner.city, city) || sameCity(partner.delivery, city))
  const localCraftsmen = craftsmen.filter((entry) => sameCity(entry.city, city))

  return (
    <Page>
      <Draft reviewed={CITY_PAGES_REVIEWED} />
      <p className="text-sm text-stone-500">
        <Link to="/vodici">Vodiči</Link> · Gradovi
      </p>
      <h1 className="mt-1 text-4xl leading-tight font-bold text-stone-950 md:text-5xl">Montažne garaže {city.name}</h1>
      <p className="mt-4">
        Na Meri nacrtaš garažu, ostavu ili halu u 3D, vidiš okvirnu cenu materijala i šta se plaća posebno, i pošalješ upit firmama i majstorima. Za objekat u {city.in} na cenu
        utiče i prevoz od firme do placa, pa ga pitaj u ponudi.
      </p>

      <H2>Okvirne cene garaža</H2>
      <ul className="mt-3 space-y-1.5">
        {rows.map(({ model, total }) => (
          <li key={model.id} className="flex flex-wrap justify-between gap-x-4 border-b border-stone-200 pb-1.5">
            <span>
              {model.name}, {sizeLabel(model.scene)}
            </span>
            <span className="font-medium text-stone-950 tabular-nums">{formatRange(total)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-stone-600">
        Materijal, {VAT_LABEL}. Više u vodiču <Link to={guidePath('koliko-kosta-montazna-garaza')}>Koliko košta montažna garaža</Link>.
      </p>

      <H2>Firme i majstori</H2>
      {localPartners.length === 0 && localCraftsmen.length === 0 ? (
        <p className="mt-2 text-stone-700">
          Mera još nema firmu ili majstora sa sedištem u {city.in}. Upit i dalje možeš da pošalješ firmama koje dostavljaju u tvoj kraj; to piše u njihovoj ponudi.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {localPartners.map((partner) => (
            <li key={partner.id} className="rounded-xl bg-white p-3 text-sm ring-1 ring-stone-200">
              <Link to={`/firma/${partner.id}`} className="font-semibold text-stone-950 hover:underline">
                {partner.name}
              </Link>
              <span className="text-stone-600">
                {' '}
                · {partner.city} · {partner.packages.map(packageName).join(', ')}
              </span>
              <span className="mt-1 block">
                <TrustBadge jobs={partner.completedJobs} verified={partner.verified} protectedBy={partner.protected} reviews={partner.reviews} features={partner.terms?.features} />
              </span>
            </li>
          ))}
          {localCraftsmen.map((entry) => (
            <li key={entry.id} className="rounded-xl bg-white p-3 text-sm ring-1 ring-stone-200">
              <Link to={`/majstor/${entry.id}`} className="font-semibold text-stone-950 hover:underline">
                {entry.shop}
              </Link>
              <span className="text-stone-600"> · {entry.profession}</span>
              <span className="mt-1 block">
                <TrustBadge jobs={entry.completedJobs} verified={entry.verified} protectedBy={entry.protected} reviews={entry.reviews} features={entry.features} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <H2>Dozvola</H2>
      <p className="mt-2">
        Da li za garažu treba dozvola i koja, zavisi od veličine objekta i planskog dokumenta za tvoju parcelu. Proverava se u opštinskoj službi za urbanizam. Koraci i izvori su na
        strani <Link to="/dozvole">Dozvole</Link>.
      </p>
      <Cta />
      <Comments topic={`grad-${city.slug}`} title={`Pitanja i iskustva: ${city.name}`} />
    </Page>
  )
}

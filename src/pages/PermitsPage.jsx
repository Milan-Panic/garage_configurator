import { CheckCircle2, FileText, TriangleAlert, XCircle } from 'lucide-react'
import { navigate } from '../nav'
import { Comments } from '../components/Comments'
import { useMeta } from '../meta'

const LAW = {
  label: 'Zakon o planiranju i izgradnji',
  detail: 'Sl. glasnik RS, poslednja izmena 80/2026. Definicija pomoćnog objekta je u članu 2, a rešenje o odobrenju u članu 145.',
  url: 'https://www.paragraf.rs/propisi/zakon_o_planiranju_i_izgradnji.html',
}
const RULEBOOK = {
  label: 'Pravilnik o posebnoj vrsti objekata i radova',
  detail: 'Sl. glasnik RS, 87/2023, 16/2024 i 16/2026. Izuzeci su u članu 2, a objekti na osnovu rešenja u članu 4.',
  url: 'https://www.paragraf.rs/propisi/pravilnik-posebne-vrste-objekata-radova-za-koje-nije-potrebno-pribavljati-akt.html',
}
const ARTPROING = {
  label: 'Art Pro Ing: Do koliko kvadrata ne treba dozvola?',
  detail: 'Stručni tekst, nije propis.',
  url: 'https://artproing.rs/do-koliko-kvadrata-ne-treba-dozvola/',
}
const N1 = {
  label: 'N1: Nova pravila za solarne elektrane',
  detail: 'Novinski tekst o izmenama iz 2026.',
  url: 'https://n1info.rs/zeleni-kutak/solarne-elektrane-srbija-nova-pravila-dozvole-mali-proizvodjaci/',
}
const GRADNJA = {
  label: 'Gradnja.rs: Ključne izmene Zakona o planiranju i izgradnji',
  detail: 'Stručni tekst, nije propis.',
  url: 'https://www.gradnja.rs/kljucne-izmene-zakon-o-planiranju-i-izgradnji/',
}

const MINISTRY = {
  label: 'Ministarstvo građevinarstva, saobraćaja i infrastrukture',
  detail: 'Zvanični sajt: propisi, pravilnici i obrasci za izgradnju.',
  url: 'https://www.mgsi.gov.rs/',
}
const CEOP = {
  label: 'Elektronske dozvole (CEOP)',
  detail: 'Zvanični portal preko kog se predaje zahtev za rešenje iz člana 145 i za građevinsku dozvolu.',
  url: 'https://ceop.apr.gov.rs/eregistrationportal/',
}

const SOURCES = [LAW, RULEBOOK, MINISTRY, CEOP, ARTPROING, N1, GRADNJA]

const CASES = [
  {
    title: 'Garaža ili ostava uz kuću',
    answer: 'Obično rešenje o odobrenju, bez građevinske dozvole',
    level: 'paper',
    rules: [
      ['yes', 'Na istoj parceli kao kuća, i služi kući'],
      ['paper', 'Rešenje iz člana 145, uz tehničku dokumentaciju; odluka za pet radnih dana'],
      ['no', 'Gradnja pre rešenja i prijave radova'],
    ],
    text: 'Zakon garaže i ostave navodi kao primer pomoćnog objekta, a to je objekat koji služi glavnom objektu i gradi se na istoj parceli. Takvi objekti se grade na osnovu rešenja iz člana 145. Uz zahtev ide tehnička dokumentacija, a rok za odluku je pet radnih dana.',
    sources: [LAW, RULEBOOK],
  },
  {
    title: 'Nadstrešnica do 20 m²',
    answer: 'Akt nije potreban, uz uslove',
    level: 'yes',
    rules: [
      ['yes', 'Osnova do 20 m²'],
      ['yes', 'Na istoj parceli kao glavni objekat'],
      ['no', 'Da ometa korišćenje susednih objekata'],
      ['no', 'Zatvorena zidovima: tada više nije nadstrešnica'],
    ],
    text: 'Važi za nadstrešnicu osnove do 20 m² na istoj parceli kao glavni objekat, ako ne ometa korišćenje susednih objekata. Stručni sajtovi upozoravaju da nadstrešnica zatvorena zidovima više nije nadstrešnica.',
    sources: [RULEBOOK, ARTPROING],
  },
  {
    title: 'Radionica ili magacin bez kuće na parceli',
    answer: 'Računaj na građevinsku dozvolu',
    level: 'no',
    rules: [
      ['no', 'Bez kuće na parceli nije pomoćni objekat'],
      ['no', 'Zaseban poslovni prostor ne ide kao pomoćni objekat'],
      ['paper', 'Proveri u opštini pre porudžbine materijala'],
    ],
    text: 'Bez glavnog objekta na istoj parceli ovo nije pomoćni objekat. Isto važi kad objekat služi kao zaseban poslovni prostor. Tada je najverovatnije potrebna građevinska dozvola, pa to proveri pre porudžbine materijala. Ovo je naše tumačenje definicije iz zakona, zato ga potvrdi u opštini.',
    sources: [LAW],
  },
  {
    title: 'Objekat na poljoprivrednom gazdinstvu',
    answer: 'Do 50 m² akt nije potreban',
    level: 'yes',
    rules: [
      ['yes', 'Ekonomski objekat do 50 m² bruto površine'],
      ['paper', 'Veći od 50 m²: rešenje o odobrenju'],
    ],
    text: 'Pravilnik izuzima ekonomske objekte do 50 m² bruto površine. Veći ekonomski objekti idu preko rešenja o odobrenju.',
    sources: [RULEBOOK],
  },
  {
    title: 'Solarni paneli',
    answer: 'Do 10,8 kW akt nije potreban',
    level: 'yes',
    rules: [
      ['yes', 'Do 10,8 kW, za sopstvene potrebe'],
      ['paper', 'Od 10,8 do 150 kW: rešenje o odobrenju'],
      ['paper', 'Priključenje na mrežu: poseban postupak preko Elektrodistribucije'],
    ],
    text: 'Važi za elektranu za sopstvene potrebe. Od 10,8 do 150 kW treba rešenje o odobrenju. Priključenje na mrežu je poseban postupak preko Elektrodistribucije.',
    sources: [RULEBOOK, N1],
  },
]

const STEPS = [
  'Proveri u opštini šta lokalni plan dozvoljava na tvojoj parceli. Tu su udaljenost od međe, zauzetost parcele i visina.',
  'Proveri da li si vlasnik parcele i da li je glavni objekat upisan i legalan, jer se uz zahtev dokazuje pravo na zemljištu ili objektu.',
  'Ako treba rešenje ili dozvola, projektant priprema tehničku dokumentaciju, a zahtev se podnosi nadležnom organu.',
  'Po dobijanju rešenja prijavi radove, pa tek onda kreni sa gradnjom.',
]

function SourceLink({ source }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer" className="underline hover:text-stone-900">
      {source.label}
    </a>
  )
}

// Zeleno: može bez papira. Žuto: treba rešenje. Crveno: ne može bez dozvole.
const LEVELS = {
  yes: { icon: CheckCircle2, tone: 'text-emerald-600', badge: 'bg-emerald-50 text-emerald-900 ring-emerald-300', bar: 'border-l-emerald-500', label: 'Bez papira, uz uslove' },
  paper: { icon: FileText, tone: 'text-amber-600', badge: 'bg-amber-50 text-amber-950 ring-amber-300', bar: 'border-l-amber-500', label: 'Treba rešenje' },
  no: { icon: XCircle, tone: 'text-red-600', badge: 'bg-red-50 text-red-900 ring-red-300', bar: 'border-l-red-500', label: 'Treba građevinska dozvola' },
}

function Mark({ kind, size = 18 }) {
  const level = LEVELS[kind]
  const Icon = level.icon
  return <Icon size={size} className={`mt-0.5 shrink-0 ${level.tone}`} aria-label={level.label} />
}

export function PermitsPage() {
  useMeta({ title: 'Dozvole za montažne objekte', description: 'Kada za garažu, ostavu ili halu treba dozvola, koji su koraci i gde se proverava. Uz izvore iz propisa.' })
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-4xl leading-none font-bold text-stone-950 md:text-5xl">Da li ti treba dozvola?</h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-700">
          Zakon ne pravi izuzetak zato što je objekat montažni. Važno je čemu služi i gde stoji, pre svega da li je uz glavni objekat na istoj parceli.
          Kratak pregled ispod je napravljen iz propisa i tekstova sa interneta.
        </p>
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-950 ring-1 ring-amber-200">
          Ovo je opšta informacija, nije pravni savet. Propisi se menjaju, a konačan odgovor za tvoju parcelu daje opštinska služba za urbanizam.
          Mera ne odgovara za odluke donete na osnovu ovog pregleda. Ko hoće da istraži više, propisi i zvanični izvori su{' '}
          <a href="#izvori" className="font-medium underline">
            na dnu strane
          </a>
          . Pregled je sastavljen u novembru 2026.
        </p>

        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-700" aria-label="Značenje oznaka">
          <li className="flex items-center gap-1.5"><Mark kind="yes" /> Može bez papira</li>
          <li className="flex items-center gap-1.5"><Mark kind="paper" /> Treba rešenje</li>
          <li className="flex items-center gap-1.5"><Mark kind="no" /> Ne može bez dozvole</li>
        </ul>

        <div className="mt-4 space-y-3">
          {CASES.map((item) => (
            <section key={item.title} className={`rounded-xl border border-l-4 border-stone-300 bg-white p-4 ${LEVELS[item.level].bar}`}>
              <div className="flex items-start gap-2">
                <Mark kind={item.level} size={22} />
                <div className="min-w-0">
                  <h2 className="font-semibold text-stone-950">{item.title}</h2>
                  <p className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ring-1 ${LEVELS[item.level].badge}`}>{item.answer}</p>
                </div>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm text-stone-800">
                {item.rules.map(([kind, text]) => (
                  <li key={text} className="flex items-start gap-2">
                    <Mark kind={kind} size={16} />
                    <span className={kind === 'no' ? 'text-red-900' : undefined}>{text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">{item.text}</p>
              <p className="mt-2 text-xs text-stone-500">
                Izvor:{' '}
                {item.sources.map((source, index) => (
                  <span key={source.url}>
                    {index > 0 && ' · '}
                    <SourceLink source={source} />
                  </span>
                ))}
              </p>
            </section>
          ))}
        </div>

        <h2 className="mt-10 text-xl font-semibold text-stone-950">Šta prvo da uradiš</h2>
        <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-stone-700">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <section className="mt-10 rounded-xl border border-red-300 bg-red-50 p-4">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-red-950">
            <TriangleAlert size={22} className="text-red-600" />
            Šta ako gradiš bez papira
          </h2>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-red-950">
            <li className="flex items-start gap-2"><Mark kind="no" size={16} /> Građevinska inspekcija može da obustavi radove.</li>
            <li className="flex items-start gap-2"><Mark kind="no" size={16} /> Može da naloži uklanjanje objekta.</li>
            <li className="flex items-start gap-2"><Mark kind="yes" size={16} /> Zato prvo proveri papire, pa tek onda poruči materijal.</li>
          </ul>
          <p className="mt-2 text-xs text-red-900/70">
            Izvor: <SourceLink source={GRADNJA} />
          </p>
        </section>

        <button
          type="button"
          onClick={() => navigate('/konfigurator')}
          className="mt-8 rounded-lg bg-accent-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-600"
        >
          Složi objekat
        </button>

        <h2 id="izvori" className="mt-10 scroll-mt-4 text-xl font-semibold text-stone-950">Izvori</h2>
        <p className="mt-2 text-sm text-stone-700">Propisi su prvi na spisku. Pročitaj važeći tekst, jer se izmene objavljuju u Službenom glasniku.</p>
        <ul className="mt-3 space-y-2 text-sm text-stone-700">
          {SOURCES.map((source) => (
            <li key={source.url}>
              <SourceLink source={source} />
              <span className="block text-xs text-stone-500">{source.detail}</span>
            </li>
          ))}
        </ul>

        <Comments topic="dozvole" title="Pitanja i iskustva sa dozvolama" />
      </div>
    </div>
  )
}

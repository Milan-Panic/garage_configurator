import { useMemo } from 'react'
import { CheckCircle2, Lightbulb, TriangleAlert } from 'lucide-react'
import { IDEAS, compareIdea } from '../ideas'
import { useMeta } from '../meta'
import { formatRange } from '../pricing'

const kg = (value) => `${(Math.round(value / 10) * 10).toLocaleString('sr-RS')} kg`
const pct = (value) => `${Math.round(value * 100)}%`

// Razlika rečima: ušteda, skoro ista cena ili skuplje.
function verdict(result) {
  if (Math.abs(result.share) < 0.02) return { tone: 'bg-stone-100 text-stone-800', text: 'Cena je skoro ista. Odlučuje ono što ti je važnije od novca.' }
  if (result.saved > 0) return { tone: 'bg-emerald-50 text-emerald-950', text: `Jeftinije za ${formatRange(result.saved)}, ${pct(result.share)} od cene objekta.` }
  return { tone: 'bg-amber-50 text-amber-950', text: `Skuplje za ${formatRange(-result.saved)}.` }
}

function Variant({ label, data, better, onOpen }) {
  return (
    <div className={`flex flex-col rounded-xl border p-3 ${better ? 'border-emerald-300 bg-emerald-50/40' : 'border-stone-200 bg-white'}`}>
      <p className="text-sm font-semibold text-stone-950">{label}</p>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-stone-500">Okvirna cena</dt>
          <dd className="font-medium tabular-nums">{formatRange(data.total)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-stone-500">Čelik</dt>
          <dd className="font-medium tabular-nums">{kg(data.kg)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-stone-500">Gruba provera</dt>
          <dd className={data.ok ? 'text-emerald-700' : 'text-amber-700'}>{data.ok ? 'prolazi' : 'ne prolazi'}</dd>
        </div>
      </dl>
      <button type="button" onClick={() => onOpen(data.scene)} className="mt-3 self-start text-sm font-medium text-stone-900 underline">
        Otvori u konfiguratoru
      </button>
    </div>
  )
}

function IdeaCard({ idea, onOpen }) {
  const result = useMemo(() => compareIdea(idea), [idea])
  if (!result) return null
  const summary = verdict(result)
  return (
    <section id={idea.id} className="mt-8 rounded-2xl border border-stone-300 bg-stone-50 p-4 md:p-5">
      <h2 className="text-xl font-semibold text-stone-950">{idea.title}</h2>
      <p className="mt-1 text-stone-700">{idea.lead}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Variant label={idea.a.label} data={result.a} better={result.saved < 0 && Math.abs(result.share) >= 0.02} onOpen={onOpen} />
        <Variant label={idea.b.label} data={result.b} better={result.saved > 0 && Math.abs(result.share) >= 0.02} onOpen={onOpen} />
      </div>
      <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-medium ${summary.tone}`}>
        {summary.text}
        {Math.abs(result.steelShare) >= 0.05 && ` Čelika ${result.steelShare > 0 ? 'manje' : 'više'} za ${pct(Math.abs(result.steelShare))}.`}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
            <CheckCircle2 size={15} aria-hidden="true" />
            Prednosti
          </h3>
          <ul className="mt-1.5 space-y-1 text-sm text-stone-700">
            {idea.pros.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
            <TriangleAlert size={15} aria-hidden="true" />
            Mane
          </h3>
          <ul className="mt-1.5 space-y-1 text-sm text-stone-700">
            {idea.cons.map((item) => (
              <li key={item}>· {item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

// Isti objekat u dve varijante, sa brojevima iz konfiguratora i iskreno navedenim manama.
export function IdeasPage({ onStartFrom }) {
  useMeta({ title: 'Zanimljivo: gde se štedi, a šta se plaća', description: 'Isti objekat u dve varijante: srednji red stubova, rešetke umesto IPE ramova, niža visina. Koliko se uštedi i koje su mane.' })
  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-10 text-[16px] leading-relaxed text-stone-800 md:px-6">
      <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-accent-600 uppercase">
        <Lightbulb size={16} aria-hidden="true" />
        Zanimljivo
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-950 md:text-4xl">Gde se štedi, a šta se plaća</h1>
      <p className="mt-3 text-stone-700">
        Isti objekat, dve varijante. Cene i kilogrami čelika su iz istog proračuna kao u konfiguratoru, po osnovnim cenama sajta, za ceo objekat sa
        materijalom, bez rada i montaže. Uz svaku uštedu piše i šta se njome gubi.
      </p>
      <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Primeri na strani">
        {IDEAS.map((idea) => (
          <a key={idea.id} href={`#${idea.id}`} className="rounded-full bg-white px-3 py-1 text-stone-800 ring-1 ring-stone-200 hover:ring-stone-400">
            {idea.title}
          </a>
        ))}
      </nav>
      {IDEAS.map((idea) => (
        <IdeaCard key={idea.id} idea={idea} onOpen={onStartFrom} />
      ))}
      <p className="mt-8 rounded-lg border border-stone-300 p-3 text-xs leading-relaxed text-stone-600">
        Brojevi su okvirni i služe za poređenje, ne kao ponuda. Gruba provera nije statički proračun: konačnu konstrukciju određuje ovlašćeni inženjer,
        a cenu firma ili majstor u svojoj ponudi.
      </p>
    </article>
  )
}

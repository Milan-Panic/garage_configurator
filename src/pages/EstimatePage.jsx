import { useState } from 'react'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ClipboardCopy, Layers, ScrollText, Send, Store } from 'lucide-react'
import { buildingType } from '../buildings'
import { navigate } from '../nav'
import { packageOffers } from '../partners'
import { formatDin, mergePrices, quoteItems } from '../prices'
import { EUR_RSD, MARKET_EUR_KG, VAT_LABEL, formatRange } from '../pricing'
import { steelKg, structureCost } from '../systems'
import { skillName } from './craftsmen'
import { AdviceBox } from '../components/AdviceBox'
import { CostBox } from '../components/CostBox'
import { LevelPicker } from '../components/LevelPicker'
import { OfferGuide, OfferTerms } from '../components/OfferCompare'

// Korak 2: računica na celoj strani. Levo se bira posao i čita spisak materijala, desno stoji cena.
export function EstimatePage({ scene, projectName, estimate, quote, total, partners = [], onSceneChange, onDimensionChange, onDoorChange, onSettle }) {
  const [copied, setCopied] = useState(false)
  const sections = []
  estimate.lines.forEach((entry) => {
    const last = sections[sections.length - 1]
    if (!last || last.label !== entry.section) sections.push({ label: entry.section, items: [entry] })
    else last.items.push(entry)
  })
  const skills = Object.entries(quote).sort((left, right) => right[1].total - left[1].total)
  const peak = Math.max(1, ...skills.map(([, group]) => group.total))
  const { width, length, height } = scene.dimensions
  const area = width * length

  function copyList() {
    const text = [
      `${buildingType(scene.buildingType).name} ${width} × ${length} × ${height} m`,
      '',
      ...sections.flatMap((section) => [
        section.label.toUpperCase(),
        ...section.items.map((entry) => `- ${entry.item}: ${formatQuantity(entry.quantity)} ${entry.unit}${entry.detail ? ` (${entry.detail})` : ''}`),
        '',
      ]),
      `Okvirno, ${VAT_LABEL}: ${formatRange(total)}`,
    ].join('\n')
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">
            {projectName} · {buildingType(scene.buildingType).name} {num(width)} × {num(length)} × {num(height)} m · {num(area)} m²
          </p>
          <h1 className="font-display text-3xl font-bold text-stone-950 md:text-4xl">Računica</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/konfigurator')}
          className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950"
        >
          <ChevronLeft size={16} />
          Izmeni objekat
        </button>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Desna kolona: cena i dugmad stoje uz ekran dok se skroluje spisak; na telefonu su prvi. */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:order-2">
          <div className="rounded-xl bg-stone-900 p-5 text-white">
            <p className="text-xs text-stone-400">Materijal po poslovima, {VAT_LABEL}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums">{formatRange(total)}</p>
            <p className="mt-1 text-xs text-stone-400">okvirno {formatRange(total / Math.max(1, area))} po m² · nije ponuda firme</p>
            <SteelLine scene={scene} estimate={estimate} area={area} />
            <div className="mt-4 space-y-2">
              {skills.map(([skill, group]) => (
                <div key={skill}>
                  <p className="flex justify-between text-xs">
                    <span className="text-stone-300">{skillName(skill)}</span>
                    <span className="tabular-nums">{formatRange(group.total)}</span>
                  </p>
                  <div className="mt-1 h-1.5 rounded-full bg-white/10">
                    <div className="h-1.5 rounded-full bg-accent-400" style={{ width: `${(group.total / peak) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button type="button" onClick={() => navigate('/ponuda')} className="btn-tape w-full justify-center py-3 text-sm">
            Dalje: pregled, crteži i PDF
            <ChevronRight size={16} />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <SoftButton icon={copied ? Check : ClipboardCopy} label={copied ? 'Kopirano' : 'Kopiraj spisak'} onClick={copyList} />
            <SoftButton icon={Send} label="Pošalji upit" onClick={() => navigate('/majstori')} />
          </div>
          <p className="text-center text-xs text-stone-500">Upit je besplatan i bez obaveze.</p>
        </aside>

        <div className="min-w-0 space-y-8 lg:order-1">
          {estimate.warnings.length > 0 && (
            <div className="space-y-2">
              {estimate.warnings.map((warning) => (
                <p key={warning} className="flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-200">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  {warning}
                </p>
              ))}
            </div>
          )}

          <Section icon={Layers} title="Šta želiš da firma uradi?">
            <LevelPicker scene={scene} quote={quote} total={total} onChange={(level) => onSceneChange({ level })} />
            <div className="rounded-xl bg-white p-4 ring-1 ring-stone-200">
              <CostBox scene={scene} quote={quote} compact />
            </div>
          </Section>

          <AdviceBox scene={scene} onDimensionChange={onDimensionChange} onDoorChange={onDoorChange} onSceneChange={onSceneChange} onSettle={onSettle} />

          <Section icon={ScrollText} title="Spisak materijala">
            <div className="gap-2 md:columns-2">
              {sections.map((section, index) => (
                <details key={section.label} open={index < 4} className="group mb-2 break-inside-avoid rounded-lg bg-white ring-1 ring-stone-200">
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-sm font-medium text-stone-900">
                    {section.label}
                    <span className="text-xs font-normal text-stone-400">{section.items.length} stavki</span>
                  </summary>
                  <ul className="divide-y divide-stone-100 border-t border-stone-100">
                    {section.items.map((entry) => (
                      <li key={`${entry.item}-${entry.detail}`} className="px-3 py-2">
                        <span className="flex items-baseline justify-between gap-3 text-sm text-stone-800">
                          <span>{entry.item}</span>
                          <span className="shrink-0 font-medium tabular-nums">
                            {formatQuantity(entry.quantity)} {entry.unit}
                          </span>
                        </span>
                        {entry.detail && <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">{entry.detail}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-stone-500">
              {estimate.notes.map((note) => (
                <li key={note}>· {note}</li>
              ))}
            </ul>
          </Section>

          <OffersSection scene={scene} estimate={estimate} partners={partners} onSceneChange={onSceneChange} />
          <OfferGuide />
        </div>
      </div>
    </div>
  )
}

function OffersSection({ scene, estimate, partners, onSceneChange }) {
  // Bez dobavljača računica ide po okvirnim cenama Mere; to se kaže, da kupac zna da izbor postoji.
  const packs = partners.length ? packageOffers(partners, quoteItems(scene, estimate)).filter((entry) => entry.offers.length > 0) : []
  if (packs.length === 0) {
    return (
      <Section icon={Store} title="Cene dobavljača materijala">
        <Hint>
          Računica sada ide po okvirnim cenama Mere. Kad dobavljači materijala unesu cenovnik, ovde biraš dobavljača za svaki paket i računica se preračuna po njegovim cenama.
        </Hint>
      </Section>
    )
  }

  function choose(pack, id) {
    const offers = { ...scene.offers }
    if (offers[pack] === id) delete offers[pack]
    else offers[pack] = id
    onSceneChange({ offers })
  }

  return (
    <Section icon={Store} title="Cene dobavljača materijala">
      <Hint>
        Izaberi dobavljača za paket i računica se preračuna po njegovim cenama. Bez izbora važe okvirne cene Mere. Sve ponude su u istim kolonama i sa PDV-om, a upit šalješ na strani
        Majstori.
      </Hint>
      <div className="grid gap-4 md:grid-cols-2">
        {packs.map(({ pack, offers }) => (
          <div key={pack.id} className="space-y-1.5">
            <p className="text-sm font-medium text-stone-900">{pack.name}</p>
            {offers.map((offer) => {
              const active = scene.offers[pack.id] === offer.partner.id
              return (
                <button
                  key={offer.partner.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choose(pack.id, offer.partner.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition ${active ? 'border-accent-500 bg-accent-50' : 'border-stone-200 bg-white hover:border-stone-400'}`}
                >
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-stone-900">{offer.partner.name}</span>
                    <span className="shrink-0 font-semibold text-stone-900 tabular-nums">{formatDin(offer.total)}</span>
                  </span>
                  <span className="block text-xs text-stone-500">
                    {offer.partner.city}
                    {offer.partner.pricesValidUntil ? ` · važi do ${offer.partner.pricesValidUntil}` : ''}
                    {offer.partner.sponsored ? ' · Sponzorisano' : ''}
                  </span>
                  {offer.partner.delivery && <span className="block text-xs text-stone-500">{offer.partner.delivery}</span>}
                  <OfferTerms offer={offer} />
                  {!offer.complete && (
                    <span className="mt-0.5 block text-xs text-amber-800">
                      Nepotpuno: {offer.covered} od {offer.articles} artikala. Nema: {offer.missing.join(', ')}.
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </Section>
  )
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 border-b border-stone-300 pb-1 text-xl leading-tight font-bold text-stone-950">
        <Icon size={16} className="text-stone-500" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Hint({ children }) {
  return <p className="text-xs leading-relaxed text-stone-500">{children}</p>
}

function SoftButton({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 rounded-lg bg-stone-100 px-3 py-2 text-sm font-medium text-stone-800 transition hover:bg-stone-200"
    >
      <Icon size={14} />
      {label}
    </button>
  )
}

function num(value) {
  return String(Math.round(value * 100) / 100).replace('.', ',')
}

function formatQuantity(value) {
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2).replace(/0$/, '').replace('.', ',')
}

// Hale se u ponudama porede po kilogramu čelika, pa to stoji odmah ispod cene.
const STEEL_PRICES = mergePrices(null)

function SteelLine({ scene, estimate, area }) {
  const kg = steelKg(estimate)
  // Samo čelik, zaštita, izrada i projekat; lim i spojni materijal nisu u ceni po kg.
  const steel = structureCost(estimate, STEEL_PRICES)
  if (kg < 50 || !steel) return null
  const perKg = steel / kg / EUR_RSD
  const fabrication = Boolean(scene.structure?.fabrication)
  return (
    <p className="mt-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-stone-300">
      Čelik: <span className="font-semibold text-white tabular-nums">{Math.round(kg).toLocaleString('sr-RS')} kg</span> · {Math.round(kg / Math.max(1, area))} kg/m² · ≈{' '}
      <span className="font-semibold text-white tabular-nums">{perKg.toFixed(1).replace('.', ',')} €/kg</span> {fabrication ? 'sa izradom i montažom' : 'samo materijal'}
      <span className="block text-stone-400">
        Firme gotovu konstrukciju sa montažom obično računaju {MARKET_EUR_KG[0]}–{MARKET_EUR_KG[1]} €/kg. Uporedi kilograme i cenu po kg iz njihovih ponuda.
      </span>
    </p>
  )
}

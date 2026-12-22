// Nivoi usluge: kupac bira koliko posla preuzima firma, a ne stavke.
// Sa ekstenzijom, jer ovaj fajl čita i server (koje nivoe firma nudi).
import { EXTRA_COSTS, priceRange } from './pricing.js'

// Redosled je od najkompletnijeg ka osnovnom, tako se i prikazuju.
// detail je rečenica kupca, firm je isto to rečeno firmi (strana partnera).
// Id-jevi su stari (kljuc, standard, osnovni), jer ih čuvaju upiti i podaci firmi.
export const SERVICE_LEVELS = [
  {
    id: 'kljuc',
    name: 'Sve da se uradi',
    detail: 'Računajte da mi treba sve: teren, temelj, prevoz, materijal i montaža.',
    firm: 'Kupac traži sve: teren, temelj, prevoz, materijal i montažu',
  },
  {
    id: 'standard',
    name: 'Objekat i montaža',
    detail: 'Treba mi objekat sa montažom. Ploču i teren radim sa svojim ljudima, a za ostalo ćemo se dogovoriti.',
    firm: 'Materijal i montaža; ploču i teren kupac radi sam, ostalo po dogovoru',
  },
  {
    id: 'osnovni',
    name: 'Sve po dogovoru',
    detail: 'Imam crtež i spisak materijala, a šta majstor radi i šta ulazi u cenu dogovaramo se.',
    firm: 'Kupac ima crtež i spisak; posao i cenu dogovarate od nule',
  },
]

export const LEVEL_IDS = SERVICE_LEVELS.map((level) => level.id)
export const DEFAULT_LEVEL = 'osnovni'

export function levelOf(id) {
  return SERVICE_LEVELS.find((level) => level.id === id) ?? SERVICE_LEVELS.find((level) => level.id === DEFAULT_LEVEL)
}

export function normalizeLevel(id) {
  return LEVEL_IDS.includes(id) ? id : DEFAULT_LEVEL
}

const add = (left, right) => [left[0] + right[0], left[1] + right[1]]

// Okvirni raspon za svaki nivo, sa PDV-om, šta on obuhvata, šta ne i oko čega se dogovara.
// „Sve po dogovoru” ima samo materijal kao donju granicu, ostali dodaju procene iz EXTRA_COSTS.
export function levelQuotes(scene, quote, total) {
  const { width, length, height } = scene.dimensions
  const area = width * length
  const structure = scene.structure || {}
  const perArea = ([low, high]) => [low * area, high * area]
  const material = priceRange(total)
  const base = [material.low, material.high]

  // Kad je izrada konstrukcije već u zbiru, montira se još samo omotač i vrata.
  const assembly = perArea(structure.fabrication ? EXTRA_COSTS.shellAssembly : EXTRA_COSTS.assembly)
  const standard = add(base, assembly)

  const turnkeyParts = [
    structure.base === 'frame'
      ? { name: 'Iskop i betoniranje stopa', span: perArea(EXTRA_COSTS.footingWork) }
      : { name: quote.temelj ? 'Rad na betonskoj ploči' : 'Betonska ploča, materijal i rad', span: perArea(quote.temelj ? EXTRA_COSTS.slabWork : EXTRA_COSTS.slabFull) },
    { name: 'Iskop i priprema terena', span: perArea(EXTRA_COSTS.ground) },
    { name: 'Prevoz materijala', span: EXTRA_COSTS.transport },
  ]
  if (width > 8 || height > 4.5 || structure.system === 'hala') turnkeyParts.push({ name: 'Autodizalica', span: EXTRA_COSTS.crane })
  const turnkey = turnkeyParts.reduce((sum, part) => add(sum, part.span), standard)

  const electric = scene.electric?.enabled
  const crane = turnkeyParts.some((part) => part.name === 'Autodizalica')
  const spans = {
    osnovni: {
      span: base,
      note: 'U cenu je uračunat samo materijal po crtežu. Sve ostalo dodaje majstor, po onome što se dogovorite.',
      includes: ['Sav materijal po crtežu'],
      agree: ['Ko montira i za koliko', 'Temelj ili ploča i priprema terena', 'Prevoz materijala', 'Da li majstor nabavlja materijal ili ga kupuješ ti'],
      excludes: ['Papiri u opštini'],
    },
    standard: {
      span: standard,
      includes: ['Sav materijal po crtežu', structure.fabrication ? 'Izrada konstrukcije i montaža omotača i vrata' : 'Montaža celog objekta'],
      agree: ['Prevoz materijala', ...(crane ? ['Autodizalica'] : []), 'Kada ploča mora da bude gotova i kakva'],
      excludes: [structure.base === 'frame' ? 'Stope i priprema terena: tvoji ljudi' : 'Betonska ploča i priprema terena: tvoji ljudi', 'Papiri u opštini'],
    },
    kljuc: {
      span: turnkey,
      includes: ['Sav materijal po crtežu', 'Montaža celog objekta', ...turnkeyParts.map((part) => part.name)],
      agree: [],
      excludes: ['Papiri u opštini', ...(electric ? ['Priključak struje kod distributera'] : [])],
    },
  }
  return SERVICE_LEVELS.map((level) => ({ ...level, ...spans[level.id] }))
}

export function levelSpan(scene, quote, total, id) {
  return levelQuotes(scene, quote, total).find((level) => level.id === normalizeLevel(id)).span
}

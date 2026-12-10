// Nivoi usluge: kupac bira koliko posla preuzima firma, a ne stavke.
// Sa ekstenzijom, jer ovaj fajl čita i server (koje nivoe firma nudi).
import { EXTRA_COSTS, priceRange } from './pricing.js'

// Redosled je od najkompletnijeg ka osnovnom, tako se i prikazuju.
export const SERVICE_LEVELS = [
  { id: 'kljuc', name: 'Ključ u ruke', detail: 'Ploča, prevoz, montaža i pomoć oko papira preko partnera' },
  { id: 'standard', name: 'Standard', detail: 'Materijal i montaža' },
  { id: 'osnovni', name: 'Osnovni', detail: 'Materijal, montiraš sam ili sa svojim majstorom' },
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

// Okvirni raspon za svaki nivo, sa PDV-om, i šta on obuhvata.
// Osnovni je isti raspon kao zbir po stavkama, ostali dodaju procene iz EXTRA_COSTS.
export function levelQuotes(scene, quote, total) {
  const { width, length, height } = scene.dimensions
  const area = width * length * (scene.units || 1)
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
  turnkeyParts.push(
    structure.engineering
      ? { name: 'Takse za rešenje u opštini', span: EXTRA_COSTS.permitFees }
      : { name: 'Projekat i rešenje u opštini, preko partnera', span: EXTRA_COSTS.permit },
  )
  const turnkey = turnkeyParts.reduce((sum, part) => add(sum, part.span), standard)

  const electric = scene.electric?.enabled
  const spans = {
    osnovni: {
      span: base,
      includes: ['Sav materijal po crtežu'],
      excludes: ['Montaža', 'Temelj i teren', 'Prevoz', 'Papiri u opštini'],
    },
    standard: {
      span: standard,
      includes: ['Sav materijal po crtežu', structure.fabrication ? 'Izrada konstrukcije i montaža omotača i vrata' : 'Montaža celog objekta'],
      excludes: ['Temelj i teren', 'Prevoz', 'Papiri u opštini'],
    },
    kljuc: {
      span: turnkey,
      includes: ['Sav materijal po crtežu', 'Montaža celog objekta', ...turnkeyParts.map((part) => part.name)],
      excludes: electric ? ['Priključak struje kod distributera'] : [],
    },
  }
  return SERVICE_LEVELS.map((level) => ({ ...level, ...spans[level.id] }))
}

export function levelSpan(scene, quote, total, id) {
  return levelQuotes(scene, quote, total).find((level) => level.id === normalizeLevel(id)).span
}

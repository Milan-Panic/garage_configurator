// Kad konstrukcija ne prolazi grubu proveru: zašto, i šta konkretno da se promeni
// da bi prošla. Svaki predlog je isproban istom proverom (structureFrame), pa nije
// nagađanje nego mera koja stvarno prolazi.
import { DIMENSION_LIMITS } from './config'
import { clampDoor, clampWindow } from './layout'
import { RAFTER_SPAN_LIMIT, TRUSS_SPAN_LIMIT, middleRowFits, structureFrame } from './structure'
import { SYSTEMS, frameSpacingOf, switchSystem, systemMismatch, systemOf } from './systems'

const fmt = (value) => String(Math.round(value * 100) / 100).replace('.', ',')
const pct = (use) => `${Math.round(use * 100)}%`

function passes(scene) {
  return structureFrame(scene).sizing.ok
}

function withDimension(scene, key, value) {
  const dimensions = { ...scene.dimensions, [key]: Math.round(value * 10) / 10 }
  return {
    ...scene,
    dimensions,
    door: scene.door ? clampDoor(scene.door, dimensions) : scene.door,
    windows: (scene.windows || []).map((item) => clampWindow(item, dimensions)),
  }
}

// Najveća vrednost između `low` i trenutne koja prolazi, na korak od 10 cm.
function largestPassing(make, low, current, step = 0.1) {
  if (!passes(make(low))) return null
  let good = low
  let bad = current
  while (bad - good > step + 1e-9) {
    const middle = Math.round(((good + bad) / 2) / step) * step
    if (middle <= good || middle >= bad) break
    if (passes(make(middle))) good = middle
    else bad = middle
  }
  return Math.round(good * 100) / 100
}

// Zašto pojedini deo ne prolazi, rečima kupca.
function reasons(scene, sizing) {
  const list = []
  const system = systemOf(scene.structure)
  if (sizing.outOfRange) list.push(`Sneg od ${fmt(sizing.snow)} kN/m² je preko onoga što ova provera pokriva. Tu konstrukciju određuje statičar.`)
  if (!sizing.mainOk) {
    const limit = sizing.portal ? null : sizing.truss ? TRUSS_SPAN_LIMIT : RAFTER_SPAN_LIMIT
    if (limit && sizing.span > limit) list.push(`Krovni nosač premošćuje ${fmt(sizing.span)} m, a ${sizing.truss ? 'rešetka' : 'kutijasti nosač'} u ovom sistemu ide najviše do ${fmt(limit)} m.`)
  }
  sizing.members.forEach((member) => {
    if (member.check.ok) return
    const use = member.check.use
    const what =
      member.id === 'anchor'
        ? `vetar ih izvlači silom od ${fmt(sizing.anchor.force)} kN, a nose oko ${fmt(sizing.anchor.capacity)} kN`
        : member.id === 'brace'
          ? 'vetar na zid je jači nego što dijagonala nosi'
          : member.id === 'girt' || member.id === 'gable'
            ? 'vetar na zid ih savija više nego što profil nosi'
            : member.id === 'post' || member.id === 'middlePost'
              ? 'krov i vetar ih pritiskaju i savijaju više nego što najjači stub nosi'
              : 'sneg i težina krova su veći nego što najjači profil iz kataloga nosi'
    list.push(`${member.name}: opterećeni ${pct(use)}, ${what}.`)
  })
  const lining = sizing.loads.dead.lining
  if (lining > 0 && !sizing.outOfRange && passes({ ...scene, insulation: 'walls' })) {
    list.push(`Izolacija krova (vuna, parna brana i OSB) dodaje ${fmt(lining)} kN/m², oko ${Math.round(lining * 100)} kg po m² krova. Bez nje konstrukcija prolazi, pa je baš ta težina presudna.`)
  }
  if (list.length === 0 && !sizing.ok) list.push(`Sistem „${system.name}” ne nosi ovaj objekat ni u najjačim profilima.`)
  return list
}

// Predlozi poređani od najmanje izmene. `patch` se primenjuje kao izmena scene.
export function structureAdvice(scene) {
  const sizing = structureFrame(scene).sizing
  if (sizing.ok) return null
  const fixes = []
  if (!sizing.outOfRange) {
    const { width, length, height } = scene.dimensions
    const system = systemOf(scene.structure)

    // Kraći raspon je onaj koji nosači premošćuju.
    const spanKey = width <= length ? 'width' : 'length'
    const spanNow = scene.dimensions[spanKey]
    const spanBest = largestPassing((value) => withDimension(scene, spanKey, value), DIMENSION_LIMITS[spanKey].min, spanNow)
    if (spanBest !== null && spanBest < spanNow) {
      fixes.push({ id: 'span', label: `Smanji ${spanKey === 'width' ? 'širinu' : 'dužinu'} sa ${fmt(spanNow)} na ${fmt(spanBest)} m`, dimension: [spanKey, spanBest] })
    }

    const heightBest = largestPassing((value) => withDimension(scene, 'height', value), DIMENSION_LIMITS.height.min, height)
    if (heightBest !== null && heightBest < height) {
      fixes.push({ id: 'height', label: `Spusti visinu sa ${fmt(height)} na ${fmt(heightBest)} m`, dimension: ['height', heightBest] })
    }

    const spacing = system.frameSpacing
    if (spacing) {
      const now = frameSpacingOf(scene.structure)
      for (let value = now - spacing.step; value >= spacing.min - 1e-9; value -= spacing.step) {
        const rounded = Math.round(value * 100) / 100
        if (passes({ ...scene, structure: { ...scene.structure, frameSpacing: rounded } })) {
          fixes.push({ id: 'spacing', label: `Smanji razmak ${system.family === 'frames' ? 'okvira' : 'ramova'} sa ${fmt(now)} na ${fmt(rounded)} m`, patch: { structure: { ...scene.structure, frameSpacing: rounded } } })
          break
        }
      }
    }

    if (system.family !== 'frames' && system.family !== 'portal' && !scene.roof?.truss && passes({ ...scene, roof: { ...scene.roof, truss: true } })) {
      fixes.push({ id: 'truss', label: 'Uključi rešetkasti nosač krova', patch: { roof: { ...scene.roof, truss: true } } })
    }

    const door = scene.door
    if (door && door.style !== 'none' && door.width > 2) {
      const doorBest = largestPassing((value) => ({ ...scene, door: clampDoor({ ...door, width: value }, scene.dimensions) }), 2, door.width)
      if (doorBest !== null && doorBest < door.width) fixes.push({ id: 'door', label: `Suzi glavna vrata sa ${fmt(door.width)} na ${fmt(doorBest)} m`, door: { width: doorBest } })
    }

    // Srednji red stubova prepolovljuje raspon. Nudi se kao predlog, jer stubovi stoje
    // u prostoru i to kupac mora sam da odluči.
    if (!scene.structure?.middleRow && middleRowFits(scene)) {
      const structure = { ...scene.structure, middleRow: true }
      if (passes({ ...scene, structure })) fixes.push({ id: 'middle', label: 'Dodaj srednji red stubova: prepolovljuje raspon, ali stubovi stoje u prostoru', patch: { structure } })
    }

    // Vuna, parna brana i OSB ispod krova su dodatna težina. Ako bez njih prolazi, to se kaže otvoreno.
    const dead = sizing.loads.dead
    if (dead.lining > 0 && scene.insulation === 'full') {
      const sandwich = { ...scene, roofMaterialId: 'krovni-sendvic', roofColor: null }
      if (passes(sandwich)) fixes.push({ id: 'roof-panel', label: 'Krov od sendvič panela umesto lima i OSB obloge (lakši je)', patch: { roofMaterialId: 'krovni-sendvic', roofColor: null } })
      if (passes({ ...scene, insulation: 'walls' })) fixes.push({ id: 'lining', label: 'Izoluj samo zidove, bez OSB obloge ispod krova', patch: { insulation: 'walls' } })
    }

    // Sa srednjim redom sistem premošćuje pola raspona.
    const span = Math.min(width, length) / (scene.structure?.middleRow ? 2 : 1)
    SYSTEMS.filter((entry) => entry.id !== system.id && !systemMismatch(entry, span, height)).forEach((entry) => {
      const structure = switchSystem(scene.structure, entry.id)
      if (passes({ ...scene, structure })) fixes.push({ id: `system-${entry.id}`, label: `Pređi na sistem „${entry.name}”`, patch: { structure } })
    })
  }
  return { reasons: reasons(scene, sizing), fixes }
}

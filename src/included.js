import { isOpenType } from './buildings'
import { sceneDoors } from './doors'
import { buildEstimate } from './estimate'
import { baseOf, isBolted, steelKg } from './systems'

// „Uključeno u cenu” po komadima, rečima kupca: 1 × rolo vrata 3 × 2,5 m, 2 × prozor, oluk 14 m.
// Sve dolazi iz iste računice iz koje i cena, pa spisak i zbir ne mogu da se raziđu.

const DOOR_NAMES = { roller: 'rolo vrata', sectional: 'sekcijska vrata', tilt: 'kipna vrata', sliding: 'klizna vrata', double: 'dvokrilna vrata', single: 'krilna vrata' }
const WINDOW_NAMES = { fixed: 'fiksni prozor', single: 'jednokrilni prozor', double: 'dvokrilni prozor', tilt: 'ventus prozor', strip: 'trakasti prozor', glassblock: 'staklena prizma' }

const num = (value, digits = 2) => String(Math.round(value * 10 ** digits) / 10 ** digits).replace('.', ',')
const size = (item) => `${num(item.width)} × ${num(item.height)} m`
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1)
const whole = (value) => Math.round(value).toLocaleString('sr-RS')

// Isti komadi idu u jedan red, sa zbirom.
function grouped(entries) {
  const counts = new Map()
  entries.forEach((name) => counts.set(name, (counts.get(name) || 0) + 1))
  return [...counts]
}

export function includedPieces(scene, estimate = buildEstimate(scene)) {
  const units = scene.units || 1
  const structure = scene.structure || {}
  const lines = estimate.lines
  const sum = (test) => lines.filter(test).reduce((total, entry) => total + (entry.meters ?? entry.quantity), 0)
  const pieces = []

  const kg = steelKg(estimate)
  const posts = lines.filter((entry) => /^(Stubovi|Zabatni stubovi)/.test(entry.item)).reduce((total, entry) => total + entry.quantity, 0)
  if (kg > 0) pieces.push(`Čelična konstrukcija sa zaštitom, oko ${whole(kg)} kg${posts ? `, stubova: ${posts}` : ''}`)

  if (!structure.frameOnly) {
    const cover = (section, priced) => {
      const area = sum((entry) => entry.section === section && entry.item === priced)
      const sheet = lines.find((entry) => entry.section === section && entry.unit === 'tabla')
      return area > 0 ? `, ${whole(area)} m²${sheet ? `: ${lower(sheet.item.split(',')[0])}` : ''}` : null
    }
    const walls = isOpenType(scene.buildingType) ? null : cover('Zidovi', 'Zidna obloga, neto')
    const roof = cover('Krov', 'Krovna površina')
    if (walls) pieces.push(`Zidna obloga${walls}`)
    if (roof) pieces.push(`Krovni pokrivač${roof}`)

    const doors = sceneDoors(scene).filter((door) => DOOR_NAMES[door.style])
    grouped(doors.map((door) => `${DOOR_NAMES[door.style]} ${size(door)}${door.motor ? ' sa motorom' : ''}`)).forEach(([name, count]) => pieces.push(`${count * units} × ${name}`))
    const side = (scene.pedestrianDoors || []).map((door) => `pešačka vrata ${size(door)}`)
    grouped(side).forEach(([name, count]) => pieces.push(`${count * units} × ${name}`))
    grouped((scene.windows || []).map((item) => `${WINDOW_NAMES[item.type] || 'prozor'} ${size(item)}`)).forEach(([name, count]) => pieces.push(`${count * units} × ${name}`))

    const gutter = sum((entry) => entry.priceId === 'gutter-m')
    const pipes = sum((entry) => entry.priceId === 'downpipe')
    if (gutter > 0) pieces.push(`Oluk ${num(gutter, 0)} m${pipes ? ` i ${pipes} × olučna cev` : ''}`)

    const count = (test) => sum((entry) => entry.section === 'Struja' && test(entry.priceId || ''))
    const lights = count((id) => /^el-(light|highbay|task-light)/.test(id))
    const sockets = count((id) => id.startsWith('el-socket'))
    if (count((id) => id.startsWith('el-board'))) pieces.push(`Materijal za struju: razvodna tabla${sockets ? `, ${sockets} × utičnica` : ''}${lights ? `, ${lights} × svetiljka` : ''}`)
    if (count((id) => id.startsWith('ev-charger'))) pieces.push('Punjač za auto')
    const solar = count((id) => id === 'pv-kw')
    if (solar > 0) pieces.push(`Solarna elektrana ${num(solar, 1)} kW`)
  }

  if (lines.some((entry) => entry.section === 'Temelj' && entry.priceId)) {
    pieces.push(baseOf(structure) === 'frame' ? 'Materijal za betonske stope i tucanik' : structure.slabPriced ? 'Materijal za betonsku ploču' : 'Materijal za temeljne stope ispod stubova')
  }
  pieces.push(structure.frameOnly ? 'Ankeri za stubove' : lines.some((entry) => ['flashing-m', 'ridge-m'].includes(entry.priceId)) ? 'Samorezi, ankeri i opšivke' : 'Samorezi i ankeri')
  if (structure.fabrication) pieces.push(`Izrada i montaža konstrukcije${isBolted(structure) ? ', na šrafove' : ''}`)
  if (structure.engineering) pieces.push('Projekat konstrukcije sa statičkim proračunom')
  return pieces
}

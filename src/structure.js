// Čelični skelet na jednom mestu. Računica i 3D prikaz čitaju isti model,
// pa se broj stubova, rogova i ukrućenja ne može razići.
import { sceneDoors } from './doors'
import { FLOOR_LEVEL } from './config'
import { wallFrame } from './layout'
import { roofGeometry } from './roof'
import { snowOutOfRange } from './site'
import { columnCombinations, siteLoads } from './loads'
import { baseOf, bracingOf, frameSpacingOf, systemOf } from './systems'
import { isOpenType } from './buildings'
import { BEAM_PROFILES, BRACE_PROFILES, FY, HEA, IPE, POST_PROFILES, RAFTER_PROFILES, bucklingFactor, checkBeam, checkBeamMoment, checkChord, checkColumn, checkPortal, checkTie, from, HAUNCH_RATIO } from './checks'

export const POST_SPACING = 2
export const RAFTER_SPACING = 1.2
export const TRUSS_SPACING = 2
export const PURLIN_SPACING = 0.9
export const GIRT_SPACING = 1.2
// Preko ovog raspona kutijasti rog više nije dovoljan.
export const RAFTER_SPAN_LIMIT = 6
export const TRUSS_SPAN_LIMIT = 12
// Konzolna nadstrešnica: stubovi samo na jednoj strani, a nosači su konzole.
export const CANTILEVER_SPACING = 2.5
export const CANTILEVER_LIMIT = 4
const CANTILEVER_PURLINS = 1.2
// Srednji red stubova: kod skeleta stubovi pod podvlakom na najviše ovoliko metara.
export const MIDDLE_SPACING = 4
// Kontinualni nosač na tri oslonca: srednji oslonac prima 1,25 · q · L1.
const MIDDLE_SHARE = 1.25

// Dva hemijska ankera M12 u betonu C25/30, okvirna nosivost na čupanje sa faktorima.
const ANCHOR_CAPACITY = 16

const WALLS = ['front', 'back', 'left', 'right']
const INSET = 0.05
const JAMB = 0.05
const MERGE = 0.3
const MIN_BRACE_BAY = 0.9

export function wallLength(id, dimensions) {
  return id === 'front' || id === 'back' ? dimensions.width : dimensions.length
}

export function openingsByWall(scene) {
  const map = { front: [], back: [], left: [], right: [] }
  sceneDoors(scene).forEach((door) => {
    map[WALLS.includes(door.wall) ? door.wall : 'front'].push({ along: door.along || 0, width: door.width, sill: 0, height: door.height, full: true })
  })
  ;(scene.pedestrianDoors || []).forEach((item) => {
    if (map[item.wall] && Number.isFinite(item.width)) map[item.wall].push({ along: item.along || 0, width: item.width, sill: 0, height: item.height, full: true })
  })
  ;(scene.windows || []).forEach((item) => {
    if (map[item.wall] && Number.isFinite(item.width)) map[item.wall].push({ along: item.along || 0, width: item.width, sill: item.sill, height: item.height, full: false })
  })
  return map
}

// Stubovi jednog zida po osi zida: uglovi, dovratnici uz vrata i međustubovi.
// Međustub koji bi pao u prozor pomera se uz ivicu prozora.
function wallMarks(id, dimensions, roof, openings, spacing = POST_SPACING) {
  const length = wallLength(id, dimensions)
  const end = length / 2 - INSET
  const acrossRidge = id === 'front' || id === 'back' ? roof.ridge === 'length' : roof.ridge === 'width'
  const gable = roof.kind === 'duo' && acrossRidge
  const bays = Math.max(1, Math.ceil(length / spacing - 1e-9))
  const spots = []
  for (let index = 1; index < bays; index += 1) spots.push(-length / 2 + (length * index) / bays)
  if (gable && !spots.some((spot) => Math.abs(spot) < 0.12 * length)) spots.push(0)

  const marks = []
  openings
    .filter((opening) => opening.full)
    .forEach((opening) => {
      marks.push({ u: opening.along - opening.width / 2 - JAMB, role: 'dovratnik' })
      marks.push({ u: opening.along + opening.width / 2 + JAMB, role: 'dovratnik' })
    })
  spots.forEach((spot) => {
    const hit = openings.find((opening) => !opening.full && Math.abs(spot - opening.along) < opening.width / 2 + JAMB)
    const u = hit ? hit.along + (spot < hit.along ? -1 : 1) * (hit.width / 2 + JAMB) : spot
    marks.push({ u, role: 'medju' })
  })
  const inside = (u) => openings.some((opening) => Math.abs(u - opening.along) < opening.width / 2 + JAMB - 0.001)
  const kept = [
    { u: -end, role: 'ugao' },
    { u: end, role: 'ugao' },
  ]
  marks.forEach((mark) => {
    if (Math.abs(mark.u) > end - MERGE || inside(mark.u)) return
    if (kept.some((other) => Math.abs(other.u - mark.u) < MERGE)) return
    kept.push(mark)
  })
  return kept.sort((left, right) => left.u - right.u)
}

// Zidovi na koje naležu krovni nosači, isto pravilo kao u rasporedu krova ispod:
// dve vode naležu na zidove uz sleme, ostali krovovi preko kraćeg raspona.
function bearingWalls(geometry) {
  const plane = geometry.planes[0]
  if (!plane) return ['left', 'right']
  const [c0, c1, , c3] = plane.corners
  const slopeX = Math.abs(c0.y - c1.y) > 0.01
  const alongX = geometry.roof.kind === 'duo' ? slopeX : Math.abs(c1.x - c0.x) <= Math.abs(c3.z - c0.z)
  return alongX ? ['left', 'right'] : ['front', 'back']
}

function bracedBays(marks, openings, length, extra) {
  const free = []
  for (let index = 0; index < marks.length - 1; index += 1) {
    const a = marks[index].u
    const b = marks[index + 1].u
    if (b - a < MIN_BRACE_BAY) continue
    const blocked = openings.some((opening) => opening.along - opening.width / 2 < b - 0.01 && opening.along + opening.width / 2 > a + 0.01)
    if (!blocked) free.push({ a, b })
  }
  if (free.length === 0) return []
  const want = (length <= 6 ? 1 : length <= 12 ? 2 : 3) + extra
  const picked = [free[0]]
  if (want >= 2 && free.length > 1) picked.push(free[free.length - 1])
  if (want >= 3 && free.length > 2) picked.push(free[Math.floor(free.length / 2)])
  if (want >= 4 && free.length > 4) picked.push(free[Math.floor(free.length / 4)])
  return picked
}

function subtractIntervals(a, b, holes) {
  let parts = [[a, b]]
  holes.forEach(([h0, h1]) => {
    parts = parts.flatMap(([p0, p1]) => {
      if (h1 <= p0 || h0 >= p1) return [[p0, p1]]
      const next = []
      if (h0 - p0 > 0.05) next.push([p0, h0])
      if (p1 - h1 > 0.05) next.push([h1, p1])
      return next
    })
  })
  return parts
}

// Najveći moment u vencu jednog zida. Nosači naležu na venac tamo gde im je kraj uz
// zid; nosač iznad stuba ne savija venac. Vraća najgore polje i njegov moment.
function plateBending(wall, length, marks, rafters, overhang, line, spacing) {
  const hits = []
  rafters.forEach((rafter) => {
    ;[rafter.a, rafter.b].forEach((point) => {
      const dx = point[0] - wall.origin[0]
      const dz = point[2] - wall.origin[2]
      const u = dx * wall.axis[0] + dz * wall.axis[2]
      const off = Math.abs(dx * wall.axis[2] - dz * wall.axis[0])
      if (off < overhang + 0.3 && Math.abs(u) <= length / 2 + 0.01 && !hits.some((other) => Math.abs(other - u) < 0.05)) hits.push(u)
    })
  })
  hits.sort((left, right) => left - right)
  const gap = hits.length > 1 ? (hits[hits.length - 1] - hits[0]) / (hits.length - 1) : spacing
  const force = line * gap
  let worst = { moment: 0, span: POST_SPACING }
  for (let index = 0; index < marks.length - 1; index += 1) {
    const a = marks[index].u
    const span = marks[index + 1].u - a
    const loads = hits.filter((u) => u > a + 0.1 && u < a + span - 0.1).map((u) => u - a)
    const left = loads.reduce((sum, x) => sum + (force * (span - x)) / span, 0)
    loads.forEach((x) => {
      const moment = left * x - loads.filter((other) => other < x).reduce((sum, other) => sum + force * (x - other), 0)
      if (moment > worst.moment) worst = { moment, span }
    })
  }
  return worst
}

// Rešetka. Kod paralelnih pojaseva sila je moment podeljen visinom. Kod dve vode
// najveća sila je uz oslonac: reakcija podeljena sinusom nagiba.
// Trapezna rešetka (dve vode sa visinom `endDepth` nad osloncem): sila u pojasu je
// najveći odnos momenta i visine rešetke duž raspona, pa nema skoka uz oslonac.
function sizeTruss({ span, load, depth, duo, panel, brace, bending = load, endDepth = 0 }) {
  const moment = (load * span * span) / 8
  const reaction = (load * span) / 2
  const slope = Math.hypot(span / 2, depth)
  let force = moment / depth
  if (duo && endDepth > 0) {
    for (let step = 1; step <= 10; step += 1) {
      const x = (span / 2) * (step / 10)
      const height = endDepth + (depth - endDepth) * (x / (span / 2))
      force = Math.max(force, (reaction * x - (load * x * x) / 2) / height)
    }
  } else if (duo) force = Math.max(moment / depth, reaction / (depth / slope))
  const chord = checkChord(force, panel, bending, brace)
  return { ...chord, bendingMoment: chord.moment, moment, force, depth, reaction }
}

export function structureFrame(scene) {
  const { dimensions } = scene
  const { width, length, height } = dimensions
  const geometry = roofGeometry(dimensions, scene.roof)
  const roof = geometry.roof
  // Sistem: garažni skelet ima stubove na 2 m, okviri stub i rešetku na 3–5 m, a
  // portalni ram stub i rog kruto spojene, bez zatega i rešetke.
  const system = systemOf(scene.structure)
  // Konzolna nadstrešnica: stubovi samo na levoj strani, nosači na svakom stubu
  // prepušteni preko cele širine, a između njih rožnjače, kao kod okvira.
  const cantilever = scene.buildingType === 'konzolna'
  const portal = !cantilever && system.family === 'portal'
  const trussFrames = !cantilever && system.family === 'frames'
  const framed = trussFrames || portal || cantilever
  const frameSpacing = cantilever ? CANTILEVER_SPACING : framed ? frameSpacingOf(scene.structure) : TRUSS_SPACING
  const truss = trussFrames || (!portal && !cantilever && Boolean(scene.roof?.truss))
  const purlinMax = cantilever ? CANTILEVER_PURLINS : framed ? system.purlinMax : PURLIN_SPACING
  // Nadstrešnica: krov uvek naleže na bočne strane, gde stubovi stoje na 2 m.
  const loadBearing = cantilever ? ['left'] : isOpenType(scene.buildingType) ? ['left', 'right'] : bearingWalls(geometry)
  const openings = openingsByWall(scene)
  // Nadstrešnica: prednja i zadnja strana su otvorene celom širinom, pa tu stoje samo
  // ugaoni stubovi, a venac premošćuje otvor. Zidnih pojaseva nema.
  const open = isOpenType(scene.buildingType)
  const cross = bracingOf(scene.structure) === 'cross'
  if (open) {
    openings.front = [{ along: 0, width: width, sill: 0, height, full: true, open: true }]
    openings.back = [{ along: 0, width: width, sill: 0, height, full: true, open: true }]
  }
  if (cantilever) openings.right = [{ along: 0, width: length, sill: 0, height, full: true, open: true }]
  const under = (x, z) => geometry.underside(x, z)
  const loads = siteLoads(scene)
  const wind = loads.wind
  const snow = loads.snow

  const posts = []
  const seen = new Set()
  const girts = []
  const braces = []
  const headers = []
  const unbraced = []
  const stiffened = []
  const girtRows = open ? 0 : Math.max(1, Math.ceil(height / GIRT_SPACING) - 1)
  const marksByWall = {}

  WALLS.forEach((id) => {
    const wall = wallFrame(id, dimensions)
    const span = wallLength(id, dimensions)
    const at = (u) => [wall.origin[0] + wall.axis[0] * u, wall.origin[2] + wall.axis[2] * u]
    const topAt = (u) => {
      const [x, z] = at(u)
      return under(x, z)
    }
    const point = (u, y) => {
      const [x, z] = at(u)
      return [x, y, z]
    }
    // Portalni ram ima isti ram i na zabatu, pa i tamo stubove na razmaku ramova.
    const marks = wallMarks(id, dimensions, roof, openings[id], portal || (framed && loadBearing.includes(id)) ? frameSpacing : POST_SPACING)
    marksByWall[id] = marks

    marks.forEach((mark) => {
      const [x, z] = at(mark.u)
      const key = `${x.toFixed(3)}|${z.toFixed(3)}`
      if (seen.has(key)) return
      seen.add(key)
      posts.push({ x, z, height: roundCut(under(x, z) - FLOOR_LEVEL), role: mark.role, wall: id })
    })

    for (let row = 1; row <= girtRows; row += 1) {
      const level = (height * row) / (girtRows + 1)
      const holes = openings[id]
        .filter((opening) => opening.sill < level && opening.sill + opening.height > level)
        .map((opening) => [opening.along - opening.width / 2 - JAMB, opening.along + opening.width / 2 + JAMB])
      for (let index = 0; index < marks.length - 1; index += 1) {
        subtractIntervals(marks[index].u, marks[index + 1].u, holes).forEach(([a, b]) => {
          girts.push({ a: point(a, FLOOR_LEVEL + level), b: point(b, FLOOR_LEVEL + level) })
        })
      }
    }

    openings[id]
      .filter((opening) => opening.full && !opening.open)
      .forEach((opening) => {
        const a = Math.max(-span / 2 + INSET, opening.along - opening.width / 2 - JAMB)
        const b = Math.min(span / 2 - INSET, opening.along + opening.width / 2 + JAMB)
        const level = Math.min(FLOOR_LEVEL + opening.height + 0.04, Math.min(topAt(a), topAt(b)) - 0.1)
        headers.push({ a: point(a, level), b: point(b, level) })
      })

    const bays = bracedBays(marks, openings[id], span, wind >= 0.9 ? 1 : 0)
    // Zid bez slobodnog polja za dijagonalu: dovratnici i nadvratnik (ili venac iznad
    // otvorene strane) čine krut ram, a kosnici u gornjim uglovima otvora ga ukrućuju.
    if (bays.length === 0) {
      const added = kneeBraces(openings[id], span, topAt, point)
      if (added.length) {
        added.forEach((knee) => braces.push({ ...knee, kind: 'kosnik', wall: id }))
        stiffened.push(id)
      } else unbraced.push(id)
    }
    bays.forEach((bay) => {
      const mid = (bay.a + bay.b) / 2
      const [low, high] = mid <= 0 ? [bay.a, bay.b] : [bay.b, bay.a]
      braces.push({ a: point(low, FLOOR_LEVEL + 0.06), b: point(high, topAt(high) - 0.1), kind: 'zid', wall: id })
      // Krst: druga dijagonala u istom polju. Za jedan smer vetra radi samo jedna od dve.
      if (cross) braces.push({ a: point(high, FLOOR_LEVEL + 0.06), b: point(low, topAt(low) - 0.1), kind: 'zid', wall: id, pair: true })
    })
  })

  // Konzola: na slobodnoj strani nema stubova, pa ni kosnika ni dijagonala uz nju.
  if (cantilever) {
    const free = (x) => x > 0
    posts.splice(0, posts.length, ...posts.filter((post) => !free(post.x)))
    braces.splice(0, braces.length, ...braces.filter((brace) => !free((brace.a[0] + brace.b[0]) / 2)))
    ;['right', 'front', 'back'].forEach((id) => {
      const at = unbraced.indexOf(id)
      if (at >= 0) unbraced.splice(at, 1)
    })
  }

  // Venci po vrhu zidova.
  const corner = (sx, sz) => {
    const x = sx * (width / 2 - INSET)
    const z = sz * (length / 2 - INSET)
    return [x, under(x, z) - 0.04, z]
  }
  const ring = [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)]
  const plates = ring.map((start, index) => ({ a: start, b: ring[(index + 1) % 4] }))

  // Rogovi ili gornji pojasevi rešetki, rožnjače i krovni spregovi.
  const rafters = []
  const purlins = []
  const ties = []
  const kings = []
  const chords = []
  const webs = []
  const pitched = roof.kind !== 'flat'
  const spacing = framed ? frameSpacing : truss ? TRUSS_SPACING : RAFTER_SPACING
  // Okviri kod dve vode: rožnjače idu u čvorove rešetke, `nodes` polja po vodi.
  let nodes = 0
  let rafterSpan = 0
  // Zidovi na koje se oslanjaju rogovi.
  let bearing = []
  let trussDepth = 0
  let trussEnd = 0
  // Najveći razmak rožnjača po kosini i najduže polje gornjeg pojasa rešetke.
  let purlinGap = 0
  let trussPanel = 0
  geometry.planes.forEach((plane) => {
    const [c0, c1, c2, c3] = plane.corners
    const extentX = Math.abs(c1.x - c0.x)
    const extentZ = Math.abs(c3.z - c0.z)
    // Dve vode: rogovi idu niz kosinu. Ravan krov i jedna voda: nosači idu preko
    // kraćeg raspona, pa kod pada po dužini sami nose lim, bez rožnjača.
    const slopeX = Math.abs(c0.y - c1.y) > 0.01
    const alongX = roof.kind === 'duo' ? slopeX : open || extentX <= extentZ
    const battens = truss || portal || cantilever || (pitched && alongX === slopeX)
    bearing = cantilever ? ['left'] : alongX ? ['left', 'right'] : ['front', 'back']
    const perp = alongX ? extentZ : extentX
    const run = alongX ? extentX : extentZ
    const edge = (geometry.overhang + INSET) / perp
    const count = Math.max(2, Math.ceil((perp - geometry.overhang * 2) / spacing) + 1)
    const drop = battens ? 0.09 : 0.05
    const lines = []
    for (let index = 0; index < count; index += 1) {
      const t = edge + (index / (count - 1)) * (1 - edge * 2)
      const a = alongX ? mix(c0, c3, t) : mix(c0, c1, t)
      const b = alongX ? mix(c1, c2, t) : mix(c3, c2, t)
      a[1] -= drop
      b[1] -= drop
      lines.push({ a, b })
    }
    rafters.push(...lines)
    const clear = roof.kind === 'duo' ? run - geometry.overhang : run - geometry.overhang * 2
    rafterSpan = Math.max(rafterSpan, clear)

    if (battens && trussFrames && roof.kind === 'duo') {
      // Rožnjače u čvorovima: od zida do slemena na jednakim poljima, mereno od strehe.
      const slopeLength = distance(lines[0].a, lines[0].b)
      const clearRun = run - geometry.overhang
      nodes = Math.max(2, Math.ceil((slopeLength * clearRun) / run / purlinMax))
      purlinGap = Math.max(purlinGap, (slopeLength * clearRun) / run / nodes)
      const eaveFirst = alongX ? c0.y < c1.y : c0.y < c3.y
      for (let row = 0; row <= nodes; row += 1) {
        const fromEave = (geometry.overhang + (row / nodes) * clearRun) / run
        const s = Math.min(0.995, eaveFirst ? fromEave : 1 - fromEave)
        const a = alongX ? mix(c0, c1, s) : mix(c0, c3, s)
        const b = alongX ? mix(c3, c2, s) : mix(c1, c2, s)
        a[1] -= 0.03
        b[1] -= 0.03
        purlins.push({ a, b })
      }
    } else if (battens) {
      const slopeLength = distance(lines[0].a, lines[0].b)
      const rows = Math.ceil(slopeLength / purlinMax) + 1
      purlinGap = Math.max(purlinGap, (slopeLength * 0.94) / (rows - 1))
      for (let row = 0; row < rows; row += 1) {
        const s = 0.03 + (row / (rows - 1)) * 0.94
        const a = alongX ? mix(c0, c1, s) : mix(c0, c3, s)
        const b = alongX ? mix(c3, c2, s) : mix(c1, c2, s)
        a[1] -= 0.03
        b[1] -= 0.03
        purlins.push({ a, b })
      }
    }

    // Rešetka sa paralelnim pojasevima za ravan krov i jednu vodu.
    if (truss && roof.kind !== 'duo') {
      const depth = Math.min(1, Math.max(0.4, clear / 12))
      trussDepth = depth
      const inset = (geometry.overhang + INSET + 0.04) / run
      lines.forEach((line) => {
        const start = mix(line.a, line.b, inset)
        const end = mix(line.a, line.b, 1 - inset)
        const panels = Math.max(4, Math.round(distance(start, end) / (depth * 1.3) / 2) * 2)
        trussPanel = Math.max(trussPanel, distance(start, end) / panels)
        const top = (index) => mix(start, end, index / panels)
        const bottom = (index) => {
          const node = top(index)
          return [node[0], node[1] - depth, node[2]]
        }
        chords.push({ a: bottom(0), b: bottom(panels) })
        webs.push({ a: top(0), b: bottom(0) }, { a: top(panels), b: bottom(panels) })
        for (let index = 0; index < panels; index += 1) {
          webs.push(index % 2 === 0 ? { a: bottom(index), b: top(index + 1) } : { a: top(index), b: bottom(index + 1) })
        }
      })
    }

    const bracePairs = lines.length >= 3 ? [[0, 1], [lines.length - 1, lines.length - 2]] : [[0, 1]]
    if ((perp > 12 || wind >= 0.9) && lines.length >= 6) {
      const middle = Math.floor(lines.length / 2)
      bracePairs.push([middle, middle + 1])
    }
    bracePairs.forEach(([from, to]) => {
      braces.push({ a: lines[from].a.slice(), b: lines[to].b.slice(), kind: 'krov' })
    })
  })

  // Dvovodni krov: zatega u visini venca pravi od para rogova vezač. Portalni ram
  // nema zategu, jer kruti ugao prima potisak.
  if (roof.kind === 'duo' && !portal) {
    const alongLength = roof.ridge === 'length'
    const perp = alongLength ? length : width
    const half = (alongLength ? width : length) / 2 - INSET
    const count = Math.max(2, Math.ceil(perp / spacing) + 1)
    const level = geometry.y0 - 0.1
    const peak = under(0, 0) - 0.12
    // Okviri sa rešetkama: trapezna rešetka, donji pojas visi ispod venca, pa rešetka
    // i nad osloncem ima visinu. Pri malom nagibu trougaona rešetka traži pojas
    // nekoliko puta jači, zato bravari za hale rade trapeznu.
    trussEnd = truss && trussFrames && nodes ? Math.min(0.8, Math.max(0.4, (half * 2) / 20)) : 0
    const low = level - trussEnd
    trussDepth = Math.max(0.2, peak - low)
    // Ispuna ide u četvrtine raspona, pa pojas ima dva polja po vodi; bez ispune jedno.
    // Okviri imaju čvor ispod svake rožnjače.
    const slopeHalf = Math.hypot(half, peak - level)
    const panelsPerSide = framed && nodes ? nodes : 2
    trussPanel = peak - level > 0.25 ? slopeHalf / panelsPerSide : slopeHalf
    const place = (across, y, offset) => (alongLength ? [across, y, offset] : [offset, y, across])
    for (let index = 0; index < count; index += 1) {
      const offset = -perp / 2 + INSET + ((perp - INSET * 2) * index) / (count - 1)
      ties.push({ a: place(-half, low, offset), b: place(half, low, offset) })
      const tall = peak - level > 0.25
      if (tall && (truss || half * 2 > 4)) kings.push({ a: place(0, low, offset), b: place(0, peak, offset) })
      if (truss && tall && framed && nodes) {
        // Pratt ispuna: uspravnica ispod svakog čvora i dijagonala ka sredini.
        ;[-1, 1].forEach((side) => {
          const acrossAt = (k) => side * half * (1 - k / nodes)
          const topAt = (k) => (alongLength ? under(acrossAt(k), offset) : under(offset, acrossAt(k))) - 0.12
          for (let k = trussEnd ? 0 : 1; k < nodes; k += 1) webs.push({ a: place(acrossAt(k), low, offset), b: place(acrossAt(k), topAt(k), offset) })
          for (let k = 0; k < nodes; k += 1) webs.push({ a: place(acrossAt(k), topAt(k), offset), b: place(acrossAt(k + 1), low, offset) })
        })
      } else if (truss && tall) {
        ;[-1, 1].forEach((side) => {
          const across = (side * half) / 2
          const top = alongLength ? under(across, offset) : under(offset, across)
          webs.push({ a: place(0, level, offset), b: place(across, top - 0.12, offset) })
          webs.push({ a: place(across, level, offset), b: place(across, top - 0.12, offset) })
        })
      }
    }
  }

  // Opterećenje po dužnom metru nosača i izbor preseka. `load` je bez faktora (za
  // prikaz i ugib), `designLoad` sa faktorima 1,35 i 1,5 (za napon).
  const load = loads.roofService * spacing
  const designLoad = loads.roofDesign * spacing
  const fullSpan = roof.kind === 'duo' ? rafterSpan * 2 : rafterSpan
  // Srednji red stubova deli raspon nosača na dva polja, pa se nosač proverava na pola raspona.
  const middleOn = scene.structure?.middleRow === true && middleRowFits(scene)
  const halfSpan = fullSpan / 2
  // Konzola nosi moment qL²/2, isto kao prosta greda dvostrukog raspona; ugib se
  // tako proverava do L/100, kako se i traži za konzole.
  const rafter = cantilever
    ? checkBeam(rafterSpan * 2, designLoad, load, [...RAFTER_PROFILES, ...IPE])
    : middleOn
      ? checkBeam(rafterSpan / 2, designLoad, load, RAFTER_PROFILES, { continuous: true })
      : checkBeam(rafterSpan, designLoad, load, RAFTER_PROFILES)
  const combos = columnCombinations(loads)
  // Portalni ram: rog i stub se biraju zajedno, jer kruti ugao deli moment između njih.
  const portalFrame = portal
    ? checkPortal({ span: middleOn ? halfSpan : fullSpan, height, spacing, design: designLoad, service: load, combos, rafters: system.catalogs.rafter, columns: system.catalogs.column, haunch: Boolean(system.haunch) })
    : null
  const chord = truss
    ? sizeTruss({ span: middleOn ? halfSpan : fullSpan, load: designLoad, depth: Math.max(0.2, middleOn && roof.kind === 'duo' ? (trussDepth + trussEnd) / 2 : trussDepth), duo: !middleOn && roof.kind === 'duo', panel: Math.max(trussPanel, 0.3), brace: purlinGap || PURLIN_SPACING, bending: framed && nodes ? 0 : designLoad, endDepth: trussEnd })
    : null

  // Venac na zidu na koji naležu nosači je greda između stubova. Svaki nosač koji
  // ne stoji iznad stuba savija venac silom koju donosi sa svog dela krova.
  // Sa srednjim redom ivični zid nosi pola polja, a ne pola celog raspona.
  const across = (middleOn ? halfSpan / 2 : fullSpan / 2) + geometry.overhang
  const plateDemand = bearing.reduce((worst, id) => {
    const bay = plateBending(wallFrame(id, dimensions), wallLength(id, dimensions), marksByWall[id] || [], rafters, geometry.overhang, across, spacing)
    return bay.moment > worst.moment ? bay : worst
  }, { moment: 0, span: POST_SPACING })
  const plate = checkBeamMoment(plateDemand.span, plateDemand.moment * loads.roofDesign, plateDemand.moment * loads.roofService, from(BEAM_PROFILES, width > 6.5 || truss ? 'kutija 80×40×2' : 'kutija 60×40×2'))

  // Rožnjača je greda preko razmaka nosača i nosi traku krova širine razmaka rožnjača.
  // Odozgo je pritiska sneg, odozdo je diže vetar; kutija nosi isto u oba smera.
  const gap = purlinGap || PURLIN_SPACING
  const purlin = purlins.length
    ? {
        // Kod okvira rožnjača ide u komadu preko bar dva polja, pa radi kao kontinualna greda.
        ...checkBeam(spacing, Math.max(loads.roofDesign, loads.upliftDesign) * gap, loads.roofService * gap, system.catalogs?.purlin ?? from(BEAM_PROFILES, truss ? 'kutija 60×40×2' : 'kutija 40×40×2'), {
          continuous: framed && rafters.length / Math.max(1, geometry.planes.length) >= 3,
        }),
        uplift: loads.upliftDesign > loads.roofDesign,
      }
    : null

  // Stubovi: svaki nosi svoj deo krova (samo na zidovima na koje naležu nosači) i
  // vetar sa svog dela zida. Merodavan je najgori stub.
  const columns = WALLS.flatMap((id) => {
    const marks = marksByWall[id] || []
    const wall = wallFrame(id, dimensions)
    const roofWidth = bearing.includes(id) ? across : 0
    return marks.flatMap((mark, index) => {
      // Kod okvira sa rešetkama zabatne stubove biramo posebno, ispod.
      if (trussFrames && !bearing.includes(id) && mark.role !== 'ugao') return []
      const before = index > 0 ? mark.u - marks[index - 1].u : 0
      const after = index < marks.length - 1 ? marks[index + 1].u - mark.u : 0
      const along = (before + after) / 2
      const x = wall.origin[0] + wall.axis[0] * mark.u
      const z = wall.origin[2] + wall.axis[2] * mark.u
      const tall = under(x, z) - FLOOR_LEVEL
      return [checkColumn(tall, combos.map((combo) => ({ label: combo.label, force: combo.roof * along * roofWidth, wall: combo.wall * along })))]
    })
  })
  // Svi stubovi dobijaju isti presek, pa se uzima najjači koji je bilo kom stubu trebao.
  const rank = (entry) => POST_PROFILES.indexOf(entry.profile) + Math.min(entry.use, 2) / 10
  const cantileverPost = cantilever ? sizeCantileverPost({ marks: marksByWall.left || [], height: under(-width / 2 + INSET, 0) - FLOOR_LEVEL, reach: rafterSpan + geometry.overhang, combos }) : null
  const strongest = portal ? portalFrame.column : cantilever ? cantileverPost : columns.reduce((worst, entry) => (rank(entry) > rank(worst) ? entry : worst))

  // Portalni ram: stubovi na uglovima i na zidovima na koje naležu rogovi su stubovi
  // rama. Zabatni stubovi i dovratnici nose samo vetar i pola polja krova do prvog
  // rama, pa dobijaju lakši presek iz istog kataloga.
  // Okviri sa rešetkama imaju isto: zabatni stubovi nose samo vetar i deo krova do okvira.
  const lightGables = portal || trussFrames
  posts.forEach((post) => {
    post.frameColumn = !lightGables || post.role === 'ugao' || loadBearing.includes(post.wall)
  })
  const gableChecks = lightGables
    ? WALLS.filter((id) => !loadBearing.includes(id)).flatMap((id) => {
        const marks = marksByWall[id] || []
        const wall = wallFrame(id, dimensions)
        return marks
          .map((mark, index) => ({ mark, index }))
          .filter(({ mark }) => mark.role !== 'ugao')
          .map(({ mark, index }) => {
            const along = ((index > 0 ? mark.u - marks[index - 1].u : 0) + (index < marks.length - 1 ? marks[index + 1].u - mark.u : 0)) / 2
            const tall = under(wall.origin[0] + wall.axis[0] * mark.u, wall.origin[2] + wall.axis[2] * mark.u) - FLOOR_LEVEL
            const catalog = system.catalogs.column
            return checkColumn(tall, combos.map((combo) => ({ label: combo.label, force: (combo.roof * along * frameSpacing) / 2, wall: combo.wall * along })), catalog)
          })
      })
    : []
  const gableRank = (entry) => (system.catalogs?.column ?? []).indexOf(entry.profile) + Math.min(entry.use, 2) / 10
  const gablePost = gableChecks.length ? gableChecks.reduce((worst, entry) => (gableRank(entry) > gableRank(worst) ? entry : worst)) : null

  // Rigle nose vetar između stubova, svaka svoju traku zida.
  const girtBand = height / (girtRows + 1)
  const girtSpan = girts.reduce((widest, girt) => Math.max(widest, distance(girt.a, girt.b)), 0)
  const girt = checkBeam(Math.max(girtSpan, 0.5), loads.wallDesign * girtBand, loads.wallService * girtBand, system.catalogs?.girt ?? BEAM_PROFILES)

  // Dijagonale u zidu primaju vetar sa zabata: polovina sile na svaki od dva zida
  // paralelna vetru, podeljena na dijagonale tog zida.
  const wallBraces = braces.filter((brace) => brace.kind === 'zid')
  const endArea = (id) => {
    const wall = wallFrame(id, dimensions)
    const span = wallLength(id, dimensions)
    let sum = 0
    for (let step = 0; step <= 8; step += 1) {
      const u = -span / 2 + (span * step) / 8
      sum += under(wall.origin[0] + wall.axis[0] * u, wall.origin[2] + wall.axis[2] * u) - FLOOR_LEVEL
    }
    return (sum / 9) * span
  }
  const braceForce = wallBraces.reduce((worst, brace) => {
    const facing = brace.wall === 'left' || brace.wall === 'right' ? 'front' : 'left'
    // Kod krsta za jedan smer vetra radi jedna dijagonala po polju.
    const count = wallBraces.filter((other) => other.wall === brace.wall && !other.pair).length
    const horizontal = (loads.bracingDesign * endArea(facing)) / 2 / count
    const run = Math.hypot(brace.b[0] - brace.a[0], brace.b[2] - brace.a[2])
    const force = horizontal / Math.max(0.2, run / distance(brace.a, brace.b))
    return Math.max(worst, force)
  }, 0)
  const brace = checkTie(braceForce, BRACE_PROFILES)

  // Ankeri: vetar diže krov, a sopstvena težina ga drži. Sila po stubu, sa faktorima.
  const footprint = (width + geometry.overhang * 2) * (length + geometry.overhang * 2)
  const anchor = { force: (loads.anchorUplift * footprint) / Math.max(1, posts.length), capacity: system.anchor?.capacity ?? ANCHOR_CAPACITY, label: system.anchor?.label ?? 'dva hemijska ankera M12' }
  anchor.ok = anchor.force <= anchor.capacity
  anchor.use = anchor.force / anchor.capacity

  const middle = middleOn
    ? middleRow({ scene, geometry, bearing, rafters, framed: trussFrames || portal, portal, truss, trussDepth, trussEnd, under, halfSpan, combos, loads })
    : null
  if (middle) {
    anchor.force = (loads.anchorUplift * footprint) / Math.max(1, posts.length + middle.posts.length)
    anchor.ok = anchor.force <= anchor.capacity
    anchor.use = anchor.force / anchor.capacity
  }

  const outOfRange = snowOutOfRange(scene.site)
  const mainSpan = middleOn ? halfSpan : fullSpan
  const main = portal ? portalFrame.ok : truss ? chord.ok && mainSpan <= TRUSS_SPAN_LIMIT : rafter.ok && (middleOn ? rafterSpan / 2 : rafterSpan) <= (cantilever ? CANTILEVER_LIMIT : RAFTER_SPAN_LIMIT)
  const members = [
    { id: 'main', name: portal ? 'Rog rama' : truss ? 'Pojas rešetke' : cantilever ? 'Konzolni nosač' : 'Krovni nosač', check: portal ? portalFrame.rafter : truss ? chord : rafter },
    { id: 'plate', name: 'Venac', check: plate },
    ...(purlin ? [{ id: 'purlin', name: 'Rožnjače', check: purlin }] : []),
    { id: 'post', name: portal ? 'Stubovi rama' : 'Stubovi', check: strongest },
    ...(gablePost ? [{ id: 'gable', name: 'Zabatni stubovi', check: gablePost }] : []),
    { id: 'girt', name: 'Rigle', check: girt },
    ...(wallBraces.length ? [{ id: 'brace', name: 'Dijagonale', check: brace }] : []),
    ...(middle ? [{ id: 'middlePost', name: 'Srednji stubovi', check: middle.post }] : []),
    ...(middle?.beam ? [{ id: 'middleBeam', name: 'Podvlaka srednjeg reda', check: middle.beam }] : []),
    { id: 'anchor', name: 'Ankeri', check: anchor },
  ]
  const sizing = {
    system: system.id,
    // Konzola ima razmak kao okviri, ali nije sistem sa rešetkama.
    framed: trussFrames || portal,
    cantilever: cantilever ? { reach: rafterSpan, spacing: frameSpacing, moment: cantileverPost.moment, force: cantileverPost.force } : null,
    portal,
    portalFrame,
    purlinMax,
    // Vute: dve po ramu, svaka desetina raspona, od istog profila kao rog.
    haunch: portal && system.haunch ? { count: Math.round(rafters.length / Math.max(1, geometry.planes.length)) * 2, length: Math.round(fullSpan * HAUNCH_RATIO * 100) / 100 } : null,
    frameSpacing: trussFrames || portal ? frameSpacing : null,
    truss,
    snow,
    wind,
    loads,
    spacing,
    load,
    designLoad,
    areaLoad: loads.roofService,
    span: truss || portal ? mainSpan : middleOn ? rafterSpan / 2 : rafterSpan,
    // Dužina nosača u komadu; sa srednjim redom je duža od raspona koji se proverava.
    memberSpan: truss || portal ? fullSpan : rafterSpan,
    middle: middle ? { post: middle.post, beam: middle.beam, tie: middle.tie, spacing: middle.spacing, count: middle.posts.length, load: middle.load, gableDoor: middle.gableDoor } : null,
    rafter: portal ? portalFrame.rafter : rafter,
    chord,
    plate,
    purlin,
    post: strongest,
    gablePost,
    girt,
    brace: wallBraces.length ? brace : null,
    anchor,
    members,
    outOfRange,
    mainOk: main,
    ok: main && members.every((member) => member.check.ok) && !outOfRange,
  }

  const base = baseFrame(scene, middle ? [...posts, ...middle.posts] : posts, width, length, middle)
  return { middle: middle ? { posts: middle.posts, beams: middle.beams, framed: middle.framed } : null, posts, plates, rafters, purlins, girts, braces, ties, kings, chords, webs, headers, unbraced, stiffened, rafterSpan, girtRows, pitched, bearing, truss, trussDepth, trussEnd, sizing, ...base }
}

export function structurePosts(dimensions, roof, door, pedestrianDoors = [], windows = []) {
  return structureFrame({ dimensions, roof, door, pedestrianDoors, windows }).posts
}

// Preseci iz grube provere u structureFrame. Ovo nije statički proračun.
export function profileSet(dimensions, frame) {
  const span = dimensions.width
  const post = frame.sizing.post.profile
  const rafter = frame.truss ? frame.sizing.chord.profile : frame.sizing.rafter.profile
  const purlin = frame.sizing.purlin?.profile ?? (frame.truss ? { name: 'kutija 60×40×2', priceId: 'box-60x40x2' } : { name: 'kutija 40×40×2', priceId: 'box-40x40x2' })
  const plate = frame.sizing.plate.profile
  const girt = frame.sizing.girt.profile
  const brace = frame.sizing.brace?.profile ?? { name: 'kutija 40×40×2', priceId: 'box-40x40x2' }
  const web = { name: 'kutija 40×40×2', priceId: 'box-40x40x2' }
  const tie = frame.truss ? frame.sizing.chord.profile : { name: 'kutija 60×40×2', priceId: 'box-60x40x2' }
  const header = span > 4.5 ? { name: 'kutija 80×40×3', priceId: 'box-80x40x3' } : { name: 'kutija 80×40×2', priceId: 'box-80x40x2' }
  return { post, rafter, purlin, plate, girt, brace, web, tie, header }
}

export function segmentLength(segment) {
  return distance(segment.a, segment.b)
}

function mix(from, to, t) {
  const a = Array.isArray(from) ? from : [from.x, from.y, from.z]
  const b = Array.isArray(to) ? to : [to.x, to.y, to.z]
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function distance(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
}

function roundCut(value) {
  return Math.ceil(value * 20 - 1e-9) / 20
}

// Donji ram: obodne grede na tlu i poprečne grede između naspramnih stubova dužih
// zidova, a ispod svakog stuba betonska stopa. Bez donjeg rama je prazno.
export const SILL_Y = 0.06
export const FOOTING = { size: 0.4, depth: 0.8 }

function baseFrame(scene, posts, width, length, middle = null) {
  if (baseOf(scene.structure) !== 'frame') return { sills: [], footings: [], sillProfile: null }
  const x = width / 2 - INSET
  const z = length / 2 - INSET
  const ring = [[-x, z], [x, z], [x, -z], [-x, -z]]
  const sills = ring.map((start, index) => {
    const end = ring[(index + 1) % 4]
    return { a: [start[0], SILL_Y, start[1]], b: [end[0], SILL_Y, end[1]] }
  })
  // Poprečne grede idu preko kraćeg raspona, od stuba do naspramnog stuba.
  const acrossX = width <= length
  const along = acrossX ? z : x
  const marks = [...new Set(posts.map((post) => Math.round((acrossX ? post.z : post.x) * 100) / 100))].filter((value) => Math.abs(value) < along - 0.2)
  marks.forEach((value) => {
    sills.push(acrossX ? { a: [-x, SILL_Y, value], b: [x, SILL_Y, value] } : { a: [value, SILL_Y, -z], b: [value, SILL_Y, z] })
  })
  // Greda na tlu i duž srednjeg reda, od zida do zida.
  if (middle) middle.ground.forEach((segment) => sills.push(segment))
  const footings = posts.map((post) => ({ x: post.x, z: post.z }))
  const span = acrossX ? width : length
  return { sills, footings, sillProfile: span > 8 ? BEAM_PROFILES[6] : BEAM_PROFILES[5] }
}

// Kosnici oko otvora: od dovratnika ka nadvratniku ili vencu, pod 45°. Iznad vrata
// stoje u parapetu između nadvratnika i venca, pa ne smanjuju otvor; kod otvorene
// strane nadstrešnice silaze 50 cm niz ugaoni stub.
const KNEE = 0.5

function kneeBraces(openings, span, topAt, point) {
  const knees = []
  openings
    .filter((opening) => opening.full)
    .forEach((opening) => {
      const left = Math.max(-span / 2 + INSET, opening.along - opening.width / 2 - JAMB)
      const right = Math.min(span / 2 - INSET, opening.along + opening.width / 2 + JAMB)
      const reach = Math.min(KNEE, (right - left) / 4)
      ;[[left, 1], [right, -1]].forEach(([u, dir]) => {
        const top = topAt(u) - 0.1
        const header = FLOOR_LEVEL + opening.height + 0.04
        const room = opening.open ? reach : Math.min(reach, top - header)
        if (room < 0.2) return
        knees.push({ a: point(u, top - room), b: point(u + dir * room, topAt(u + dir * room) - 0.1) })
      })
    })
  return knees
}

// Konzolni stub je uklješten u temelj i nosi moment konzole sa svog polja krova.
// Dužina izvijanja je dvostruka visina. Kutije iz kataloga, pa HEA kad one ne nose.
function sizeCantileverPost({ marks, height, reach, combos }) {
  let along = 0
  marks.forEach((mark, index) => {
    const before = index > 0 ? mark.u - marks[index - 1].u : 0
    const after = index < marks.length - 1 ? marks[index + 1].u - mark.u : 0
    along = Math.max(along, (before + after) / 2)
  })
  const demand = combos
    .map((combo) => {
      const q = combo.roof * along
      return { label: combo.label, force: q * reach, moment: (q * reach * reach) / 2 + (combo.wall * along * height * height) / 4 }
    })
    .reduce((a, b) => (b.moment > a.moment ? b : a))
  const checks = [...POST_PROFILES, ...HEA].map((profile) => {
    const chi = bucklingFactor(height * 2, Math.min(profile.radius, profile.weakRadius ?? profile.radius))
    const stress = (demand.force * 10) / (chi * profile.area) + (demand.moment * 1000) / profile.modulus
    return { profile, chi, stress, use: stress / FY }
  })
  const fit = checks.find((entry) => entry.use <= 1) ?? checks[checks.length - 1]
  return { ...fit, ok: fit.use <= 1, height, label: demand.label, force: demand.force, moment: demand.moment }
}

// Srednji red stubova ima smisla samo kad nosač premošćuje celu širinu: rešetka,
// portalni ram ili ravan krov i jedna voda. Kod dve vode bez rešetke rog ide samo
// do slemena, pa stub u sredini ne skraćuje raspon. Konzola nema drugu stranu.
export function middleRowFits(scene) {
  if (scene.buildingType === 'konzolna') return false
  const system = systemOf(scene.structure)
  if (system.family === 'portal' || system.family === 'frames') return true
  if (scene.roof?.truss) return true
  return (scene.roof?.kind ?? 'duo') !== 'duo'
}

// Položaj, geometrija i provera srednjeg reda. Red ide kroz sredinu, upravno na
// raspon nosača. Kod okvira i ramova stub stoji ispod svakog unutrašnjeg okvira,
// a spona povezuje vrhove. Kod skeleta nosači naležu na podvlaku, a podvlaka na
// stubove na najviše MIDDLE_SPACING i na zabatne zidove.
function middleRow({ scene, geometry, bearing, rafters, framed, portal, truss, trussDepth, trussEnd, under, halfSpan, combos, loads }) {
  const { width, length } = scene.dimensions
  // Nosači idu duž X kad naležu na levi i desni zid; tada red ide duž Z kroz x = 0.
  const alongZ = bearing.includes('left')
  const rowLength = alongZ ? length : width
  const end = rowLength / 2 - INSET
  const place = (u) => (alongZ ? [0, u] : [u, 0])
  let spots
  if (framed) {
    spots = [...new Set(rafters.map((line) => Math.round((alongZ ? line.a[2] : line.a[0]) * 1000) / 1000))]
      .filter((u) => Math.abs(u) < end - 0.3)
      .sort((a, b) => a - b)
  } else {
    const bays = Math.max(2, Math.ceil(rowLength / MIDDLE_SPACING))
    spots = Array.from({ length: bays - 1 }, (_, index) => -rowLength / 2 + (rowLength * (index + 1)) / bays)
  }
  if (spots.length === 0) spots = [0]
  const gap = framed ? frameSpacingOf(scene.structure) || MIDDLE_SPACING : rowLength / (spots.length + 1)
  // Vrh stuba je ispod donje ivice nosača: rešetke, rama ili roga.
  const top = (x, z) => {
    if (truss) return scene.roof?.kind === 'duo' ? geometry.y0 - 0.1 - trussEnd : under(x, z) - 0.09 - trussDepth
    return under(x, z) - (portal ? 0.14 : 0.1)
  }
  const beamDepth = 0.12
  const posts = spots.map((u) => {
    const [x, z] = place(u)
    return { x, z, height: roundCut(top(x, z) - beamDepth - FLOOR_LEVEL), role: 'srednji' }
  })
  const ends = framed ? [spots[0], spots[spots.length - 1]] : [-end, end]
  const beamAt = (u) => {
    const [x, z] = place(u)
    return [x, top(x, z) - beamDepth / 2, z]
  }
  const beams = ends[1] - ends[0] > 0.1 ? [{ a: beamAt(ends[0]), b: beamAt(ends[1]) }] : []
  const ground = [{ a: [place(-end)[0], SILL_Y, place(-end)[1]], b: [place(end)[0], SILL_Y, place(end)[1]] }]

  // Srednji oslonac kontinualnog nosača prima 1,25 · q · L1 po metru reda.
  const share = MIDDLE_SHARE * halfSpan
  const height = Math.max(...posts.map((post) => post.height))
  const post = checkColumn(height, combos.map((combo) => ({ label: combo.label, force: combo.roof * share * gap, wall: 0 })), [...POST_PROFILES, ...HEA])
  const beam = framed ? null : checkBeam(gap, loads.roofDesign * share, loads.roofService * share, [...BEAM_PROFILES, ...IPE], { continuous: spots.length >= 2 })
  const tie = framed ? from(BEAM_PROFILES, 'kutija 80×40×2')[0] : null
  // Kod skeleta podvlaka naleže na zabat; ako su tu vrata, nadvratnik prima tu silu.
  const gables = alongZ ? ['front', 'back'] : ['left', 'right']
  const openings = openingsByWall(scene)
  const gableDoor = !framed && gables.some((id) => openings[id].some((opening) => Math.abs(opening.along) < opening.width / 2 + 0.1))
  return { posts, beams, ground, post, beam, tie, spacing: gap, load: share * loads.roofService, framed, gableDoor }
}

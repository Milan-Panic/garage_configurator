// Nadstrešnica uz zid: raspored stubova i provera profila na jednom mestu.
// 3D prikaz, crtež i računica čitaju isti model, pa se ne mogu razići.
import { CANTILEVER_MAX_DEPTH, canopyShift, canopySpan } from './buildings'
import { BEAM_PROFILES, POST_PROFILES, checkBeam, checkColumn, checkTie, from } from './checks'
import { sceneDoors } from './doors'
import { wallFrame } from './layout'
import { SOLAR_LOAD, columnCombinations, siteLoads } from './loads'

// Pad krova nadstrešnice od zida (oko 5°) i razmak rogova.
export const CANOPY_SLOPE = 0.09
const RAFTER_GAP = 1
// Stub staje najbliže 10 cm od ivice otvora, u ravni dovratnika; između dvoja vrata može u stubac zida.
const DOOR_CLEARANCE = 0.1
// Bliže od ovoga dva stuba se spajaju u jedan.
const MIN_POST_GAP = 0.6
// Konzola grede preko krajnjeg stuba bez provere ne sme biti duža od ovoga.
const MAX_OVERHANG = 1.8
// Sneg koji sklizne sa krova objekta na nadstrešnicu ispod strehe.
const DRIFT_FACTOR = 1.5
// Slobodnostojeća bliža od ovoga zidu i dalje prima sneg koji sklizne sa krova.
const DRIFT_REACH = 1
// Solarni panel na nadstrešnici (isti kao na krovu).
const PANEL = { width: 1.13, length: 1.76, kw: 0.45, gap: 0.03 }
// Od ove dubine nadstrešnica dobija srednji red stubova.
const MIDDLE_ROW_DEPTH = 4

// Standard koji je u ceni kompleta po m²; jači profili se doplaćuju.
export const CANOPY_STANDARD = { post: 'kutija 80×80×2', beam: 'kutija 80×40×2', rafter: 'kutija 80×40×2', spacing: 3 }

// Zidovi na koje se sliva krov objekta (streha), pa sneg sa krova pada na nadstrešnicu.
export function eaveWalls(roof) {
  if (!roof || roof.kind === 'flat') return []
  if (roof.kind === 'mono') return [roof.fall || 'front']
  if (roof.kind === 'duo') return roof.ridge === 'width' ? ['front', 'back'] : ['left', 'right']
  return ['front', 'back', 'left', 'right']
}

// Otvori na zidu nadstrešnice, u koordinati duž zida merenoj od sredine nadstrešnice.
function blockedSpans(scene, canopy, span, shift) {
  const doors = [
    ...sceneDoors(scene).filter((door) => door.wall === canopy.wall).map((door) => ({ along: door.along, width: door.width, big: true })),
    ...(scene.pedestrianDoors || []).filter((door) => door.wall === canopy.wall).map((door) => ({ along: door.along, width: door.width, big: false })),
  ]
  const spans = doors
    .map((door) => ({ a: door.along - shift - door.width / 2 - DOOR_CLEARANCE, b: door.along - shift + door.width / 2 + DOOR_CLEARANCE, big: door.big }))
    .filter((entry) => entry.b > -span / 2 && entry.a < span / 2)
  // Vrata zatvorenog aneksa su u spoljnom zidu, i tu stub ne sme da stane.
  if (canopy.closed) {
    const x = Math.min(span / 2 - 0.8, 0)
    spans.push({ a: x - 0.45 - DOOR_CLEARANCE, b: x + 0.45 + DOOR_CLEARANCE, big: false, annex: true })
  }
  return spans.sort((p, q) => p.a - q.a)
}

function inside(x, spans) {
  return spans.find((entry) => x > entry.a + 1e-6 && x < entry.b - 1e-6)
}

// Najbliže dozvoljeno mesto za stub u granicama [low, high], ili null.
function nudge(x, spans, low, high) {
  const hit = inside(x, spans)
  if (!hit) return x
  const options = [hit.a, hit.b].filter((value) => value >= low - 1e-6 && value <= high + 1e-6 && !inside(value, spans))
  if (!options.length) return null
  return options.reduce((best, value) => (Math.abs(value - x) < Math.abs(best - x) ? value : best))
}

function placePosts(span, spacing, spans, size) {
  const low = -span / 2 + size / 2
  const high = span / 2 - size / 2
  const ends = [nudge(low, spans, low, high), nudge(high, spans, low, high)].filter((value) => value !== null)
  let posts = [...new Set(ends)].sort((p, q) => p - q)
  if (!posts.length) return []
  // Popuni polja duža od zadatog razmaka; stub koji upadne u vrata pomeri se do ivice otvora.
  for (let pass = 0; pass < 3; pass += 1) {
    const next = [...posts]
    for (let index = 0; index < posts.length - 1; index += 1) {
      const a = posts[index]
      const b = posts[index + 1]
      const gap = b - a
      if (gap <= spacing + 1e-6) continue
      const bays = Math.ceil(gap / spacing - 1e-6)
      for (let k = 1; k < bays; k += 1) {
        const placed = nudge(a + (gap * k) / bays, spans, a + MIN_POST_GAP, b - MIN_POST_GAP)
        if (placed !== null) next.push(placed)
      }
    }
    next.sort((p, q) => p - q)
    posts = next.filter((value, index) => index === 0 || value - next[index - 1] >= MIN_POST_GAP)
  }
  return posts
}

export function canopyFrame(scene) {
  const canopy = scene.canopy
  if (!canopy?.enabled) return null
  const { dimensions } = scene
  const wall = wallFrame(canopy.wall, dimensions)
  const span = canopySpan(canopy, dimensions)
  const shift = canopyShift(canopy, dimensions)
  const free = canopy.placement === 'free'
  const gap = free ? canopy.gap : 0
  const siteLoad = siteLoads(scene)
  // Nadstrešnica ima svoj laki krov; paneli na njoj dodaju svoju težinu.
  const g = siteLoad.g - siteLoad.dead.lining - siteLoad.dead.solar + (canopy.solar ? SOLAR_LOAD : 0)
  const loads = { ...siteLoad, g }
  const drift = eaveWalls(scene.roof).includes(canopy.wall) && gap < DRIFT_REACH
  const snow = loads.snow * (drift ? DRIFT_FACTOR : 1)
  const roofDesign = 1.35 * g + 1.5 * snow
  const roofService = g + snow
  const closedSides = canopy.sides === 'sheet' || canopy.sides === 'clear'
  const top = dimensions.height - 0.08
  const low = top - canopy.depth * Math.tan(CANOPY_SLOPE)
  const cantilever = canopy.support === 'cantilever'
  const spans = blockedSpans(scene, canopy, span, shift)
  const warnings = []

  // Rogovi od zida ka spolja: kod stubova su prosta greda, kod konzole drže se samo na zidu.
  const rafterCount = Math.max(2, Math.ceil(span / RAFTER_GAP) + 1)
  const rafterGap = span / (rafterCount - 1)
  const rafterCheck = (length, continuous = false) => checkBeam(length, roofDesign * rafterGap, roofService * rafterGap, from(BEAM_PROFILES, CANOPY_STANDARD.rafter), { continuous })
  // Duboka nadstrešnica dobija srednji red stubova i gredu, pa rogovi premošćuju pola dubine.
  const middle = !cantilever && (canopy.depth > MIDDLE_ROW_DEPTH || !rafterCheck(canopy.depth).ok)
  const rafter = cantilever ? rafterCheck(canopy.depth * 2) : middle ? rafterCheck(canopy.depth / 2, true) : rafterCheck(canopy.depth)
  const rafters = Array.from({ length: rafterCount }, (_, index) => -span / 2 + rafterGap * index)

  let posts = []
  let beam = null
  let middleBeam = null
  let middlePost = null
  let post = null
  let brace = null
  let backPost = null
  let maxGap = 0
  let overhang = 0
  if (cantilever) {
    // Kosnik od dna roga do zida, pod oko 45°: vuče ga konzolni moment.
    const reach = Math.min(canopy.depth * 0.8, 1.2)
    const force = (roofDesign * rafterGap * canopy.depth * canopy.depth) / 2 / reach * Math.SQRT2
    brace = { ...checkTie(force), reach }
    if (canopy.depth > CANTILEVER_MAX_DEPTH) warnings.push(`Konzolna nadstrešnica ide do ${CANTILEVER_MAX_DEPTH} m dubine. Za dublju izaberi stubove.`)
    warnings.push('Konzolna nadstrešnica visi na zidu objekta: stubovi zida moraju da prime moment. Neka statičar potvrdi vezu za zid.')
  } else {
    const size = 0.1
    posts = placePosts(span, canopy.spacing, spans, size)
    const gaps = posts.slice(1).map((value, index) => value - posts[index])
    maxGap = gaps.length ? Math.max(...gaps) : 0
    overhang = posts.length ? Math.max(posts[0] + span / 2, span / 2 - posts[posts.length - 1]) : span / 2
    // Čeona greda nosi pola polja ispred sebe; konzola preko krajnjeg stuba računa se kao raspon 2a.
    const tributary = middle ? canopy.depth / 4 : canopy.depth / 2
    const beamSpan = Math.max(maxGap, overhang * 2, 0.5)
    const beamCheck = (load) => checkBeam(beamSpan, roofDesign * load, roofService * load, from(BEAM_PROFILES, CANOPY_STANDARD.beam), { continuous: posts.length > 2 })
    beam = beamCheck(tributary)
    const reach = Math.max(maxGap, overhang + (gaps[0] ?? 0) / 2, 1)
    const postCheck = (height, load) =>
      checkColumn(
        height,
        columnCombinations({ ...loads, snow }).map((combo) => ({
          label: combo.label,
          force: combo.roof * load * reach,
          // Otvorena nadstrešnica: vetar na stub preko njegove širine; zatvorene bočne strane skupljaju vetar sa pola dubine.
          wall: combo.wall * (closedSides ? Math.max(0.3, canopy.depth / 2) : 0.3),
        })),
        POST_PROFILES,
      )
    post = postCheck(low, tributary)
    // Slobodnostojeća: uz objekat je drugi red stubova sa istom gredom, umesto veze za zid.
    if (free) {
      backPost = postCheck(top, tributary)
      if (heavier(backPost.profile, post.profile)) post = backPost
    }
    if (middle) {
      middleBeam = beamCheck(canopy.depth / 2)
      middlePost = postCheck(top - (canopy.depth / 2) * Math.tan(CANOPY_SLOPE), canopy.depth / 2)
      if (!middleBeam.ok) warnings.push(`Srednja greda nadstrešnice ne prolazi ni sa najjačim profilom na rasponu ${fmt(beamSpan)} m. Smanji razmak stubova.`)
    }
    if (!posts.length) warnings.push('Nadstrešnica je cela ispred vrata, pa nema mesta za stub. Skrati je, pomeri je ili izaberi konzolnu.')
    if (!beam.ok) warnings.push(`Čeona greda nadstrešnice ne prolazi ni sa najjačim profilom na rasponu ${fmt(beamSpan)} m. Dodaj stub ili smanji razmak.`)
    if (overhang > MAX_OVERHANG) warnings.push(`Greda nadstrešnice prepušta ${fmt(overhang)} m preko krajnjeg stuba jer stub ne sme ispred vrata. Neka statičar proveri konzolu.`)
    if (spans.some((entry) => entry.big && entry.b - entry.a - DOOR_CLEARANCE * 2 > canopy.spacing)) {
      warnings.push('Ispred širokih vrata nadstrešnica nema stub, pa je raspon grede veći i greda jača.')
    }
  }
  if (!rafter.ok) warnings.push(`Rogovi nadstrešnice ne prolaze ni sa najjačim profilom na ${fmt(canopy.depth)} m dubine. Smanji dubinu.`)
  if (middle) warnings.push(`Nadstrešnica duboka ${fmt(canopy.depth)} m dobija srednji red stubova na pola dubine, da rogovi ne bi bili preteški.`)
  if (drift) warnings.push('Krov objekta se sliva na nadstrešnicu, pa je računata sa 50% više snega (sneg koji sklizne sa krova).')
  if (canopy.depth > 3 && !free) warnings.push('Pola tereta nadstrešnice ide na zid objekta. Statičar proverava stubove tog zida.')
  if (closedSides) warnings.push('Zatvorene bočne strane skupljaju vetar, pa su stubovi nadstrešnice provereni na jači vetar.')

  // Solarni paneli po krovu nadstrešnice, uspravno ili položeno, kako više stane.
  let solar = null
  if (canopy.solar) {
    const slope = canopy.depth / Math.cos(CANOPY_SLOPE)
    const fit = (u, v) => ({ u, v, cols: Math.floor((span - 0.2 + PANEL.gap) / (u + PANEL.gap)), rows: Math.floor((slope - 0.2 + PANEL.gap) / (v + PANEL.gap)) })
    const options = [fit(PANEL.width, PANEL.length), fit(PANEL.length, PANEL.width)]
    const best = options[0].cols * options[0].rows >= options[1].cols * options[1].rows ? options[0] : options[1]
    const count = Math.max(0, best.cols) * Math.max(0, best.rows)
    solar = { ...best, count, kw: Math.round(count * PANEL.kw * 100) / 100, slope }
    if (!count) warnings.push('Na nadstrešnicu ove veličine ne staje nijedan solarni panel.')
  }

  return {
    wall,
    span,
    shift,
    top,
    low,
    cantilever,
    posts,
    maxGap,
    overhang,
    rafters,
    middle: middle ? canopy.depth / 2 : null,
    free,
    gap,
    solar,
    sizing: { rafter, beam, post, brace, middleBeam, middlePost },
    blocked: spans,
    drift,
    snow,
    warnings,
  }
}

// Da li je profil jači od onog koji je uračunat u komplet nadstrešnice.
export function heavierThan(profile, name) {
  return Boolean(profile) && profile.name !== name
}

function heavier(a, b) {
  return POST_PROFILES.indexOf(a) > POST_PROFILES.indexOf(b)
}

function fmt(value) {
  return (Math.round(value * 10) / 10).toString().replace('.', ',')
}

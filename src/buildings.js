// Tipovi objekata. Konstrukcija i računica su iste, razlikuju se polazne mere i oprema.

export const DEFAULT_ELECTRIC = {
  enabled: false,
  phase: 'single',
  sockets: 4,
  lights: 2,
  fixture: 'batten',
  floods: 0,
  taskLights: false,
  distance: 15,
  charger: 'none',
  solar: 0,
}

export const ELECTRIC_LIMITS = {
  sockets: { min: 1, max: 30, step: 1 },
  lights: { min: 1, max: 30, step: 1 },
  floods: { min: 0, max: 8, step: 1 },
  distance: { min: 1, max: 100, step: 1 },
  solar: { min: 0, max: 30, step: 0.5 },
}

export const VENTILATION_OPTIONS = [
  { id: 'none', name: 'Bez', detail: 'Bez posebne ventilacije' },
  { id: 'grilles', name: 'Rešetke', detail: 'Prirodno provetravanje kroz zidne rešetke' },
  { id: 'fan', name: 'Ventilator', detail: 'Zidni ventilator, traži struju' },
]

export const DEFAULT_CANOPY = {
  enabled: false,
  wall: 'left',
  depth: 2.5,
  length: 5,
  closed: false,
  offset: 0,
  support: 'posts',
  spacing: 3,
  cover: 'roof',
  gutter: true,
  lights: 0,
  placement: 'wall',
  gap: 0.5,
  sides: 'none',
  solar: false,
}

export const CANOPY_LIMITS = {
  depth: { min: 1, max: 6, step: 0.1 },
  length: { min: 2, max: 20, step: 0.1 },
  spacing: { min: 2, max: 6, step: 0.5 },
  lights: { min: 0, max: 8, step: 1 },
  gap: { min: 0.3, max: 4, step: 0.1 },
}

export const CANOPY_PLACEMENTS = [
  { id: 'wall', name: 'Uz zid', detail: 'Jedna strana se kači na objekat' },
  { id: 'free', name: 'Slobodnostojeća', detail: 'Na četiri strane stubovi, ne dira objekat' },
]

// Bočne strane nadstrešnice (oba kraja): zaštita od kiše i vetra sa strane.
export const CANOPY_SIDES = [
  { id: 'none', name: 'Otvorene' },
  { id: 'sheet', name: 'Lim', detail: 'Kao zidovi objekta' },
  { id: 'clear', name: 'Polikarbonat', detail: 'Propušta svetlo' },
  { id: 'slats', name: 'Letvice', detail: 'Provetreno, zaklanja pogled' },
]

// Konzolna nadstrešnica (bez stubova) visi sa zida na kosnicima, pa ne može da bude duboka.
export const CANTILEVER_MAX_DEPTH = 1.5

export const CANOPY_SUPPORTS = [
  { id: 'posts', name: 'Na stubovima', detail: 'Spolja je drže stubovi' },
  { id: 'cantilever', name: 'Konzolna', detail: 'Bez stubova, do 1,5 m' },
]

export const CANOPY_COVERS = [
  { id: 'roof', name: 'Kao krov', detail: 'Isti pokrivač kao objekat' },
  { id: 'clear', name: 'Providna', detail: 'Svetlosna ploča, propušta dnevno svetlo' },
]

// Rasveta u objektu: vrsta svetiljke određuje svetlosni tok, pa i preporučen broj.
export const LIGHT_FIXTURES = [
  { id: 'batten', name: 'LED lampa', detail: 'Vodootporna, 1,2 m, oko 4.000 lm', lumen: 4000, priceId: 'el-light' },
  { id: 'panel', name: 'LED panel', detail: 'Ravan, za kancelariju i hobi, oko 3.600 lm', lumen: 3600, priceId: 'el-light-panel' },
  { id: 'highbay', name: 'Industrijska viseća', detail: 'Za visoke hale, oko 15.000 lm', lumen: 15000, priceId: 'el-highbay' },
]

// Potrebna osvetljenost po nameni (lux), okvirno po SRPS EN 12464-1.
const LUX_BY_TYPE = { garaza: 100, ostava: 100, radionica: 400, magacin: 200, hobi: 300 }

// Koliko svetiljki treba za namenu i površinu: osvetljenost × površina / (tok × 0,6 za gubitke).
export function recommendedLights(scene) {
  const fixture = LIGHT_FIXTURES.find((entry) => entry.id === scene.electric?.fixture) ?? LIGHT_FIXTURES[0]
  const lux = LUX_BY_TYPE[scene.buildingType] ?? 200
  const area = scene.dimensions.width * scene.dimensions.length
  const count = Math.ceil((lux * area) / (fixture.lumen * 0.6))
  return { count: Math.min(ELECTRIC_LIMITS.lights.max, Math.max(1, count)), lux }
}

// Do ove površine pravilnik nadstrešnicu izuzima od akta, uz uslove. Vidi Vodič za dozvole.
export const CANOPY_FREE_AREA = 20

export const CHARGER_OPTIONS = [
  { id: 'none', name: 'Bez punjača', detail: 'Bez posebnog voda' },
  { id: 'ready', name: 'Priprema', detail: 'Cev, kabl i osigurač za kasnije' },
  { id: 'charger', name: 'Punjač', detail: 'Zidni punjač sa ugradnjom' },
]

export const BUILDING_TYPES = [
  {
    id: 'garaza',
    name: 'Garaža',
    detail: 'Za jedno ili više vozila',
    sizes: [
      { id: 'jedno', name: 'Jedno vozilo', dimensions: { width: 3.5, length: 6, height: 2.5 } },
      { id: 'ostava', name: 'Vozilo i ostava', dimensions: { width: 4.5, length: 7, height: 2.6 } },
      { id: 'dva', name: 'Dva vozila', dimensions: { width: 6, length: 6.5, height: 2.6 } },
    ],
  },
  {
    id: 'ostava',
    name: 'Ostava',
    detail: 'Alat, bašta, zimnica',
    sizes: [
      { id: 'mala', name: 'Mala', dimensions: { width: 3, length: 4, height: 2.4 } },
      { id: 'srednja', name: 'Srednja', dimensions: { width: 4, length: 5, height: 2.4 } },
      { id: 'velika', name: 'Velika', dimensions: { width: 5, length: 6, height: 2.5 } },
    ],
  },
  {
    id: 'radionica',
    name: 'Radionica',
    detail: 'Mehaničari, bravari, hobi',
    electric: { enabled: true, phase: 'three', sockets: 8, lights: 6 },
    insulation: 'full',
    sizes: [
      { id: 'hobi', name: 'Hobi', dimensions: { width: 5, length: 7, height: 2.8 } },
      { id: 'servis', name: 'Servis, 2 mesta', dimensions: { width: 7, length: 9, height: 3.2 } },
      { id: 'veca', name: 'Veća radionica', dimensions: { width: 8, length: 12, height: 3.5 } },
    ],
  },
  {
    id: 'nadstresnica',
    name: 'Nadstrešnica',
    detail: 'Bez zidova, za auta',
    // Otvoren objekat: samo stubovi i krov. Zidovi, vrata, prozori i izolacija se ne crtaju i ne računaju.
    open: true,
    sizes: [
      { id: 'jedno', name: 'Jedno vozilo', dimensions: { width: 3.2, length: 5.5, height: 2.4 } },
      { id: 'dva', name: 'Dva vozila', dimensions: { width: 5.8, length: 5.5, height: 2.4 } },
      { id: 'tri', name: 'Tri vozila', dimensions: { width: 8.4, length: 5.5, height: 2.5 } },
    ],
  },
  {
    id: 'konzolna',
    name: 'Konzolna nadstrešnica',
    detail: 'Stubovi samo sa jedne strane',
    // Otvorena kao nadstrešnica, ali krov visi sa stubova uz kuću ili ogradu.
    open: true,
    sizes: [
      { id: 'jedno', name: 'Jedno vozilo', dimensions: { width: 3, length: 5.5, height: 2.4 } },
      { id: 'duga', name: 'Dva vozila u nizu', dimensions: { width: 3, length: 10, height: 2.4 } },
      { id: 'kombi', name: 'Kombi', dimensions: { width: 3.5, length: 6.5, height: 3 } },
    ],
  },
  {
    id: 'magacin',
    name: 'Magacin',
    detail: 'Roba i palete',
    electric: { enabled: true, sockets: 4, lights: 8 },
    sizes: [
      { id: 'mali', name: 'Mali', dimensions: { width: 6, length: 10, height: 3 } },
      { id: 'srednji', name: 'Srednji', dimensions: { width: 8, length: 12, height: 3.5 } },
      { id: 'veliki', name: 'Veliki', dimensions: { width: 10, length: 16, height: 4 } },
    ],
  },
]

export function buildingType(id) {
  return BUILDING_TYPES.find((entry) => entry.id === id) ?? BUILDING_TYPES[0]
}

// Objekat bez zidova (nadstrešnica za auta).
export function isOpenType(id) {
  return BUILDING_TYPES.some((entry) => entry.id === id && entry.open)
}

// Nadstrešnica ne može da bude duža od zida uz koji stoji.
export function canopySpan(canopy, dimensions) {
  const wall = canopy.wall === 'front' || canopy.wall === 'back' ? dimensions.width : dimensions.length
  return Math.min(canopy.length, wall)
}

// Pomak nadstrešnice duž zida u metrima: −1 je jedan kraj zida, 1 drugi.
export function canopyShift(canopy, dimensions) {
  const wall = canopy.wall === 'front' || canopy.wall === 'back' ? dimensions.width : dimensions.length
  return ((canopy.offset || 0) * (wall - canopySpan(canopy, dimensions))) / 2
}

export const UNIT_LIMITS = { min: 1, max: 6, step: 1 }

export function normalizeUnits(raw) {
  const number = Math.round(Number(raw))
  return Number.isFinite(number) ? Math.min(UNIT_LIMITS.max, Math.max(UNIT_LIMITS.min, number)) : 1
}

export function normalizeCanopy(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const limited = (key) => {
    const { min, max } = CANOPY_LIMITS[key]
    const number = Number(source[key] ?? DEFAULT_CANOPY[key])
    if (!Number.isFinite(number)) return DEFAULT_CANOPY[key]
    return Math.min(max, Math.max(min, Math.round(number * 10) / 10))
  }
  const canopy = {
    enabled: Boolean(source.enabled),
    wall: ['front', 'back', 'left', 'right'].includes(source.wall) ? source.wall : DEFAULT_CANOPY.wall,
    depth: limited('depth'),
    length: limited('length'),
    closed: Boolean(source.closed),
    offset: Math.min(1, Math.max(-1, Math.round((Number(source.offset) || 0) * 20) / 20)),
    support: CANOPY_SUPPORTS.some((entry) => entry.id === source.support) && !source.closed ? source.support : 'posts',
    spacing: Math.min(CANOPY_LIMITS.spacing.max, Math.max(CANOPY_LIMITS.spacing.min, Math.round((Number(source.spacing) || DEFAULT_CANOPY.spacing) * 2) / 2)),
    cover: CANOPY_COVERS.some((entry) => entry.id === source.cover) ? source.cover : 'roof',
    gutter: source.gutter === undefined ? DEFAULT_CANOPY.gutter : Boolean(source.gutter),
    lights: Math.min(CANOPY_LIMITS.lights.max, Math.max(0, Math.round(Number(source.lights) || 0))),
    placement: source.placement === 'free' ? 'free' : 'wall',
    gap: Math.min(CANOPY_LIMITS.gap.max, Math.max(CANOPY_LIMITS.gap.min, Math.round((Number(source.gap) || DEFAULT_CANOPY.gap) * 10) / 10)),
    sides: CANOPY_SIDES.some((entry) => entry.id === source.sides) ? source.sides : 'none',
    solar: Boolean(source.solar),
  }
  // Slobodnostojeća stoji na sopstvenim stubovima: nije aneks i nije konzola.
  if (canopy.placement === 'free') {
    canopy.closed = false
    canopy.support = 'posts'
  }
  if (canopy.support === 'cantilever') canopy.depth = Math.min(canopy.depth, CANTILEVER_MAX_DEPTH)
  return canopy
}

export function normalizeElectric(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const limited = (key) => {
    const { min, max, step } = ELECTRIC_LIMITS[key]
    const number = Number(source[key] ?? DEFAULT_ELECTRIC[key])
    if (!Number.isFinite(number)) return DEFAULT_ELECTRIC[key]
    return Math.min(max, Math.max(min, Math.round(number / step) * step))
  }
  return {
    enabled: Boolean(source.enabled),
    phase: source.phase === 'three' ? 'three' : 'single',
    sockets: limited('sockets'),
    lights: limited('lights'),
    fixture: LIGHT_FIXTURES.some((entry) => entry.id === source.fixture) ? source.fixture : 'batten',
    floods: limited('floods'),
    taskLights: Boolean(source.taskLights),
    distance: limited('distance'),
    charger: CHARGER_OPTIONS.some((entry) => entry.id === source.charger) ? source.charger : 'none',
    solar: limited('solar'),
  }
}

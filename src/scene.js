import { DEFAULT_DIMENSIONS, clampDimension } from './config'
import { DEFAULT_MATERIALS, DOOR_MATERIALS, FLOOR_FINISHES, FRAME_COLORS, INSULATION_OPTIONS, resolveMaterials } from './materials'
import { CAR_COLORS, CAR_PRESETS, FURNITURE_TYPES, WINDOW_TYPES, WALL_IDS, clampCar, clampDoor, clampFurniture, clampPedestrian, clampWindow, defaultDoorSize } from './layout'
import { initialRoof, normalizeRoof } from './roof'
import { normalizeRooms } from './rooms'
import { BUILDING_TYPES, DEFAULT_CANOPY, isOpenType, DEFAULT_ELECTRIC, VENTILATION_OPTIONS, normalizeCanopy, normalizeElectric, normalizeUnits } from './buildings'
import { DEFAULT_SITE, normalizeSite } from './site'
import { DEFAULT_SKYLIGHTS, normalizeSkylights } from './skylights'
import { DEFAULT_STRUCTURE, normalizeStructure } from './systems'
import { DEFAULT_LEVEL, normalizeLevel } from './levels'
import { EXTRA_DOOR_STYLES, MAX_EXTRA_DOORS } from './doors'

const DOOR_STYLES = ['none', 'opening', 'sectional', 'tilt', 'single', 'double', 'sliding', 'roller']
// Stilovi bez krila: nema materijala vrata, motora ni otvorenosti.
const LEAFLESS = ['none', 'opening']

const sizedDoor = defaultDoorSize(DEFAULT_DIMENSIONS)

export const initialScene = {
  dimensions: DEFAULT_DIMENSIONS,
  wallMaterialId: DEFAULT_MATERIALS.wall,
  roofMaterialId: DEFAULT_MATERIALS.roof,
  doorMaterialId: DEFAULT_MATERIALS.door,
  wallColor: null,
  roofColor: null,
  doorColor: null,
  windows: [],
  furniture: [],
  door: { style: 'sectional', wicket: false, open: 0.35, wall: 'front', along: 0, motor: false, ...sizedDoor },
  gutters: true,
  floor: 'beton',
  insulation: 'none',
  pedestrianDoors: [],
  roof: initialRoof,
  car: null,
  buildingType: 'garaza',
  electric: DEFAULT_ELECTRIC,
  offers: {},
  ventilation: 'none',
  canopy: DEFAULT_CANOPY,
  rooms: [],
  site: DEFAULT_SITE,
  skylights: DEFAULT_SKYLIGHTS,
  units: 1,
  structure: DEFAULT_STRUCTURE,
  level: DEFAULT_LEVEL,
}

export function scenesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function highestSerial(scene) {
  let max = 0
  for (const item of [...scene.windows, ...scene.furniture, ...(scene.pedestrianDoors || []), ...(scene.rooms || [])]) {
    const match = /-(\d+)$/.exec(String(item.id ?? ''))
    if (match) max = Math.max(max, Number(match[1]))
  }
  return max
}

export function normalizeScene(raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const dimensions = {
    width: clampDimension('width', source.dimensions?.width ?? DEFAULT_DIMENSIONS.width),
    length: clampDimension('length', source.dimensions?.length ?? DEFAULT_DIMENSIONS.length),
    height: clampDimension('height', source.dimensions?.height ?? DEFAULT_DIMENSIONS.height),
  }
  const materials = resolveMaterials(source)
  const windows = uniqueItems(Array.isArray(source.windows) ? source.windows : [], 'window').map((item) =>
    clampWindow(
      {
        id: item.id,
        type: WINDOW_TYPES.some((entry) => entry.id === item.type) ? item.type : WINDOW_TYPES[0].id,
        wall: WALL_IDS.includes(item.wall) ? item.wall : 'back',
        along: item.along,
        sill: item.sill,
        width: item.width,
        height: item.height,
        frame: FRAME_COLORS.some((entry) => entry.id === item.frame) ? item.frame : 'bela',
        bars: Boolean(item.bars),
      },
      dimensions,
    ),
  )
  const furniture = uniqueItems(Array.isArray(source.furniture) ? source.furniture : [], 'furniture').map((item) =>
    clampFurniture(
      {
        id: item.id,
        type: FURNITURE_TYPES.some((entry) => entry.id === item.type) ? item.type : FURNITURE_TYPES[0].id,
        x: item.x,
        z: item.z,
        rotation: item.rotation,
        width: item.width,
        depth: item.depth,
        height: item.height,
      },
      dimensions,
    ),
  )
  const style = DOOR_STYLES.includes(source.door?.style) ? source.door.style : initialScene.door.style
  const open = clampUnit(source.door?.open, initialScene.door.open)
  const fallback = defaultDoorSize(dimensions)
  const door = clampDoor(
    {
      style,
      wicket: Boolean(source.door?.wicket) && (style === 'single' || style === 'double'),
      open,
      wall: source.door?.wall,
      along: source.door?.along ?? 0,
      width: source.door?.width ?? fallback.width,
      height: source.door?.height ?? fallback.height,
      motor: Boolean(source.door?.motor) && !LEAFLESS.includes(style),
    },
    dimensions,
  )
  // Materijal vrata mora da odgovara tipu (npr. rolo lamele samo na rolo vratima).
  const doorSpec = DOOR_MATERIALS.find((entry) => entry.id === materials.doorMaterialId)
  if (!LEAFLESS.includes(style) && doorSpec && !doorSpec.styles.includes(style)) {
    materials.doorMaterialId = DOOR_MATERIALS.find((entry) => entry.styles.includes(style))?.id ?? materials.doorMaterialId
  }
  const roof = normalizeRoof(source.roof)
  const car =
    source.car && typeof source.car === 'object'
      ? clampCar(
          {
            length: source.car.length,
            width: source.car.width,
            height: source.car.height,
            elevation: source.car.elevation,
            x: source.car.x,
            z: source.car.z,
            rotation: source.car.rotation,
            kind: CAR_PRESETS.some((entry) => entry.id === source.car.kind) ? source.car.kind : 'sedan',
            color: CAR_COLORS.includes(source.car.color) ? source.car.color : CAR_COLORS[0],
          },
          dimensions,
        )
      : null

  const extraDoors = uniqueItems(Array.isArray(source.extraDoors) ? source.extraDoors : [], 'vrata')
    .slice(0, MAX_EXTRA_DOORS)
    .map((item) => {
      const extraStyle = EXTRA_DOOR_STYLES.includes(item.style) ? item.style : 'double'
      return clampDoor(
        {
          id: item.id,
          style: extraStyle,
          wall: item.wall,
          along: item.along ?? 0,
          width: item.width ?? fallback.width,
          height: item.height ?? fallback.height,
          motor: Boolean(item.motor) && extraStyle !== 'opening',
        },
        dimensions,
      )
    })

  const pedestrianDoors = uniqueItems(Array.isArray(source.pedestrianDoors) ? source.pedestrianDoors : [], 'pesacka').map(
    (item) =>
      clampPedestrian(
        {
          id: item.id,
          wall: item.wall,
          along: item.along,
          width: item.width ?? 0.9,
          height: item.height ?? 2.05,
          glass: Boolean(item.glass),
        },
        dimensions,
        door,
      ),
  )

  const result = {
    dimensions,
    ...materials,
    windows,
    furniture,
    door,
    extraDoors,
    gutters: source.gutters !== false,
    floor: FLOOR_FINISHES.some((entry) => entry.id === source.floor) ? source.floor : 'beton',
    insulation: INSULATION_OPTIONS.some((entry) => entry.id === source.insulation) ? source.insulation : 'none',
    pedestrianDoors,
    roof,
    car,
    buildingType: BUILDING_TYPES.some((entry) => entry.id === source.buildingType) ? source.buildingType : 'garaza',
    electric: normalizeElectric(source.electric),
    offers: cleanOffers(source.offers),
    ventilation: VENTILATION_OPTIONS.some((entry) => entry.id === source.ventilation) ? source.ventilation : 'none',
    canopy: normalizeCanopy(source.canopy),
    rooms: normalizeRooms(source.rooms, dimensions),
    site: normalizeSite(source.site),
    skylights: normalizeSkylights(source.skylights),
    units: normalizeUnits(source.units),
    structure: normalizeStructure(source.structure),
    level: normalizeLevel(source.level),
    // Odgovori iz čarobnjaka; polje postoji samo kad ih ima, da prazne scene ostanu iste.
    ...briefOf(source.brief),
  }
  return isOpenType(result.buildingType) ? openScene(result) : result
}

// Nadstrešnica nema zidove: bez vrata, prozora, pešačkih vrata, prostorija i izolacije.
function openScene(scene) {
  return {
    ...scene,
    // Sleme uzduž, da i krov na dve vode naleže na bočne strane, a ne na otvoren ulaz.
    // Konzola ima krov na jednu vodu, sa padom ka stubovima.
    roof: scene.buildingType === 'konzolna' ? { ...scene.roof, kind: 'mono', fall: 'left', truss: false } : scene.roof.kind === 'duo' ? { ...scene.roof, ridge: 'length' } : scene.roof,
    door: { ...scene.door, style: 'none', motor: false, wicket: false },
    extraDoors: [],
    windows: [],
    pedestrianDoors: [],
    rooms: [],
    insulation: 'none',
    ventilation: 'none',
  }
}

function cleanOffers(raw) {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(Object.entries(raw).filter(([, id]) => typeof id === 'string' && id))
}

function uniqueItems(items, prefix) {
  const seen = new Set()
  return items.filter((item) => item && typeof item === 'object').map((item, index) => {
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `${prefix}-${index + 1}`
    while (seen.has(id)) id = `${id}-${index + 1}`
    seen.add(id)
    return { ...item, id }
  })
}

function clampUnit(value, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(1, Math.max(0, Math.round(number * 100) / 100))
}

// Odgovori kupca iz čarobnjaka (pitanje i odgovor), za majstora uz upit.
export const BRIEF_LIMIT = 40

function briefOf(raw) {
  if (!Array.isArray(raw)) return {}
  const seen = new Set()
  const brief = []
  for (const entry of raw) {
    const id = String(entry?.id ?? '').slice(0, 40)
    const short = String(entry?.short ?? '').slice(0, 60)
    const label = String(entry?.label ?? '').slice(0, 120)
    if (!id || !short || !label || seen.has(id)) continue
    seen.add(id)
    brief.push({ id, short, label })
    if (brief.length >= BRIEF_LIMIT) break
  }
  return brief.length > 0 ? { brief } : {}
}

// Tekst za poruku majstoru: „Krov: Na dve vode; Zima: …”.
export function briefText(scene) {
  if (!scene?.brief?.length) return ''
  return `Odgovori iz čarobnjaka: ${scene.brief.map((entry) => `${entry.short}: ${entry.label}`).join('; ')}.`
}

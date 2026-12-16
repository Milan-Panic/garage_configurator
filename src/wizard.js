// Vođeno pravljenje objekta u četiri nivoa. Svaki nivo ima više pitanja od
// prethodnog, a posle svakog kupac može da otvori objekat ili da nastavi.
// Pitanje radi nad „nacrtom": { purpose, modelId, scene }. Opcija vraća novi nacrt.
import { modelById } from './catalog'
import { normalizeScene } from './scene'
import { PLACES } from './site'
import { SERVICE_LEVELS } from './levels'
import { systemOf } from './systems'
import { isOpenType } from './buildings'

export const PURPOSES = [
  { id: 'auto', name: 'Auto ili kombi' },
  { id: 'carport', name: 'Auto pod nadstrešnicu' },
  { id: 'terasa', name: 'Terasu ili ulaz' },
  { id: 'alat', name: 'Alat, bicikle, baštu' },
  { id: 'radionica', name: 'Radionicu ili hobi' },
  { id: 'servis', name: 'Auto-servis' },
  { id: 'roba', name: 'Robu ili palete' },
  { id: 'masine', name: 'Traktor i mašine' },
  { id: 'druzenje', name: 'Teretanu ili druženje' },
  { id: 'posao', name: 'Kancelariju ili lokal' },
]

const DETAILS = {
  carport: { question: 'Kakva nadstrešnica?', options: [['carport-jedno-auto', 'Za jedno auto'], ['carport-dva-auta', 'Za dva auta'], ['carport-solar', 'Sa solarnim panelima i punjačem'], ['konzolna-jedno-auto', 'Stubovi samo sa jedne strane'], ['carport-dvovodni', 'Na dve vode, kao kuća'], ['carport-kamper', 'Visoka, za kamper ili kombi']] },
  auto: { question: 'Koliko vozila?', options: [['garaza-jedan-auto', 'Jedno'], ['garaza-dva-auta', 'Dva'], ['garaza-i-nadstresnica', 'Jedno u garaži, jedno pod nadstrešnicom'], ['garaza-kombi', 'Kombi ili kamper'], ['garaza-motori', 'Motor i bicikli']] },
  alat: { question: 'Koliko prostora treba?', options: [['ostava-alat', 'Malo, za alat i kosilicu'], ['ostava-bicikli', 'Za bicikle, gume i kutije'], ['ostava-zimnica', 'Za zimnicu i zamrzivač'], ['drvarnica', 'Za drva']] },
  radionica: { question: 'Kakva radionica?', options: [['hobi-radionica', 'Hobi, za vikend'], ['garaza-radionica', 'Garaža i radionica zajedno'], ['stolarska-radionica', 'Stolarska'], ['bravarska-radionica', 'Bravarska'], ['atelje', 'Atelje ili hobi soba']] },
  servis: { question: 'Koliko mesta za auta?', options: [['servis-jedno-mesto', 'Jedno'], ['servis-dva-mesta', 'Dva'], ['vulkanizer', 'Vulkanizer']] },
  roba: { question: 'Koliko robe?', options: [['mali-magacin', 'Do 60 m²'], ['magacin-8x12', 'Oko 100 m²'], ['magacin-materijal', 'Oko 160 m²'], ['hala-12x20', 'Hala, 240 m²']] },
  terasa: { question: 'Kakva nadstrešnica za terasu?', options: [['terasa-slobodna', 'Na četiri stuba'], ['terasa-konzolna', 'Stubovi samo uz kuću']] },
  masine: { question: 'Šta smeštaš?', options: [['hangar-otvoreni', 'Otvoren hangar za mašine'], ['supa-mehanizacija', 'Zatvorena šupa za traktor'], ['nadstresnica-seno', 'Nadstrešnica za seno i drva'], ['skladiste-seno', 'Seno i alat, zatvoreno'], ['hladnjaca', 'Voće i povrće']] },
  druzenje: { question: 'Za šta tačno?', options: [['kucna-teretana', 'Teretana'], ['bilijar-soba', 'Bilijar i utakmice'], ['letnja-kuhinja', 'Slave i roštilj'], ['stoni-tenis', 'Stoni tenis i igra']] },
  posao: { question: 'Šta tačno?', options: [['kancelarija-gradiliste', 'Kancelarija na placu'], ['lokal-kiosk', 'Mali lokal']] },
}

const LEAFLESS = ['none', 'opening']
// Nadstrešnica nema zidove, pa pitanja o zidovima, vratima i prozorima preskače.
const open = (draft) => isOpenType(draft.scene.buildingType) || bareFrame(draft)
// Samo konstrukcija: pitanja o oblozi, vratima i opremi se ne postavljaju.
const bareFrame = (draft) => draft.scene.structure?.frameOnly === true

// Pomoćnici: menjaju scenu i vraćaju nacrt sa normalizovanom scenom.
const edit = (fn) => (draft) => ({ ...draft, scene: normalizeScene(fn(draft.scene)) })
const keep = { id: 'keep', label: 'Kao u predlogu', hint: 'Ništa ne menjam', apply: (draft) => draft, keep: true }
const powered = (scene, patch = {}) => ({ ...scene, electric: { ...scene.electric, enabled: true, ...patch } })
const round = (value) => Math.round(value * 10) / 10
const fmt = (value) => value.toFixed(1).replace('.', ',')

function scaled(scene, factor) {
  const { width, length } = scene.dimensions
  return { ...scene, dimensions: { ...scene.dimensions, width: round(width * factor), length: round(length * factor) } }
}

function sizeOption(id, label, factor) {
  return {
    id,
    label,
    hint: (draft) => {
      const { width, length } = scaled(draft.scene, factor).dimensions
      return `${fmt(width)} × ${fmt(length)} m`
    },
    apply: edit((scene) => scaled(scene, factor)),
  }
}

function wallOption(id, label, hint, materialId) {
  return { id, label, hint, apply: edit((scene) => ({ ...scene, wallMaterialId: materialId, wallColor: null })), is: (scene) => scene.wallMaterialId === materialId }
}

function colorOption(id, label, ral, swatch) {
  return { id, label, swatch, apply: edit((scene) => ({ ...scene, wallColor: ral, roofColor: ral })), is: (scene) => scene.wallColor === ral }
}

function doorOption(id, label, hint, style) {
  return { id, label, hint, apply: edit((scene) => ({ ...scene, door: { ...scene.door, style } })), is: (scene) => scene.door.style === style }
}

function windowsFor(kind, scene) {
  const top = Math.max(1, scene.dimensions.height - 0.7)
  if (kind === 'none') return []
  if (kind === 'one') return [{ id: 'window-1', type: 'double', wall: 'left', along: 0, sill: 0.95, width: 1.4, height: 1.15, frame: 'bela' }]
  if (kind === 'two') {
    return [
      { id: 'window-1', type: 'double', wall: 'left', along: 0, sill: 0.95, width: 1.4, height: 1.15, frame: 'bela' },
      { id: 'window-2', type: 'double', wall: 'right', along: 0, sill: 0.95, width: 1.4, height: 1.15, frame: 'bela' },
    ]
  }
  return [
    { id: 'window-1', type: 'strip', wall: 'left', along: 0, sill: top, width: Math.min(4, scene.dimensions.length - 1), height: 0.45, frame: 'antracit' },
    { id: 'window-2', type: 'strip', wall: 'right', along: 0, sill: top, width: Math.min(4, scene.dimensions.length - 1), height: 0.45, frame: 'antracit' },
  ]
}

function placeOption(id, label, hint, placeId) {
  const place = PLACES.find((entry) => entry.id === placeId)
  return {
    id,
    label,
    hint,
    apply: edit((scene) => ({ ...scene, site: { ...scene.site, place: place.id, altitude: place.altitude } })),
    is: (scene) => scene.site?.place === placeId,
  }
}

// Prvi nivo: od namene do gotovog objekta sa merom, izgledom i strujom.
const BASICS = [
  {
    id: 'purpose',
    short: 'Namena',
    title: 'Šta želiš da smestiš?',
    options: () =>
      PURPOSES.map((entry) => ({
        id: entry.id,
        label: entry.name,
        apply: (draft) => (draft.purpose === entry.id ? draft : { purpose: entry.id, modelId: null, scene: null }),
        is: (_, draft) => draft.purpose === entry.id,
      })),
  },
  {
    id: 'model',
    short: 'Objekat',
    title: (draft) => DETAILS[draft.purpose].question,
    help: 'Polazimo od gotovog modela, a sledeća pitanja ga prilagođavaju tebi.',
    options: (draft) =>
      DETAILS[draft.purpose].options.map(([id, label]) => ({
        id,
        label,
        apply: (current) => ({ ...current, modelId: id, scene: modelById(id)?.scene ?? null }),
        is: (_, current) => current.modelId === id,
      })),
  },
  {
    id: 'size',
    short: 'Veličina',
    title: 'Koliko prostora ti treba?',
    help: 'Uzmi malo više nego što misliš. Objekat se uvek napuni brže nego što se očekuje.',
    options: () => [sizeOption('smaller', 'Malo manje', 0.85), { ...keep, label: 'Kao u predlogu', hint: (draft) => `${fmt(draft.scene.dimensions.width)} × ${fmt(draft.scene.dimensions.length)} m` }, sizeOption('bigger', 'Malo veće', 1.15), sizeOption('biggest', 'Mnogo veće', 1.35)],
  },
  {
    id: 'scope',
    short: 'Šta kupuješ',
    title: 'Treba ti ceo objekat ili samo konstrukcija?',
    help: 'Mnogi kupuju samo čelični kostur sa montažom, a lim ili panele postave sami. Tada preskačemo pitanja o limu, vratima i opremi.',
    options: () => [
      { id: 'whole', label: 'Ceo objekat', hint: 'Konstrukcija, lim ili paneli, vrata', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, frameOnly: false } })), is: (scene) => !scene.structure.frameOnly },
      { id: 'frame', label: 'Samo konstrukcija', hint: 'Stubovi, blinderi, rešetke i rožnjače', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, frameOnly: true } })), is: (scene) => scene.structure.frameOnly === true },
    ],
  },
  {
    id: 'look',
    short: 'Izgled',
    skip: open,
    title: 'Kakav izgled zidova voliš?',
    help: 'Paneli imaju izolaciju u sebi, pa je unutra toplije leti i zimi.',
    options: () => [
      wallOption('sheet', 'Klasičan lim', 'Najpovoljnije, kao većina garaža', 'trapez-t18-antracit'),
      wallOption('panel', 'Ravni paneli, moderno', 'Skriven spoj, sa izolacijom', 'fasadni-panel-grafit'),
      wallOption('wood', 'Lim koji liči na drvo', 'Lepo uz kuću i baštu', 'trapez-drvo-hrast'),
      keep,
    ],
  },
  {
    id: 'power',
    skip: bareFrame,
    short: 'Struja',
    title: 'Treba li struja, svetlo i utičnice?',
    options: () => [
      { id: 'yes', label: 'Da', hint: 'Svetlo, utičnice i razvodna tabla', apply: edit((scene) => powered(scene)), is: (scene) => scene.electric.enabled },
      { id: 'no', label: 'Ne, bez struje', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, enabled: false, charger: 'none', solar: 0, floods: 0 } })), is: (scene) => !scene.electric.enabled },
    ],
  },
]

// Drugi nivo: kako se objekat koristi svaki dan.
const COMFORT = [
  {
    id: 'winter',
    short: 'Zima',
    skip: open,
    title: 'Da li ćeš boraviti unutra zimi?',
    help: 'Izolacija čuva toplotu i sprečava kondenz, da sa lima ne kaplje na auto i alat.',
    options: () => [
      { id: 'none', label: 'Ne, samo stvari', hint: 'Bez izolacije', apply: edit((scene) => ({ ...scene, insulation: 'none' })), is: (scene) => scene.insulation === 'none' },
      { id: 'walls', label: 'Ponekad, da ne bude ledeno', hint: 'Izolovani zidovi', apply: edit((scene) => ({ ...scene, insulation: 'walls' })), is: (scene) => scene.insulation === 'walls' },
      { id: 'full', label: 'Da, radim unutra i grejem', hint: 'Izolovani zidovi i krov', apply: edit((scene) => ({ ...scene, insulation: 'full' })), is: (scene) => scene.insulation === 'full' },
    ],
  },
  {
    id: 'roof',
    skip: bareFrame,
    short: 'Krov',
    title: 'Kakav krov?',
    options: () => [
      { id: 'mono', label: 'Jednovodni', hint: 'Na jednu vodu: moderan, voda ide nazad', apply: edit((scene) => ({ ...scene, roof: { ...scene.roof, kind: 'mono', pitch: 6, fall: 'back' } })), is: (scene) => scene.roof.kind === 'mono' },
      { id: 'duo', label: 'Dvovodni', hint: 'Na dve vode, kao kuća: sneg lakše klizi', apply: edit((scene) => ({ ...scene, roof: { ...scene.roof, kind: 'duo', pitch: 18, ridge: 'length' } })), is: (scene) => scene.roof.kind === 'duo' },
      { id: 'flat', label: 'Skoro ravan', hint: 'Najniži objekat', apply: edit((scene) => ({ ...scene, roof: { ...scene.roof, kind: 'flat' } })), is: (scene) => scene.roof.kind === 'flat' },
    ],
  },
  {
    id: 'color',
    skip: bareFrame,
    short: 'Boja',
    title: 'Koja boja?',
    help: 'Zidovi i krov dobijaju istu boju. Posle možeš da ih menjaš posebno.',
    options: () => [
      colorOption('anthracite', 'Antracit siva', '7016', '#383e42'),
      colorOption('white', 'Svetla, skoro bela', '9002', '#e3e4dc'),
      colorOption('brown', 'Čokolada braon', '8017', '#45322e'),
      colorOption('green', 'Tamno zelena', '6005', '#1f4a3a'),
      { ...keep, id: 'keep-color' },
    ],
  },
  {
    id: 'door',
    short: 'Vrata',
    title: 'Kakva velika vrata?',
    skip: (draft) => bareFrame(draft) || LEAFLESS.includes(draft.scene.door.style),
    options: () => [
      doorOption('sectional', 'Podižu se pod plafon', 'Sekcijska, najčešća za garaže', 'sectional'),
      doorOption('roller', 'Namotavaju se gore', 'Rolo, ne zauzimaju plafon', 'roller'),
      doorOption('double', 'Otvaraju se kao krila', 'Dvokrilna, najpovoljnija', 'double'),
      doorOption('tilt', 'Jedno krilo se podiže', 'Kipna', 'tilt'),
    ],
  },
  {
    id: 'motor',
    short: 'Motor',
    title: 'Otvaraš vrata daljinskim?',
    skip: (draft) => bareFrame(draft) || LEAFLESS.includes(draft.scene.door.style),
    options: () => [
      { id: 'yes', label: 'Da, sa motorom', hint: 'Daljinski i dugme na zidu', apply: edit((scene) => ({ ...scene, door: { ...scene.door, motor: true } })), is: (scene) => scene.door.motor },
      { id: 'no', label: 'Ne, ručno', apply: edit((scene) => ({ ...scene, door: { ...scene.door, motor: false } })), is: (scene) => !scene.door.motor },
    ],
  },
  {
    id: 'light',
    short: 'Prozori',
    skip: open,
    title: 'Koliko dnevnog svetla?',
    options: () => [
      { id: 'none', label: 'Bez prozora', hint: 'Najsigurnije za alat', apply: edit((scene) => ({ ...scene, windows: windowsFor('none', scene) })), is: (scene) => scene.windows.length === 0 },
      { id: 'one', label: 'Jedan prozor sa strane', apply: edit((scene) => ({ ...scene, windows: windowsFor('one', scene) })) },
      { id: 'two', label: 'Prozor sa obe strane', apply: edit((scene) => ({ ...scene, windows: windowsFor('two', scene) })) },
      { id: 'strip', label: 'Traka svetla ispod krova', hint: 'Svetlo, a ne vidi se unutra', apply: edit((scene) => ({ ...scene, windows: windowsFor('strip', scene) })) },
      { ...keep, id: 'keep-light' },
    ],
  },
]

// Treći nivo: dodaci koji prave razliku u svakodnevnom korišćenju.
const EXTRAS = [
  {
    id: 'walkin',
    short: 'Ulaz',
    skip: open,
    title: 'Treba li mala vrata za ljude?',
    help: 'Da ne dižeš velika vrata svaki put kad uzimaš alat.',
    options: () => [
      {
        id: 'yes',
        label: 'Da, pored velikih vrata',
        apply: edit((scene) => ({ ...scene, pedestrianDoors: scene.pedestrianDoors.length > 0 ? scene.pedestrianDoors : [{ id: 'pesacka-1', wall: 'right', along: 0, width: 0.9, height: 2.05 }] })),
        is: (scene) => scene.pedestrianDoors.length > 0,
      },
      { id: 'no', label: 'Ne treba', apply: edit((scene) => ({ ...scene, pedestrianDoors: [] })), is: (scene) => scene.pedestrianDoors.length === 0 },
    ],
  },
  {
    id: 'canopy',
    short: 'Nadstrešnica',
    skip: open,
    title: 'Nadstrešnica uz objekat?',
    options: () => [
      { id: 'none', label: 'Ne treba', apply: edit((scene) => ({ ...scene, canopy: { ...scene.canopy, enabled: false } })), is: (scene) => !scene.canopy.enabled },
      {
        id: 'side',
        label: 'Sa strane, za još jedno auto',
        hint: 'Na stubovima, uz bočni zid',
        apply: edit((scene) => ({ ...scene, canopy: { ...scene.canopy, enabled: true, placement: 'wall', support: 'posts', wall: 'left', depth: 3, length: scene.dimensions.length, solar: false } })),
      },
      {
        id: 'front',
        label: 'Iznad ulaza',
        hint: 'Kratka, bez stubova',
        apply: edit((scene) => ({ ...scene, canopy: { ...scene.canopy, enabled: true, placement: 'wall', support: 'cantilever', wall: 'front', depth: 1.2, length: Math.min(4, scene.dimensions.width), solar: false } })),
      },
      {
        id: 'solar',
        label: 'Posebna, sa solarnim panelima',
        hint: 'Sunce puni kuću ili auto',
        apply: edit((scene) => powered({ ...scene, canopy: { ...scene.canopy, enabled: true, placement: 'free', support: 'posts', wall: 'right', gap: 0.6, depth: 3, length: 5.5, solar: true } })),
        is: (scene) => scene.canopy.enabled && scene.canopy.solar,
      },
    ],
  },
  {
    id: 'gutters',
    skip: bareFrame,
    short: 'Oluci',
    title: 'Oluci sa krova?',
    help: 'Bez oluka voda pada uz zid i kvasi tlo oko objekta.',
    options: () => [
      { id: 'yes', label: 'Da, sa olucima', apply: edit((scene) => ({ ...scene, gutters: true })), is: (scene) => scene.gutters !== false },
      { id: 'no', label: 'Ne', apply: edit((scene) => ({ ...scene, gutters: false })), is: (scene) => scene.gutters === false },
    ],
  },
  {
    id: 'air',
    short: 'Provetravanje',
    skip: open,
    title: 'Kako da se provetrava?',
    help: 'Auspuh, farba i vlaga traže promaju.',
    options: () => [
      { id: 'none', label: 'Ne treba', apply: edit((scene) => ({ ...scene, ventilation: 'none' })), is: (scene) => scene.ventilation === 'none' },
      { id: 'grilles', label: 'Rešetke u zidu', hint: 'Prirodno, bez struje', apply: edit((scene) => ({ ...scene, ventilation: 'grilles' })), is: (scene) => scene.ventilation === 'grilles' },
      { id: 'fan', label: 'Ventilator', hint: 'Za radionicu i farbanje', apply: edit((scene) => powered({ ...scene, ventilation: 'fan' })), is: (scene) => scene.ventilation === 'fan' },
    ],
  },
  {
    id: 'floor',
    skip: bareFrame,
    short: 'Pod',
    title: 'Kakav pod unutra?',
    options: () => [
      { id: 'beton', label: 'Gletovan beton', hint: 'Najpovoljnije', apply: edit((scene) => ({ ...scene, floor: 'beton' })), is: (scene) => scene.floor === 'beton' },
      { id: 'epoxy', label: 'Epoksi premaz', hint: 'Ne upija ulje, lako se pere', apply: edit((scene) => ({ ...scene, floor: 'epoksi-siva' })), is: (scene) => scene.floor === 'epoksi-siva' },
      { id: 'rubber', label: 'Gumene ploče', hint: 'Za teretanu i igru', apply: edit((scene) => ({ ...scene, floor: 'gumene-ploce' })), is: (scene) => scene.floor === 'gumene-ploce' },
      { id: 'tiles', label: 'Keramika', hint: 'Za lokal i kuhinju', apply: edit((scene) => ({ ...scene, floor: 'keramika' })), is: (scene) => scene.floor === 'keramika' },
    ],
  },
  {
    id: 'charger',
    skip: bareFrame,
    short: 'Punjač',
    title: 'Punjač za električni auto?',
    options: () => [
      { id: 'none', label: 'Ne treba', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, charger: 'none' } })), is: (scene) => scene.electric.charger === 'none' },
      { id: 'ready', label: 'Samo priprema za kasnije', hint: 'Kabl i osigurač, punjač kad kupiš auto', apply: edit((scene) => powered(scene, { charger: 'ready' })), is: (scene) => scene.electric.charger === 'ready' },
      { id: 'charger', label: 'Da, punjač na zidu', apply: edit((scene) => powered(scene, { charger: 'charger' })), is: (scene) => scene.electric.charger === 'charger' },
    ],
  },
  {
    id: 'floods',
    skip: bareFrame,
    short: 'Svetlo spolja',
    title: 'Svetlo ispred objekta?',
    help: 'Reflektor sa senzorom pokreta osvetli dvorište kad priđeš.',
    options: () => [
      { id: '0', label: 'Ne treba', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, floods: 0 } })), is: (scene) => !scene.electric.enabled || !scene.electric.floods },
      { id: '1', label: 'Jedan reflektor', hint: 'Iznad vrata', apply: edit((scene) => powered(scene, { floods: 1 })), is: (scene) => scene.electric.enabled && scene.electric.floods === 1 },
      { id: '2', label: 'Dva ili više', hint: 'Ispred i sa strane', apply: edit((scene) => powered(scene, { floods: Math.max(2, scene.electric.floods) })), is: (scene) => scene.electric.enabled && scene.electric.floods >= 2 },
    ],
  },
]

// Četvrti nivo: ono što majstor i firma pitaju pre ponude.
const OFFER = [
  {
    id: 'place',
    short: 'Mesto',
    title: 'Gde gradiš?',
    help: 'Od mesta zavisi koliko snega krov treba da izdrži.',
    options: () => [
      placeOption('belgrade', 'Beograd i okolina', 'Ravnica, uobičajen sneg', 'beograd'),
      placeOption('vojvodina', 'Vojvodina', 'Novi Sad, Subotica, Pančevo', 'novi-sad'),
      placeOption('central', 'Centralna Srbija', 'Kragujevac, Čačak, Kraljevo', 'kragujevac'),
      placeOption('east', 'Jug i istok', 'Niš, Zaječar, Leskovac', 'zajecar'),
      placeOption('mountain', 'Planina, preko 700 m', 'Zlatibor i slično, više snega', 'zlatibor'),
    ],
  },
  {
    id: 'wind',
    short: 'Vetar',
    title: 'Koliko je mesto izloženo vetru?',
    options: () => [
      { id: 'open', label: 'Uobičajeno', hint: 'Naselje, kuće okolo', apply: edit((scene) => ({ ...scene, site: { ...scene.site, wind: 'open' } })), is: (scene) => scene.site.wind === 'open' },
      { id: 'exposed', label: 'Jako, na otvorenom', hint: 'Brdo, njiva, košava. Zidovi dobijaju krst (X).', apply: edit((scene) => ({ ...scene, site: { ...scene.site, wind: 'exposed' }, structure: { ...scene.structure, bracing: 'cross' } })), is: (scene) => scene.site.wind === 'exposed' },
    ],
  },
  {
    id: 'base',
    short: 'Temelj',
    title: 'Na čemu da stoji objekat?',
    help: 'Ploča daje ravan pod. Donji ram je jeftiniji jer nema ploče, a objekat posle može da se premesti.',
    options: () => [
      { id: 'slab', label: 'Na ploči koju već imam', hint: 'Ili je radim sam. Ploča nije u ceni', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, base: 'slab', slabPriced: false } })), is: (scene) => scene.structure.base !== 'frame' && !scene.structure.slabPriced },
      { id: 'slab-priced', label: 'Na novoj betonskoj ploči', hint: 'Ploča ulazi u cenu', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, base: 'slab', slabPriced: true } })), is: (scene) => scene.structure.base !== 'frame' && scene.structure.slabPriced === true },
      { id: 'frame', label: 'Na čeličnom ramu i stopama', hint: 'Bez ploče, može da se premesti', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, base: 'frame' } })), is: (scene) => scene.structure.base === 'frame' },
    ],
  },
  {
    id: 'phase',
    short: 'Jačina struje',
    title: 'Koje mašine priključuješ?',
    skip: (draft) => bareFrame(draft) || !draft.scene.electric.enabled,
    options: () => [
      { id: 'single', label: 'Obične, kao u kući', hint: 'Jednofazna struja', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, phase: 'single' } })), is: (scene) => scene.electric.phase !== 'three' },
      { id: 'three', label: 'Jake mašine, kompresor, dizalica', hint: 'Trofazna struja', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, phase: 'three' } })), is: (scene) => scene.electric.phase === 'three' },
    ],
  },
  {
    id: 'solar',
    skip: bareFrame,
    short: 'Solar na krovu',
    title: 'Solarni paneli na krovu?',
    options: () => [
      { id: '0', label: 'Ne', apply: edit((scene) => ({ ...scene, electric: { ...scene.electric, solar: 0 } })), is: (scene) => !scene.electric.solar },
      { id: '3', label: 'Mali, oko 3 kW', hint: 'Pokriva svetlo i alat', apply: edit((scene) => powered(scene, { solar: 3 })), is: (scene) => scene.electric.solar === 3 },
      { id: '6', label: 'Veći, oko 6 kW', hint: 'Pomaže i kući', apply: edit((scene) => powered(scene, { solar: 6 })), is: (scene) => scene.electric.solar === 6 },
    ],
  },
  {
    id: 'skylights',
    skip: bareFrame,
    short: 'Krovni prozori',
    title: 'Svetlo kroz krov?',
    help: 'Kupole na krovu daju dnevno svetlo u sredini objekta.',
    options: () => [
      { id: '0', label: 'Ne', apply: edit((scene) => ({ ...scene, skylights: { ...scene.skylights, count: 0 } })), is: (scene) => !scene.skylights.count },
      { id: '2', label: 'Dve kupole', apply: edit((scene) => ({ ...scene, skylights: { kind: 'kupola', count: 2 } })), is: (scene) => scene.skylights.count === 2 },
      { id: '4', label: 'Četiri kupole', hint: 'Za veće radionice i magacine', apply: edit((scene) => ({ ...scene, skylights: { kind: 'kupola', count: 4 } })), is: (scene) => scene.skylights.count === 4 },
    ],
  },
  {
    id: 'protection',
    short: 'Zaštita čelika',
    title: 'Kako da se zaštiti čelična konstrukcija?',
    skip: (draft) => !systemOf(draft.scene.structure).protections.includes('hdg'),
    options: () => [
      { id: 'paint', label: 'Farba', hint: 'Najpovoljnije, osveži se na 5 do 10 godina', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, protection: 'paint' } })), is: (scene) => scene.structure.protection === 'paint' },
      { id: 'hdg', label: 'Cink', hint: 'Bez održavanja decenijama', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, protection: 'hdg' } })), is: (scene) => scene.structure.protection === 'hdg' },
      { id: 'duplex', label: 'Cink i boja', hint: 'Najduži vek, najskuplje', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, protection: 'duplex' } })), is: (scene) => scene.structure.protection === 'duplex' },
    ],
  },
  {
    id: 'engineering',
    short: 'Statičar',
    title: 'Treba li ti projekat konstrukcije?',
    help: 'Statičar potpisuje proračun. Traži ga opština za dozvolu i za veće objekte.',
    options: () => [
      { id: 'no', label: 'Ne treba', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, engineering: false } })), is: (scene) => !scene.structure.engineering },
      { id: 'yes', label: 'Da, sa proračunom statičara', apply: edit((scene) => ({ ...scene, structure: { ...scene.structure, engineering: true } })), is: (scene) => scene.structure.engineering },
      { id: 'unsure', label: 'Ne znam', hint: 'Pogledaj Vodič za dozvole posle', apply: (draft) => draft },
    ],
  },
  {
    id: 'service',
    short: 'Ko radi',
    title: 'Koliko posla preuzima firma?',
    noPrice: true,
    options: () =>
      SERVICE_LEVELS.slice()
        .reverse()
        .map((level) => ({ id: level.id, label: level.name, hint: level.detail, apply: edit((scene) => ({ ...scene, level: level.id })), is: (scene) => scene.level === level.id })),
  },
]

export const WIZARD_LEVELS = [
  { id: 'osnova', name: 'Osnova', detail: 'Namena, veličina, izgled i struja', questions: BASICS },
  { id: 'udobnost', name: 'Udobnost', detail: 'Zima, krov, boja, vrata i prozori', questions: COMFORT },
  { id: 'dodaci', name: 'Dodaci', detail: 'Ulaz, nadstrešnica, oluci, pod, punjač i svetlo spolja', questions: EXTRAS },
  { id: 'ponuda', name: 'Za ponudu', detail: 'Mesto, vetar, solar, zaštita, statičar i ko radi', questions: OFFER },
]

// Ukupan broj pitanja u svim nivoima.
export const WIZARD_TOTAL = WIZARD_LEVELS.reduce((sum, level) => sum + level.questions.length, 0)

export function levelQuestions(level, draft) {
  return WIZARD_LEVELS[level].questions.filter((question) => !draft.scene || !question.skip?.(draft))
}

export function textOf(value, draft) {
  return typeof value === 'function' ? value(draft) : value
}

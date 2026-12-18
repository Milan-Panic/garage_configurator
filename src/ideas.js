// Strana „Zanimljivo“: isti objekat u dve varijante, sa cenom i kilogramima čelika
// koje računa isti proračun kao konfigurator. Brojevi se ne upisuju ručno, pa prate
// cenovnik. Svaka ideja ima i mane, jer ušteda nikad nije besplatna.
import { MODELS } from './catalog'
import { buildEstimate } from './estimate'
import { modelPrice } from './modelView'
import { steelKg, switchSystem, systemOf } from './systems'

const model = (id) => MODELS.find((entry) => entry.id === id)
const withStructure = (scene, part) => ({ ...scene, structure: { ...scene.structure, ...part } })

// Za fer poređenje sistem sa ramovima dobija razmak na kom je najjeftiniji, a da prolazi proveru.
function cheapestSpacing(scene) {
  const limits = systemOf(scene.structure).frameSpacing
  if (!limits) return scene
  let best = null
  for (let spacing = limits.min; spacing <= limits.max + 1e-9; spacing += limits.step) {
    const variant = withStructure(scene, { frameSpacing: Math.round(spacing * 100) / 100 })
    if (!buildEstimate(variant).sizing.ok) continue
    const total = modelPrice(variant)
    if (!best || total < best.total) best = { variant, total }
  }
  return best ? best.variant : scene
}

export const IDEAS = [
  {
    id: 'srednji-red-hala',
    title: 'Jedan red stubova po sredini hale',
    lead: 'Široka hala ne mora da ima ramove preko cele širine. Red stubova po sredini deli raspon na dva polja, pa su ramovi mnogo lakši.',
    modelId: 'hala-18x30-srednji-red',
    a: { label: 'Ramovi preko celih 18 m', make: (scene) => withStructure(scene, { middleRow: false }) },
    b: { label: 'Stubovi po sredini, dva polja od 9 m', make: (scene) => scene },
    pros: ['Ramovi i stubovi uz zid su znatno tanji, pa ima oko trećinu manje čelika.', 'Lakši delovi su jeftiniji za prevoz i montažu.'],
    cons: [
      'Stubovi stoje u prostoru: smetaju viljuškaru, kamionu koji se okreće i velikim mašinama.',
      'Svaki srednji stub traži svoju temeljnu stopu.',
      'Kasnije se ne mogu samo izvaditi: bez njih ramovi ne nose krov.',
    ],
  },
  {
    id: 'srednji-red-hangar',
    title: 'Hangar sa dva prolaza umesto jednog širokog',
    lead: 'Za mašine koje ulaze napred i izlaze pozadi dva prolaza od po 8 m rade isto kao jedan od 16 m. Tada krov nose lake rešetke od kutija, umesto teških IPE ramova.',
    modelId: 'hangar-16x24-srednji-red',
    a: { label: 'IPE ramovi preko 16 m, bez stubova', make: (scene) => cheapestSpacing({ ...scene, structure: { ...switchSystem(scene.structure, 'hala'), middleRow: false } }) },
    b: { label: 'Rešetke na 4 m i stubovi po sredini', make: (scene) => scene },
    pros: ['Skoro upola manje čelika.', 'Rešetke od kutija može da napravi i manja bravarska radionica, ne samo firma za hale.'],
    cons: [
      'Mašina šira od jednog prolaza ne može da uđe: proveri kombajn sa hederom i prikolice.',
      'Treba paziti pri vožnji uz srednje stubove; obično se zaštite betonskim ili čeličnim branikom.',
      'Rešetka zauzima deo visine ispod krova.',
    ],
  },
  {
    id: 'srednji-red-nadstresnica',
    title: 'Srednji stub nije uvek ušteda',
    lead: 'Kod nadstrešnice za četiri auta stub po sredini i rešetka bez stuba koštaju skoro isto. Ovde se stub bira zbog visine, ne zbog cene.',
    modelId: 'carport-cetiri-auta',
    a: { label: 'Rešetka preko 10,4 m, bez stuba', make: (scene) => ({ ...withStructure(scene, { middleRow: false }), roof: { ...scene.roof, truss: true } }) },
    b: { label: 'Jedan stub po sredini i greda', make: (scene) => scene },
    pros: ['Nema rešetke koja visi skoro 90 cm ispod krova, pa ispod ostaje puna visina za kombi ili krovni nosač.', 'Jednostavniji delovi, bez varenja rešetke.'],
    cons: ['Stub stoji između auta i treba paziti pri otvaranju vrata i parkiranju.', 'Ušteda u novcu je zanemarljiva.'],
  },
  {
    id: 'resetke-umesto-ipe',
    title: 'Rešetke od kutija umesto IPE ramova',
    lead: 'Za hale do oko 12 m raspona okviri sa rešetkama od kutija nose isto što i ramovi od valjanih IPE profila, sa mnogo manje čelika.',
    modelId: 'hala-12x20',
    a: { label: 'IPE ramovi', make: (scene) => cheapestSpacing({ ...scene, structure: switchSystem(scene.structure, 'hala') }) },
    b: { label: 'Okviri sa rešetkama', make: (scene) => scene },
    pros: ['Oko trećinu manje čelika.', 'Kutije se lako nabavljaju i seku, pa posao može da uradi i manja radionica.'],
    cons: [
      'Rešetka se vari iz mnogo komada, pa ima više rada u radionici.',
      'Donji pojas rešetke visi ispod strehe i smanjuje slobodnu visinu.',
      'Preko oko 12 m raspona rešetke od kutija više nisu dovoljne.',
    ],
  },
  {
    id: 'niza-visina',
    title: 'Pola metra niže',
    lead: 'Visina zida se plaća svuda: duži stubovi, više lima i više izolacije. Ako regali i vrata ne traže više, niži objekat je jeftiniji.',
    modelId: 'magacin-8x12',
    a: { label: 'Visina 3,5 m', make: (scene) => ({ ...scene, dimensions: { ...scene.dimensions, height: 3.5 } }) },
    b: { label: 'Visina 3 m', make: (scene) => ({ ...scene, dimensions: { ...scene.dimensions, height: 3 } }) },
    pros: ['Kraći stubovi i manje lima na zidovima.', 'Manji prostor se brže zagreje.'],
    cons: ['Niža vrata: kombi sa krovnim nosačem ili kamion možda ne prolaze.', 'Manje mesta za regale u visinu.', 'Visina se kasnije ne može povećati.'],
  },
  {
    id: 'lim-umesto-sendvica',
    title: 'Lim i vuna umesto krovnog sendvič panela',
    lead: 'Izolovan krov može da bude sendvič panel u jednom komadu, ili lim sa vunom, parnom branom i OSB pločama ispod.',
    modelId: 'hala-12x20',
    a: { label: 'Krovni sendvič panel', make: (scene) => ({ ...scene, roofMaterialId: 'krovni-sendvic' }) },
    b: { label: 'Trapezni lim, vuna i OSB', make: (scene) => ({ ...scene, roofMaterialId: 'krov-trapez-antracit' }) },
    pros: ['Materijal je jeftiniji.', 'Deblja vuna se lako stavi kad treba bolja izolacija.'],
    cons: [
      'Više rada i više slojeva: loše postavljena parna brana znači kondenz i vlagu.',
      'Vuna i OSB su teži, pa konstrukcija nosi više.',
      'Sendvič panel se postavi za dan-dva i odmah je gotov i sa unutrašnje strane.',
    ],
  },
]

function measure(scene) {
  const estimate = buildEstimate(scene)
  return { scene, total: modelPrice(scene), kg: steelKg(estimate), ok: estimate.sizing.ok }
}

export function compareIdea(idea) {
  const base = model(idea.modelId)?.scene
  if (!base) return null
  const a = measure(idea.a.make(base))
  const b = measure(idea.b.make(base))
  const saved = a.total - b.total
  return { a, b, saved, share: a.total > 0 ? saved / a.total : 0, steelShare: a.kg > 0 ? 1 - b.kg / a.kg : 0 }
}

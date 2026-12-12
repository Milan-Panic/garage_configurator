import { MODELS } from './catalog'
import { isOpenType } from './buildings'
import { normalizeScene } from './scene'

// Brzi izbor: vrsta, gotova mera, pa šta kupuješ. Za kupca koji ne želi sam da podešava,
// kao obrazac na sajtovima bravara: tip, mere, obloga.
export const QUICK_KINDS = [
  { id: 'garaza', name: 'Garaža', hint: 'Za jedan ili dva auta', categories: ['garaze'] },
  { id: 'nadstresnica', name: 'Nadstrešnica za auto', hint: 'Krov bez zidova', categories: ['nadstresnice'] },
  { id: 'terasa', name: 'Terasa ili ulaz', hint: 'Krov ispred kuće', categories: ['terase'] },
  { id: 'ostava', name: 'Ostava ili šupa', hint: 'Alat, bicikli, drva', categories: ['ostave'] },
  { id: 'radionica', name: 'Radionica', hint: 'Zanat, hobi, servis', categories: ['radionice', 'servis'] },
  { id: 'hala', name: 'Hala ili magacin', hint: 'Od 10 × 10 m naviše', categories: ['magacini'] },
  { id: 'hangar', name: 'Za mašine i seno', hint: 'Hangar i nadstrešnica na imanju', categories: ['poljoprivreda'] },
]

export function quickSizes(kindId) {
  const kind = QUICK_KINDS.find((entry) => entry.id === kindId)
  if (!kind) return []
  return MODELS.filter((model) => kind.categories.includes(model.category))
    .map((model) => ({ model, area: model.scene.dimensions.width * model.scene.dimensions.length }))
    .sort((a, b) => a.area - b.area)
}

const SHEET = { wallMaterialId: 'trapez-t18-antracit', roofMaterialId: 'krov-trapez-antracit' }
const PANEL = { wallMaterialId: 'sendvic-antracit', roofMaterialId: 'krovni-sendvic' }
const isPanel = (id) => String(id || '').includes('sendvic')

// Tri obima ponude. Za nadstrešnicu nema zidova, pa je izbor samo kostur ili ceo objekat.
export function quickShells(scene) {
  const frame = {
    id: 'frame',
    name: 'Samo konstrukcija',
    hint: isOpenType(scene.buildingType) ? 'Stubovi, nosači i rožnjače. Krovni pokrivač postaviš sam.' : 'Stubovi, blinderi, rešetke i rožnjače. Lim ili panele postaviš sam.',
    scene: normalizeScene({ ...scene, structure: { ...scene.structure, frameOnly: true } }),
  }
  const whole = (patch) => normalizeScene({ ...scene, ...patch, structure: { ...scene.structure, frameOnly: false } })
  if (isOpenType(scene.buildingType)) {
    return [frame, { id: 'whole', name: 'Sa krovom', hint: 'Konstrukcija i krovni pokrivač, kao na slici.', scene: whole({}) }]
  }
  return [
    frame,
    {
      id: 'sheet',
      name: 'Sa trapeznim limom',
      hint: 'Zidovi i krov od lima, bez izolacije. Najjeftiniji zatvoren objekat.',
      scene: whole(isPanel(scene.wallMaterialId) ? { ...SHEET, insulation: 'none' } : { insulation: 'none' }),
    },
    {
      id: 'panel',
      name: 'Sa sendvič panelima',
      hint: 'Topli paneli na zidovima i krovu. Za rad i zimu.',
      scene: whole({ ...PANEL, insulation: 'full' }),
    },
  ]
}

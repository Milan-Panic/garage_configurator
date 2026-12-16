import { isOpenType } from './buildings'
import { BOLTED_TEXT, baseOf, isBolted, systemOf } from './systems'

// Česta pitanja uz gotov model. Odgovori prate objekat (površina, tip, sistem), a propisi su
// isti kao na strani Dozvole. Rok i prevoz određuje izvođač, pa Mera ništa ne obećava.

const fmt = (value) => String(Math.round(value * 10) / 10).replace('.', ',')

function permitAnswer(scene, category) {
  const area = scene.dimensions.width * scene.dimensions.length * (scene.units || 1)
  const open = isOpenType(scene.buildingType)
  if (category === 'poljoprivreda') {
    return area <= 50
      ? `Ekonomski objekat na poljoprivrednom gazdinstvu do 50 m² je izuzet od akta, a ovaj ima ${fmt(area)} m². Za drugu namenu važe druga pravila.`
      : `Ovaj objekat ima ${fmt(area)} m². Ekonomski objekat na gazdinstvu veći od 50 m² ide preko rešenja o odobrenju.`
  }
  if (open) {
    return area <= 20
      ? `Nadstrešnica do 20 m² na istoj parceli kao kuća izuzeta je od akta, uz uslove, a ova ima ${fmt(area)} m². Ako je zatvoriš zidovima, to više nije nadstrešnica.`
      : `Izuzetak važi za nadstrešnice do 20 m², a ova ima ${fmt(area)} m². Zato računaj na rešenje o odobrenju.`
  }
  if (['garaze', 'ostave', 'hobi'].includes(category)) {
    return 'Ako je na istoj parceli kao kuća i služi kući, obično ide preko rešenja o odobrenju iz člana 145, bez građevinske dozvole. Bez kuće na parceli računaj na građevinsku dozvolu.'
  }
  return 'Zavisi čemu služi. Uz kuću i za potrebe kuće obično je dovoljno rešenje o odobrenju, a zaseban poslovni prostor najverovatnije traži građevinsku dozvolu. Proveri u opštini pre porudžbine materijala.'
}

function baseAnswer(scene) {
  if (scene.buildingType === 'konzolna') return 'Ispod svakog stuba ide betonska stopa 80 × 80 × 100 cm i ona je u ceni, jer konzolni stub ne sme samo da se ankeriše u ploču.'
  if (baseOf(scene.structure) === 'frame') return 'Objekat stoji na čeličnom donjem ramu i betonskim stopama, pa ploča ne treba. Materijal za stope je u ceni.'
  return 'Računica predviđa betonsku ploču od 15 cm, ali ona nije u ceni. Ako je već imaš, proveri debljinu. Ako nemaš, uključi je u konfiguratoru ili u upitu, ili izaberi čelični donji ram na stopama, bez ploče.'
}

function diyAnswer(scene) {
  const { width, height } = scene.dimensions
  if (width > 8 || height > 4.5 || systemOf(scene.structure).id === 'hala') return 'Ne preporučujemo. Ramovi ove veličine podižu se dizalicom i traže iskusnu ekipu.'
  if (isBolted(scene.structure)) {
    return `${BOLTED_TEXT} ${width <= 6 ? 'Uz pomoćnika i uputstvo to može i spretan kupac.' : 'Za ramove ove veličine ipak uzmi ekipu koja to radi, a oblogu možeš da postaviš sam.'}`
  }
  return `Ova konstrukcija se zavaruje, pa taj deo prepusti bravaru ako nemaš iskustva. ${isOpenType(scene.buildingType) ? 'Krovni pokrivač i oluk' : 'Lim, vrata i oluk'} možeš da postaviš sam, po crtežu.${scene.buildingType === 'konzolna' ? '' : ' Ako hoćeš montažu bez varenja, izaberi u konfiguratoru pocinkovani sistem na šrafove.'}`
}

export function modelFaq(model) {
  const { scene } = model
  return [
    { q: 'Mogu li da promenim mere?', a: 'Da. Otvori model, pa menjaj širinu, dužinu, visinu, vrata i boje. Cena i spisak materijala se odmah preračunaju.' },
    { q: 'Da li mi treba dozvola?', a: permitAnswer(scene, model.category), link: { path: '/dozvole', label: 'Više o dozvolama, sa izvorima' } },
    { q: 'Na čemu objekat stoji?', a: baseAnswer(scene) },
    { q: 'Mogu li sam da ga montiram?', a: diyAnswer(scene) },
    { q: 'Koliko traje izrada i ko vozi materijal?', a: 'Rok i prevoz dogovaraš sa majstorom ili firmom. Zato u upitu napiši mesto i kada ti objekat treba, pa će to biti u njihovoj ponudi.' },
  ]
}

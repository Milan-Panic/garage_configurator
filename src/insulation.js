// Šta je već izolovano panelom, a šta dobija vunu i OSB iznutra.
import { ROOF_MATERIALS, WALL_MATERIALS, findMaterial } from './materials'

function panelText(material) {
  const source = `${material.name} ${material.detail ?? ''} ${material.cover?.name ?? ''}`
  const core = /mineraln/i.test(source) ? 'mineralne vune (negorivo)' : 'poliuretanske pene (PUR)'
  return `${material.cover?.name ?? material.name}, sa jezgrom od ${core}`
}

export function insulationState(scene) {
  const wall = findMaterial(WALL_MATERIALS, scene.wallMaterialId)
  const roof = findMaterial(ROOF_MATERIALS, scene.roofMaterialId)
  const mode = scene.insulation || 'none'
  return {
    mode,
    wallPanel: wall.insulated ? panelText(wall) : null,
    roofPanel: roof.insulated ? panelText(roof) : null,
    // Gde se u 3D crta vuna sa OSB oblogom iznutra.
    liningWalls: mode !== 'none' && !wall.insulated,
    liningRoof: mode === 'full' && !roof.insulated,
  }
}

// Isto, iz materijala koje 3D prikaz već ima.
export function liningOf(scene, wallMaterial, roofMaterial) {
  const mode = scene?.insulation || 'none'
  return {
    walls: mode !== 'none' && !wallMaterial?.insulated,
    roof: mode === 'full' && !roofMaterial?.insulated,
  }
}

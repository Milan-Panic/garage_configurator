import { DOOR_MATERIALS } from './materials'

// Glavna vrata su scene.door; dodatna vrata (npr. druga na istom zidu ili prolaz pozadi) su scene.extraDoors.
export const MAX_EXTRA_DOORS = 4
export const EXTRA_DOOR_STYLES = ['sectional', 'roller', 'tilt', 'sliding', 'double', 'single', 'opening']

// Sva vrata koja postoje u objektu, glavna prva. Dodatna dele otvorenost glavnih i nemaju pešačka vrata na krilu.
export function sceneDoors(scene) {
  const list = []
  const main = scene.door
  if (main && main.style !== 'none' && Number.isFinite(main.width)) list.push(main)
  ;(scene.extraDoors || []).forEach((item) => {
    if (item && item.style !== 'none' && Number.isFinite(item.width)) list.push({ ...item, open: main?.open ?? 0, wicket: false })
  })
  return list
}

// Materijal dodatnih vrata: kao glavna kad tip to dozvoljava, inače prvi koji ide uz taj tip.
export function extraDoorMaterial(style, mainId) {
  const main = DOOR_MATERIALS.find((entry) => entry.id === mainId)
  if (main && main.styles.includes(style)) return main
  return DOOR_MATERIALS.find((entry) => entry.styles.includes(style)) ?? main
}

// Koliko slobodnog zida ima levo i desno od otvora (za klizna krila).
export function sideRoom(door, span) {
  return { left: span / 2 + door.along - door.width / 2, right: span / 2 - door.along - door.width / 2 }
}

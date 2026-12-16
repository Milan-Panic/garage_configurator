import { useEffect, useState } from 'react'
import { buildingType } from './buildings'
import { normalizeScene, scenesEqual } from './scene'
import { writeLocal } from './storage'

// Još objekata u istom upitu: garaža i nadstrešnica, hala i kancelarija. Trenutni crtež je uvek
// prvi, a ostali se pamte u ovom pregledaču dok ih kupac ne ukloni.
const KEY = 'mera-basket-v1'
export const MAX_EXTRA = 3

const listeners = new Set()
let items = read()

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return (Array.isArray(list) ? list : [])
      .filter((entry) => entry && typeof entry.id === 'string' && entry.scene && typeof entry.scene === 'object')
      .slice(0, MAX_EXTRA)
      .map((entry) => ({ id: entry.id, name: String(entry.name || '').slice(0, 80), scene: normalizeScene(entry.scene) }))
  } catch {
    return []
  }
}

function store(next) {
  items = next
  // Ako upis ne uspe, spisak ostaje u memoriji dok je kartica otvorena.
  writeLocal(KEY, JSON.stringify(items))
  listeners.forEach((listener) => listener())
}

const entryOf = (scene, name) => ({
  id: `objekat-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  name: name || buildingType(scene.buildingType).name,
  scene: normalizeScene(scene),
})

const same = (scene) => {
  const wanted = normalizeScene(scene)
  return (entry) => scenesEqual(entry.scene, wanted)
}

export const inBasket = (scene) => items.some(same(scene))

// Vraća false kad je upit pun, da se crtež ne zameni pre nego što je zapamćen.
export function addToBasket(scene, name) {
  if (inBasket(scene)) return true
  if (items.length >= MAX_EXTRA) return false
  store([...items, entryOf(scene, name)])
  return true
}

export function removeFromBasket(id) {
  store(items.filter((entry) => entry.id !== id))
}

// Objekat iz upita ide na crtanje, a trenutni crtež staje na njegovo mesto.
export function swapInBasket(id, scene, name) {
  store(items.map((entry) => (entry.id === id ? entryOf(scene, name) : entry)))
}

// Ostali objekti uz dati crtež; isti crtež se ne broji dvaput.
export function useExtras(scene) {
  const [list, setList] = useState(items)
  useEffect(() => {
    const sync = () => setList(items)
    listeners.add(sync)
    sync()
    return () => listeners.delete(sync)
  }, [])
  const twin = same(scene)
  return list.filter((entry) => !twin(entry))
}

const num = (value) => String(Math.round(value * 100) / 100).replace('.', ',')

export function sceneSummary(scene) {
  const { width, length, height } = scene.dimensions
  const roof = scene.roof.kind === 'mono' ? 'jednovodni krov' : scene.roof.kind === 'duo' ? 'dvovodni krov' : 'ravan krov'
  return `${buildingType(scene.buildingType).name} ${scene.units > 1 ? `${scene.units} × ` : ''}${num(width)} × ${num(length)} m, visina ${num(height)} m, ${roof}`
}

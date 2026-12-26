import { initialScene, normalizeScene } from '@site/scene'
import { modelPrice } from '@site/modelView'
import { formatRange } from '@site/pricing'
import { mix, ramp, T } from './timeline.js'

export const LENGTH = 6.5
export const START_WIDTH = 5
export const END_WIDTH = 6.4

const cache = new Map()

// Garaža u datom kadru, kao scena sa sajta: ista pravila, isti materijali i ista računica.
export function sceneAt(frame) {
  const width = Math.round(mix(START_WIDTH, END_WIDTH, ramp(frame, ...T.width)) * 10) / 10
  const light = frame >= T.color
  const duo = frame >= T.roof
  const windows = frame >= T.windows
  const key = `${width}|${light}|${duo}|${windows}`
  if (!cache.has(key)) {
    const scene = normalizeScene({
      ...initialScene,
      dimensions: { width, length: LENGTH, height: 2.7 },
      wallColor: light ? '9002' : null,
      door: { style: 'sectional', wall: 'front', along: 0, width: 4.3, height: 2.2, open: 0, motor: true },
      roof: duo ? { kind: 'duo', pitch: 14, ridge: 'length' } : { kind: 'mono', pitch: 8, fall: 'front' },
      insulation: 'none',
      windows: windows
        ? [
            { id: 'window-1', type: 'double', wall: 'right', along: -1.4, sill: 0.95, width: 1.4, height: 1.05, frame: 'antracit' },
            { id: 'window-2', type: 'double', wall: 'right', along: 1.4, sill: 0.95, width: 1.4, height: 1.05, frame: 'antracit' },
          ]
        : [],
    })
    cache.set(key, { scene, price: formatRange(modelPrice(scene)) })
  }
  return cache.get(key)
}

// Nameštaj je samo za sliku unutrašnjosti i ne ulazi u cenu.
export const INSIDE = {
  car: { length: 4, width: 1.75, height: 1.48, kind: 'hatch', color: '#1b577e', x: -1.45, z: -0.5 },
  furniture: [
    { type: 'workbench', width: 2.2, depth: 0.65, height: 0.9, x: 1.6, z: -2.75, rotation: 0 },
    { type: 'pegboard', width: 2, depth: 0.12, height: 1.9, x: 1.6, z: -3.08, rotation: 0 },
    { type: 'toolchest', width: 0.7, depth: 0.46, height: 1, x: 0.05, z: -2.8, rotation: 0 },
    { type: 'bike', width: 0.6, depth: 1.75, height: 1.05, x: 2.75, z: 0.3, rotation: 0 },
    { type: 'shelf', width: 1.2, depth: 0.35, height: 1.9, x: -1.6, z: -2.98, rotation: 0 },
  ],
}

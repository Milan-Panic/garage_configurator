import * as THREE from 'three'
import { Easing } from 'remotion'
import { mix, ramp, T } from './timeline.js'

const v = (x, y, z) => new THREE.Vector3(x, y, z)
const around = (target, distance, phi, theta) => target.clone().add(v().setFromSphericalCoords(distance, phi, theta))
const bezier = (a, b, c, t) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t)

const AIM = v(0, 1.35, 0)
const INSIDE = v(1.2, 1.6, 0.9)
const AHEAD = v(1.15, 1.35, -3)
const THETA = 0.6
const PHI = 1.2

// Raspored sajta u kadru: gde je traka na vrhu, gde podešavanja, a gde 3D prikaz.
export function layoutOf(width, height) {
  const portrait = height > width
  return portrait
    ? { portrait, header: 250, panel: { left: 0, top: 960, width, height: height - 960 }, view: { x: width / 2, y: 605 } }
    : { portrait, header: 104, panel: { left: 0, top: 104, width: 600, height: height - 104 }, view: { x: (600 + width) / 2, y: (104 + height) / 2 } }
}

// Koliko je kadar „sajt“ (1), a koliko pun ekran (0).
export const siteAmount = (frame) => ramp(frame, T.site, T.site + 40) * (1 - ramp(frame, T.yard, T.yard + 34)) + ramp(frame, T.back, T.back + 40)

// Jedna kamera za ceo film. Istu koriste i olovka i 3D, pa se linije poklapaju sa objektom.
export function cameraAt(frame, width, height) {
  const { portrait, view } = layoutOf(width, height)
  const far = portrait ? 27 : 18.5
  const near = portrait ? 16 : 13.5
  const site = around(AIM, far, PHI, THETA)
  let position = site
  let target = AIM.clone()

  if (frame >= T.orbit[0]) {
    const t = ramp(frame, ...T.orbit, Easing.inOut(Easing.sin))
    position = around(AIM, mix(far, near, ramp(frame, T.orbit[0], T.orbit[0] + 80)), mix(PHI, 1.46, ramp(frame, T.orbit[0], T.orbit[0] + 70)), mix(THETA, Math.PI * 2, t))
  }
  if (frame >= T.enter[0]) {
    const t = ramp(frame, ...T.enter)
    const start = around(AIM, near, 1.46, 0)
    position = bezier(start, v(1.1, 1.6, 6), INSIDE, t)
    target = AIM.clone().lerp(AHEAD, ramp(frame, T.enter[0], T.enter[0] + 60))
  }
  if (frame >= T.look[0]) {
    // Pogled levo do auta, pa desno do prozora, i nazad pravo.
    const t = ramp(frame, ...T.look, Easing.linear)
    const yaw = Math.sin(t * Math.PI * 2) * 0.62 * Math.sin(t * Math.PI) ** 0.5
    const ahead = AHEAD.clone().sub(INSIDE).applyAxisAngle(v(0, 1, 0), yaw)
    position = INSIDE.clone()
    target = INSIDE.clone().add(ahead)
  }
  if (frame >= T.exit[0]) {
    const t = ramp(frame, ...T.exit, Easing.inOut(Easing.quad))
    position = bezier(INSIDE, v(1.1, 1.3, 10), site, t)
    target = AHEAD.clone().lerp(AIM, ramp(frame, T.exit[0] + 10, T.exit[1]))
  }

  const camera = new THREE.PerspectiveCamera(portrait ? 50 : 34, width / height, 0.1, 400)
  // Unutra je tesno, pa je ugao širi.
  const inside = ramp(frame, T.enter[0] + 30, T.enter[1]) * (1 - ramp(frame, T.exit[0], T.exit[0] + 60))
  camera.fov += inside * (portrait ? 22 : 24)
  camera.position.copy(position)
  camera.lookAt(target)
  if (portrait) camera.fov += 8 * ramp(frame, T.orbit[0], T.orbit[0] + 80) * (1 - ramp(frame, ...T.exit))
  const amount = siteAmount(frame)
  // Kad je sajt tu, objekat stoji u sredini 3D prikaza, a ne u sredini slike.
  camera.setViewOffset(width, height, (width / 2 - view.x) * amount, (height / 2 - view.y) * amount, width, height)
  camera.updateMatrixWorld()
  return camera
}

// Tačka u prostoru u piksel na slici.
export function projector(camera, width, height) {
  return ([x, y, z]) => {
    const point = v(x, y, z).project(camera)
    return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height]
  }
}

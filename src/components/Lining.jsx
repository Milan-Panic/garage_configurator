import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { roofGeometry } from '../roof'
import { wallFrame, wallPanels } from '../layout'

// OSB obloga iznutra: ono što kupac vidi kad doda izolaciju (vuna je iza nje).
const SHEET = [2.5, 1.25]
const WALL_GAP = 0.1 // vuna 10 cm između panela i OSB-a
const CEILING_DROP = 0.16 // ispod rožnjača

let osbTexture = null
function texture() {
  if (osbTexture) return osbTexture
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const context = canvas.getContext('2d')
  context.fillStyle = '#c9a46c'
  context.fillRect(0, 0, canvas.width, canvas.height)
  // Iverje: nasumične pločice u nijansama drveta, uvek iste.
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const tones = ['#b98f55', '#d8b77f', '#a97f48', '#e2c48f', '#bf9a62']
  for (let index = 0; index < 1400; index += 1) {
    context.save()
    context.translate(random() * canvas.width, random() * canvas.height)
    context.rotate(random() * Math.PI)
    context.fillStyle = tones[Math.floor(random() * tones.length)]
    context.globalAlpha = 0.55 + random() * 0.4
    context.fillRect(-14, -3, 18 + random() * 22, 4 + random() * 6)
    context.restore()
  }
  // Spoj između ploča.
  context.globalAlpha = 1
  context.strokeStyle = '#7d5f35'
  context.lineWidth = 3
  context.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3)
  osbTexture = new THREE.CanvasTexture(canvas)
  osbTexture.wrapS = THREE.RepeatWrapping
  osbTexture.wrapT = THREE.RepeatWrapping
  osbTexture.colorSpace = THREE.SRGBColorSpace
  osbTexture.anisotropy = 4
  return osbTexture
}

function useOsbMaterial() {
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map: texture(), roughness: 0.85, metalness: 0, side: THREE.DoubleSide }), [])
  useEffect(() => () => material.dispose(), [material])
  return material
}

// Četvorougao sa UV koordinatama u pločama, da spojevi padnu na 2,50 × 1,25 m.
function quadGeometry(points, origin, uAxis, vAxis) {
  const positions = []
  const uvs = []
  points.forEach((point) => {
    positions.push(point.x, point.y, point.z)
    const delta = point.clone().sub(origin)
    uvs.push(delta.dot(uAxis) / SHEET[0], delta.dot(vAxis) / SHEET[1])
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.computeVertexNormals()
  return geometry
}

const vector = (p) => new THREE.Vector3(p.x, p.y, p.z)

function Quad({ points, origin, uAxis, vAxis, material }) {
  const key = JSON.stringify([points, origin, uAxis, vAxis].map((entry) => (Array.isArray(entry) ? entry : { x: entry.x, y: entry.y, z: entry.z })))
  const geometry = useMemo(() => {
    const [list, o, u, v] = JSON.parse(key)
    return quadGeometry(list.map(vector), vector(o), vector(u), vector(v))
  }, [key])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={material} receiveShadow />
}

function WallLining({ id, dimensions, openings, material }) {
  const wall = wallFrame(id, dimensions)
  const inset = wall.thickness / 2 + WALL_GAP
  const edge = wall.span / 2 - WALL_GAP
  const axis = new THREE.Vector3(...wall.axis)
  const normal = new THREE.Vector3(...wall.normal)
  const up = new THREE.Vector3(0, 1, 0)
  const base = new THREE.Vector3(...wall.origin).addScaledVector(normal, inset)
  const at = (u, v) => base.clone().addScaledVector(axis, u).addScaledVector(up, v)
  const origin = at(-wall.span / 2, 0)
  const panels = wallPanels(wall.span, wall.height, openings)
    .map((panel) => ({ ...panel, u0: Math.max(panel.u0, -edge), u1: Math.min(panel.u1, edge) }))
    .filter((panel) => panel.u1 - panel.u0 > 0.02)
  return panels.map((panel) => {
    const points = [at(panel.u0, panel.v0), at(panel.u1, panel.v0), at(panel.u1, panel.v1), at(panel.u0, panel.v1)].map(({ x, y, z }) => ({ x, y, z }))
    return <Quad key={`${id}-${panel.u0}-${panel.v0}`} points={points} origin={origin} uAxis={axis} vAxis={up} material={material} />
  })
}

function CeilingLining({ dimensions, roof, material }) {
  const model = useMemo(() => roofGeometry(dimensions, roof), [dimensions, roof])
  const xMax = dimensions.width / 2 - WALL_GAP - 0.05
  const zMax = dimensions.length / 2 - WALL_GAP - 0.05
  const clampX = (x) => Math.min(xMax, Math.max(-xMax, x))
  const clampZ = (z) => Math.min(zMax, Math.max(-zMax, z))
  return model.planes.map((plane, index) => {
    const corners = plane.corners.map((corner) => {
      const x = clampX(corner.x)
      const z = clampZ(corner.z)
      return new THREE.Vector3(x, model.underside(x, z) - CEILING_DROP, z)
    })
    const uAxis = corners[1].clone().sub(corners[0])
    const vAxis = corners[3].clone().sub(corners[0])
    if (uAxis.length() < 0.05 || vAxis.length() < 0.05) return null
    uAxis.normalize()
    vAxis.normalize()
    return <Quad key={index} points={corners.map(({ x, y, z }) => ({ x, y, z }))} origin={corners[0]} uAxis={uAxis} vAxis={vAxis} material={material} />
  })
}

export function Lining({ dimensions, roof, walls, ceiling, openingsFor, hideRoof }) {
  const material = useOsbMaterial()
  return (
    <group>
      {walls && ['front', 'back', 'left', 'right'].map((id) => <WallLining key={id} id={id} dimensions={dimensions} openings={openingsFor(id)} material={material} />)}
      {ceiling && !hideRoof && <CeilingLining dimensions={dimensions} roof={roof} material={material} />}
    </group>
  )
}

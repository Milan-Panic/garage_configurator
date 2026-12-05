import { OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { roofGeometry } from '../roof'
import { SceneExtras, StaticWindow } from './Extras'
import { Garage } from './Garage'
import { outward } from '../explode'
import { CameraPull, Drift, ExplodeProvider } from './Explode'
import { liningOf } from '../insulation'
import { Ground } from './Ground'
import { PedestrianDoor } from './PedestrianDoor'
import { Yard } from './Yard'

const noop = () => {}
const PHONE = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const STILL = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

// Neinteraktivan prikaz objekta: za početnu stranu, upite i slike u ponudi.
// `scene` dodaje struju, panele, prostorije i niz; `setting="yard"` crta dvorište.
export function GarageView({
  dimensions,
  wallMaterial,
  roofMaterial,
  doorMaterial,
  floorMaterial,
  windows = [],
  door,
  roof,
  gutters = true,
  pedestrianDoors = [],
  canopy = null,
  scene = null,
  setting = 'studio',
  hideRoof = false,
  interior = false,
  orbit = false,
  theta = 0.5,
  phi = 1.15,
  zoom = 1,
  onShot,
  className = 'h-56 w-full',
  autoRotate = false,
  background = '#dbe4ec',
  explodable = false,
}) {
  const { width, length, height } = dimensions
  const units = scene?.units || 1
  const offsetX = ((units - 1) * width) / 2
  const rise = roofGeometry(dimensions, roof).rise
  const yard = setting === 'yard'
  const aimHeight = height + rise * 0.5
  const [exploded, setExploded] = useState(false)
  const lastToggle = useRef(0)
  const tap = useRef(null)
  const center = useMemo(() => new THREE.Vector3(offsetX, Math.max(1.05, aimHeight * 0.42), 0), [offsetX, aimHeight])
  const distance = (Math.hypot(width * units, length) * 1.15 + 4.4) / zoom

  function toggle() {
    const now = performance.now()
    // Dupli dodir na telefonu ume da pošalje i dvoklik; drugi okidač se preskače.
    if (now - lastToggle.current < 450) return
    lastToggle.current = now
    setExploded((value) => !value)
  }

  // Dupli dodir: dva kratka dodira blizu jedan drugom, bez povlačenja.
  function onPointerUp(event) {
    if (event.pointerType !== 'touch') return
    const now = performance.now()
    const last = tap.current
    if (last && now - last.time < 320 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 30) {
      tap.current = null
      toggle()
      return
    }
    tap.current = { time: now, x: event.clientX, y: event.clientY }
  }

  const gestures = explodable
    ? {
        onDoubleClick: toggle,
        onContextMenu: (event) => {
          event.preventDefault()
          toggle()
        },
        onPointerUp,
      }
    : {}

  return (
    <div className={explodable ? `relative ${className}` : className} {...gestures}>
      {explodable && <ExplodeHint exploded={exploded} onToggle={() => setExploded((value) => !value)} />}
      <Canvas
        shadows
        dpr={onShot ? 2 : [1, 1.5]}
        camera={{ position: [5, 3.4, 14], fov: yard ? 34 : 40, near: 0.1, far: 400 }}
        gl={{ antialias: true, preserveDrawingBuffer: Boolean(onShot) }}
        onCreated={(state) => {
          state.gl.toneMapping = THREE.ACESFilmicToneMapping
          state.gl.toneMappingExposure = yard ? 0.95 : 1.05
        }}
      >
        {!yard && <color attach="background" args={[background]} />}
        <hemisphereLight args={yard ? ['#dcebff', '#8a9670', 0.75] : ['#e7eef6', '#b7ad9c', 0.55]} />
        <ambientLight intensity={yard ? 0.18 : 0.3} />
        <directionalLight
          position={[offsetX + 16, 22, 12]}
          intensity={yard ? 1.9 : 1.4}
          castShadow
          shadow-mapSize={PHONE && !onShot ? [1024, 1024] : [2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={90}
          shadow-camera-left={-34}
          shadow-camera-right={34}
          shadow-camera-top={34}
          shadow-camera-bottom={-34}
          shadow-bias={-0.00025}
          shadow-normalBias={0.04}
        />
        <Aim width={width * units} length={length} height={height + rise * 0.5} theta={theta} phi={phi} zoom={zoom} offsetX={offsetX} />
        {yard && <Yard width={width * units} length={length} offsetX={offsetX} doorWall={door?.style === 'none' ? 'front' : door?.wall} />}
        <group position={[offsetX, 0, 0]}>
          <Ground width={width * units} length={length} plain={yard} />
        </group>
        <ExplodeProvider on={exploded} instant={STILL}>
        {explodable && <CameraPull target={center} distance={distance} />}
        <Garage
          width={width}
          length={length}
          height={height}
          wallMaterial={wallMaterial}
          roofMaterial={roofMaterial}
          doorMaterial={doorMaterial}
          floorMaterial={floorMaterial}
          windows={windows}
          door={door}
          roof={roof}
          gutters={gutters}
          pedestrianDoors={pedestrianDoors}
          canopy={canopy}
          site={scene?.site}
          structure={scene?.structure}
          hideRoof={hideRoof}
          lining={liningOf(scene, wallMaterial, roofMaterial)}
        />
        {pedestrianDoors.map((item) => (
          <Drift key={item.id} dir={outward(item.wall, dimensions)} distance={2.3} delay={0.2}>
            <PedestrianDoor item={item} dimensions={dimensions} selected={false} onSelect={noop} onChange={noop} />
          </Drift>
        ))}
        {windows.map((item) => (
          <Drift key={item.id} dir={outward(item.wall, dimensions)} distance={2.3} delay={0.2}>
            <StaticWindow item={item} dimensions={dimensions} />
          </Drift>
        ))}
        </ExplodeProvider>
        <SceneExtras scene={scene} openTop={hideRoof} interior={interior} />
        {(orbit || autoRotate) && (
          <OrbitControls enablePan={false} enableZoom={false} enableRotate={orbit} autoRotate={autoRotate} autoRotateSpeed={0.6} maxPolarAngle={Math.PI / 2.05} makeDefault />
        )}
        {onShot && <Capture onShot={onShot} />}
      </Canvas>
    </div>
  )
}

// Kratko uputstvo u uglu prikaza; dodir na njega takođe rastavlja ili sastavlja objekat.
function ExplodeHint({ exploded, onToggle }) {
  const how = TOUCH ? 'Dvaput dodirni objekat' : 'Dvaput klikni ili desni klik na objekat'
  return (
    <button
      type="button"
      onClick={onToggle}
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      className="absolute top-2 left-2 z-10 max-w-[calc(100%-1rem)] rounded-md bg-white/90 px-2.5 py-1.5 text-left text-xs leading-snug text-stone-800 shadow-sm backdrop-blur hover:bg-white"
      aria-pressed={exploded}
    >
      {exploded ? (
        <>
          <span className="font-semibold">Krov, paneli, vrata i čelični skelet.</span> {how} da ga sastaviš.
        </>
      ) : (
        <>
          <span className="font-semibold">{how}</span> da ga rastaviš na delove.
        </>
      )}
    </button>
  )
}

function Aim({ width, length, height, theta, phi, zoom, offsetX }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls)
  useLayoutEffect(() => {
    const target = new THREE.Vector3(offsetX, Math.max(1.05, height * 0.42), 0)
    const distance = (Math.hypot(width, length) * 1.15 + 4.4) / zoom
    camera.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(distance, phi, theta))
    camera.updateProjectionMatrix()
    if (controls) {
      controls.target.copy(target)
      controls.update()
    } else {
      camera.lookAt(target)
    }
  }, [width, length, height, theta, phi, zoom, offsetX, camera, controls])
  return null
}

function Capture({ onShot }) {
  const { gl } = useThree()
  const shotRef = useRef(onShot)
  useEffect(() => {
    shotRef.current = onShot
  })
  useLayoutEffect(() => {
    let live = true
    let frames = 0
    const tick = () => {
      if (!live) return
      frames += 1
      // Sačeka da se senke i materijali prvi put iscrtaju, inače je slika tamna.
      if (frames < 30) {
        requestAnimationFrame(tick)
        return
      }
      shotRef.current(gl.domElement.toDataURL('image/jpeg', 0.82))
    }
    requestAnimationFrame(tick)
    return () => {
      live = false
    }
  }, [gl])
  return null
}

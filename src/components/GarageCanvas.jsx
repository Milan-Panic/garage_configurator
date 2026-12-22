import { OrbitControls } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Box, Boxes, Camera, EyeOff, Hand, ImagePlus, Lock, LockOpen, Maximize2, ScanEye, Share2, Smartphone, SquareDashed, Trees, X } from 'lucide-react'
import { ArPanel } from './ArPanel'
import { ShareDialog } from './ShareDialog'
import { formatMeters } from '../config'
import { roofGeometry } from '../roof'
import { Car } from './Car'
import { DragLock } from './drag'
import { findCollisions } from '../collide'
import { SceneExtras } from './Extras'
import { FurniturePiece } from './Furniture'
import { Garage } from './Garage'
import { CameraPull, Drift, ExplodeProvider } from './Explode'
import { outward } from '../explode'
import { liningOf } from '../insulation'
import { Ground } from './Ground'
import { PedestrianDoor } from './PedestrianDoor'
import { Yard } from './Yard'
import { WindowUnit } from './WindowUnit'

// Početni pogled sa ugla; dalje kupac sam okreće i približava objekat.
const VIEW = { id: 'corner', phi: 1.2, theta: 0.62, nonce: 0 }
const TOUCH = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)

// Telefon: manje piksela i manja mapa senki, da se prikaz ne seče i da baterija traje.
const PHONE = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
const DPR = PHONE ? [1, 1.5] : [1, 2]
const SHADOW_MAP = PHONE ? 1024 : 2048

export function GarageCanvas({
  dimensions,
  wallMaterial,
  roofMaterial,
  doorMaterial,
  floorMaterial,
  windows,
  furniture,
  door,
  roof,
  gutters = true,
  pedestrianDoors = [],
  canopy,
  car,
  scene,
  selected,
  projectName,
  onSelect,
  onChangeWindow,
  onChangePedestrian,
  onChangeFurniture,
  onChangeCar,
  onGestureEnd,
}) {
  const { width, length, height } = dimensions
  const rise = roofGeometry(dimensions, roof).rise
  const [xray, setXray] = useState(false)
  const [openTop, setOpenTop] = useState(false)
  // Rastavljen prikaz: krov gore, zidovi u stranu, u sredini čelični skelet.
  const [apart, setApart] = useState(false)
  // Bez opreme: sakriva nameštaj i auto, ostaje sam objekat.
  const [bare, setBare] = useState(false)
  // Ponuda samo za konstrukciju: crta se kostur, bez prozora, vrata i prostorija.
  const skeleton = Boolean(scene?.structure?.frameOnly)
  // Zaključan raspored: predmeti, prozori i vrata se ne pomeraju slučajnim prevlačenjem.
  const [locked, setLocked] = useState(false)
  const [camera, setCamera] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [yard, setYard] = useState(false)
  // Kupčeva fotografija placa kao pozadina. Ostaje samo u ovom pregledaču.
  const [photo, setPhoto] = useState(null)
  useEffect(() => () => photo && URL.revokeObjectURL(photo), [photo])
  const clashes = useMemo(() => (scene ? findCollisions(scene) : new Set()), [scene])
  // Dizalica ispod auta prati visinu na koju je auto podignut.
  const liftUnderCar = car
    ? furniture.find((item) => (item.type === 'lift2' || item.type === 'lift4') && Math.abs(item.x - car.x) < 0.7 && Math.abs(item.z - car.z) < 1.2)
    : null
  const carBase = car ? (liftUnderCar?.type === 'lift4' ? Math.max(0.14, car.elevation || 0) : car.elevation || 0) : 0
  const view = VIEW
  // Kratko obaveštenje kako se pogled namešta; nestaje posle par sekundi ili prvog dodira.
  const [howTo, setHowTo] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setHowTo(false), 6000)
    return () => clearTimeout(timer)
  }, [])
  const three = useRef(null)
  const roofLabel =
    roof.kind === 'mono' ? `Jednovodni krov ${roof.pitch}°` : roof.kind === 'duo' ? `Dvovodni krov ${roof.pitch}°` : 'Ravan krov'

  function snapshot() {
    const state = three.current
    if (!state) return
    state.gl.render(state.scene, state.camera)
    const source = state.gl.domElement
    const name = `${(projectName || 'objekat').replace(/[^\p{L}\p{N}-]+/gu, '-').toLowerCase()}.png`
    const save = (href) => {
      const link = document.createElement('a')
      link.download = name
      link.href = href
      link.click()
    }
    if (!photo) {
      save(source.toDataURL('image/png'))
      return
    }
    // Sa fotografijom u pozadini slika se slaže iz dva sloja, kao na ekranu.
    const image = new Image()
    image.onload = () => {
      const sheet = document.createElement('canvas')
      sheet.width = source.width
      sheet.height = source.height
      const context = sheet.getContext('2d')
      const scale = Math.max(sheet.width / image.width, sheet.height / image.height)
      const drawWidth = image.width * scale
      const drawHeight = image.height * scale
      context.drawImage(image, (sheet.width - drawWidth) / 2, (sheet.height - drawHeight) / 2, drawWidth, drawHeight)
      state.gl.render(state.scene, state.camera)
      context.drawImage(source, 0, 0)
      save(sheet.toDataURL('image/png'))
    }
    image.src = photo
  }

  return (
    <div className="absolute inset-0 bg-cover bg-center" style={photo ? { backgroundImage: `url(${photo})` } : undefined}>
      <Canvas
        onPointerDown={() => setHowTo(false)}
        shadows
        frameloop="demand"
        dpr={DPR}
        camera={{ position: [4.6, 3.5, 15], fov: 40, near: 0.1, far: 400 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={(state) => {
          three.current = state
          state.gl.toneMapping = THREE.ACESFilmicToneMapping
          state.gl.toneMappingExposure = 1.05
        }}
        onPointerMissed={() => onSelect(null)}
      >
        <DragLock.Provider value={locked || apart}>
        {!photo && !yard && <color attach="background" args={['#dbe4ec']} />}
        {!photo && !yard && <fog attach="fog" args={['#dbe4ec', 34, 90]} />}
        {!photo && yard && <Yard width={width} length={length} doorWall={door?.style === 'none' ? 'front' : door?.wall} />}
        <hemisphereLight args={['#eef3f8', '#9a9c84', 0.65]} />
        <ambientLight intensity={0.22} />
        <directionalLight position={[2, 4, 12]} intensity={0.6} />
        <directionalLight
          position={[16, 24, 10]}
          intensity={1.75}
          castShadow
          shadow-mapSize={[SHADOW_MAP, SHADOW_MAP]}
          shadow-camera-near={1}
          shadow-camera-far={90}
          shadow-camera-left={-30}
          shadow-camera-right={30}
          shadow-camera-top={30}
          shadow-camera-bottom={-30}
          shadow-bias={-0.00025}
          shadow-normalBias={0.04}
        />
        <FrameCamera width={width} length={length} height={height + rise} view={view} />
        <group>
          <Ground width={width} length={length} plain={yard || Boolean(photo)} gravel={scene?.structure?.base === 'frame'} onClear={() => onSelect(null)} />
          {photo && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
              <planeGeometry args={[80, 80]} />
              <shadowMaterial opacity={0.32} />
            </mesh>
          )}
        </group>
        {/* Sam objekat, bez tla i opreme: ovaj deo ide u kameru (AR). */}
        <ExplodeProvider on={apart}>
        <CameraPull key={`${view.id}-${view.nonce}-${width}-${length}-${height}`} />
        <group name="mera-building">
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
          extraDoors={scene?.extraDoors || []}
          canopy={canopy}
          scene={scene}
          site={scene?.site}
          structure={scene?.structure}
          xray={xray}
          hideRoof={openTop}
          lining={liningOf(scene, wallMaterial, roofMaterial)}
        />
        {!skeleton && <SceneExtras
          scene={scene}
          openTop={openTop}
          selectedRoomId={selected?.kind === 'room' ? selected.id : null}
          onSelectRoom={(id) => onSelect({ kind: 'room', id })}
        />}
        {!skeleton && pedestrianDoors.map((item) => (
          <Drift key={item.id} dir={outward(item.wall, dimensions)} distance={2.3} delay={0.2}>
          <PedestrianDoor
            item={item}
            dimensions={dimensions}
            selected={selected?.kind === 'pedestrian' && selected.id === item.id}
            onSelect={() => onSelect({ kind: 'pedestrian', id: item.id })}
            onChange={(patch) => onChangePedestrian(item.id, patch)}
            onGestureEnd={onGestureEnd}
          />
          </Drift>
        ))}
        {!skeleton && windows.map((item) => (
          <Drift key={item.id} dir={outward(item.wall, dimensions)} distance={2.3} delay={0.2}>
          <WindowUnit
            item={item}
            dimensions={dimensions}
            selected={selected?.kind === 'window' && selected.id === item.id}
            onSelect={() => onSelect({ kind: 'window', id: item.id })}
            onChange={(patch) => onChangeWindow(item.id, patch)}
            onGestureEnd={onGestureEnd}
          />
          </Drift>
        ))}
        </group>
        </ExplodeProvider>
        {!bare && furniture.map((item) => (
          <FurniturePiece
            key={item.id}
            item={item}
            selected={selected?.kind === 'furniture' && selected.id === item.id}
            clash={clashes.has(item.id)}
            raise={liftUnderCar?.id === item.id ? carBase : 0}
            onSelect={() => onSelect({ kind: 'furniture', id: item.id })}
            onChange={(patch) => onChangeFurniture(item.id, patch)}
            onGestureEnd={onGestureEnd}
          />
        ))}
        {!bare && car && (
          <Car
            item={car}
            selected={selected?.kind === 'car'}
            clash={clashes.has('car')}
            base={carBase}
            onSelect={() => onSelect({ kind: 'car' })}
            onChange={onChangeCar}
            onGestureEnd={onGestureEnd}
          />
        )}
        </DragLock.Provider>
      </Canvas>

      {/* Na računaru opcije idu jedna za drugom preko vrha prikaza i prelamaju se u sledeći red; na telefonu je to traka koja se prevlači. */}
      <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start gap-2 md:inset-x-3 md:top-3 md:gap-1">
        <div
          className="pointer-events-auto flex max-w-full touch-pan-x md:contents items-center gap-0.5 overflow-x-auto overscroll-x-contain rounded-xl border border-white/60 bg-white/85 p-0.5 shadow-sm backdrop-blur [scrollbar-width:none] md:gap-1 md:p-1"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-pressed={xray}
            onClick={() => setXray((value) => !value)}
            title="Providni zidovi i čelični skelet iz računice"
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              xray ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <ScanEye size={14} />
            Konstrukcija
          </button>
          <button
            type="button"
            aria-pressed={openTop}
            onClick={() => setOpenTop((value) => !value)}
            title="Skini krov da vidiš raspored unutra"
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              openTop ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <SquareDashed size={14} />
            Bez krova
          </button>
          <button
            type="button"
            aria-pressed={apart}
            onClick={() => setApart((value) => !value)}
            title="Rastavi objekat na delove: krov, zidove sa vratima i prozorima, i čelični skelet"
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              apart ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <Boxes size={14} />
            {apart ? 'Sastavi' : 'Rastavi'}
          </button>
          <button
            type="button"
            aria-pressed={bare}
            onClick={() => setBare((value) => !value)}
            title="Sakrij nameštaj, opremu i auto, da se vidi samo objekat"
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              bare ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <EyeOff size={14} />
            Bez opreme
          </button>
          <button
            type="button"
            aria-pressed={locked}
            onClick={() => setLocked((value) => !value)}
            title={locked ? 'Otključaj raspored: predmeti, prozori i vrata ponovo mogu da se prevlače' : 'Zaključaj raspored da slučajno ne pomeriš prozor, vrata, auto ili nameštaj'}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              locked ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            {locked ? <Lock size={14} /> : <LockOpen size={14} />}
            {locked ? 'Zaključano' : 'Zaključaj'}
          </button>
          <button
            type="button"
            aria-pressed={yard && !photo}
            onClick={() => {
              setPhoto(null)
              setYard((value) => !value || Boolean(photo))
            }}
            title="Prikaži objekat u dvorištu, sa nebom, drvećem i čovekom za razmeru"
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              yard && !photo ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <Trees size={14} />
            Dvorište
          </button>
          <label
            title="Stavi svoju fotografiju placa u pozadinu, pa okreni objekat da legne na mesto"
            className={`flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 md:shadow-sm md:backdrop-blur text-[11px] font-medium transition md:gap-1 md:px-1.5 md:py-1.5 md:text-xs ${
              photo ? 'bg-accent-500 text-white' : 'text-stone-700 hover:bg-stone-100 md:bg-white/85 md:hover:bg-white'
            }`}
          >
            <ImagePlus size={14} />
            Moja slika
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) setPhoto(URL.createObjectURL(file))
                event.target.value = ''
              }}
            />
          </label>
          {photo && (
            <button type="button" aria-label="Ukloni fotografiju" title="Ukloni fotografiju" onClick={() => setPhoto(null)} className="shrink-0 rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 md:bg-white/85 md:shadow-sm md:hover:bg-white">
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setCamera(true)}
            title="Postavi objekat u dvorište kroz kameru telefona, u pravoj veličini"
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100 md:bg-white/85 md:px-1.5 md:py-1.5 md:text-xs md:shadow-sm md:backdrop-blur md:hover:bg-white"
          >
            <Smartphone size={14} />
            Kamera
          </button>
          {/* Na računaru i slika i deljenje stoje u istom redu sa opcijama; na telefonu su ikonice dole desno. */}
          <button
            type="button"
            onClick={snapshot}
            title="Preuzmi sliku ovog pogleda"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-white/85 px-1.5 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur transition hover:bg-white md:flex"
          >
            <Camera size={14} />
            Preuzmi sliku
          </button>
          <button
            type="button"
            onClick={() => setSharing(true)}
            title="Pošalji crtež porodici ili majstoru: link ili Viber"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-white/85 px-1.5 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur transition hover:bg-white md:flex"
          >
            <Share2 size={14} />
            Podeli
          </button>
        </div>
      </div>

      {sharing && (
        <ShareDialog
          scene={scene}
          name={projectName}
          getImage={() => {
            // Slika trenutnog pogleda za deljenje sa telefona.
            const state = three.current
            if (!state) return Promise.resolve(null)
            state.gl.render(state.scene, state.camera)
            return new Promise((resolve) => state.gl.domElement.toBlob(resolve, 'image/png'))
          }}
          onClose={() => setSharing(false)}
        />
      )}
      {camera && <ArPanel getBuilding={() => three.current?.scene.getObjectByName('mera-building')} onClose={() => setCamera(false)} />}
      <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-3 rounded-xl border border-white/60 bg-white/85 px-2.5 py-1.5 text-xs md:bottom-3 md:left-3 md:px-3 md:py-2 md:text-sm text-stone-700 shadow-sm backdrop-blur">
        <Maximize2 size={16} className="text-stone-400" aria-hidden="true" />
        <span>
          <span className="block font-semibold text-stone-900 tabular-nums">
            {formatMeters(width).replace(' m', '')} × {formatMeters(length).replace(' m', '')} × {formatMeters(height)}
          </span>
          <span className="block text-xs text-stone-500">
            {roofLabel} · {(width * length).toFixed(1).replace('.', ',')} m²
          </span>
        </span>
      </div>
      <div
        aria-hidden={!howTo}
        className={`pointer-events-none absolute inset-x-0 bottom-16 flex justify-center px-4 transition-opacity duration-700 md:bottom-20 ${howTo ? 'opacity-100' : 'opacity-0'}`}
      >
        <span className="flex items-center gap-2 rounded-full bg-stone-900/85 px-4 py-2 text-center text-xs text-white shadow-lg backdrop-blur md:text-sm">
          <Hand size={16} aria-hidden="true" />
          {TOUCH ? 'Prevuci prstom da okreneš objekat, a raširi dva prsta da ga približiš.' : 'Prevuci mišem da okreneš objekat, a točkićem ga približi ili udalji.'}
        </span>
      </div>
      <div className="pointer-events-none absolute right-2 bottom-2 flex flex-col items-end gap-2 md:right-3 md:bottom-3">
        <div className={`hidden items-center gap-2 rounded-xl border border-white/60 bg-white/85 px-3 py-2 text-xs text-stone-500 shadow-sm backdrop-blur ${howTo ? '' : 'lg:flex'}`}>
          <Box size={14} aria-hidden="true" />
          {locked ? 'Raspored je zaključan · prevuci da rotiraš' : 'Prevuci prazno da rotiraš · predmet da ga pomeriš · Del briše · Ctrl+Z vraća'}
        </div>
        {/* Na telefonu slika i deljenje ostaju ikonice ispod prikaza; na računaru su u gornjoj traci. */}
        <div className="pointer-events-auto flex gap-1.5 md:hidden">
          <CanvasAction icon={Camera} label="Preuzmi sliku" title="Preuzmi sliku ovog pogleda" onClick={snapshot} />
          <CanvasAction icon={Share2} label="Podeli" title="Pošalji crtež porodici ili majstoru: link ili Viber" onClick={() => setSharing(true)} />
        </div>
      </div>
    </div>
  )
}

function CanvasAction({ icon: Icon, label, title, onClick }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      onClick={onClick}
      className="flex items-center rounded-xl bg-stone-900 p-2.5 text-white shadow-sm transition hover:bg-stone-700"
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

function FrameCamera({ width, length, height, view }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls)
  const current = useRef({ phi: view.phi, theta: view.theta })
  const nonce = useRef(view.nonce)

  useLayoutEffect(() => {
    if (nonce.current !== view.nonce) {
      nonce.current = view.nonce
      current.current = { phi: view.phi, theta: view.theta }
    }
    const target = new THREE.Vector3(0, Math.max(1.05, height * 0.42), 0)
    const distance = Math.hypot(width, length) * 1.15 + 4.4
    const { phi, theta } = current.current

    camera.position.copy(target).add(new THREE.Vector3().setFromSphericalCoords(distance, phi, theta))
    camera.updateProjectionMatrix()

    if (controls) {
      controls.target.copy(target)
      controls.update()
    } else {
      camera.lookAt(target)
    }
  }, [width, length, height, camera, controls, view])

  return (
    <OrbitControls
      makeDefault
      enableDamping
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={3}
      maxDistance={90}
      onEnd={(event) => {
        const orbit = event.target
        const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target))
        if (spherical.radius > 0.1) current.current = { phi: spherical.phi, theta: spherical.theta }
      }}
    />
  )
}

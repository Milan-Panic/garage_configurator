import { useMemo } from 'react'
import * as THREE from 'three'
import { FLOOR_LEVEL, PANEL_THICKNESS } from '../config'
import { wallFrame, wallPanels } from '../layout'
import { FOOTING, structureFrame } from '../structure'
import { isOpenType } from '../buildings'
import { Canopy } from './Canopy'
import { GarageDoor } from './GarageDoor'
import { PatternMesh } from './PatternMesh'
import { Bar, Box } from './parts'
import { Roof } from './Roof'
import { Lining } from './Lining'
import { Drift } from './Explode'
import { outward, useExploded } from '../explode'
import { extraDoorMaterial } from '../doors'

const WALL_IDS = ['front', 'back', 'left', 'right']
const STEEL = { color: '#b4532a', roughness: 0.55, metalness: 0.35 }
// Ukrućenja su druge boje da se u skeletu odmah vide.
const BRACE = { color: '#eab308', roughness: 0.5, metalness: 0.35 }
// Kod nadstrešnice se čelik vidi, pa je ofarban u antracit, i ukrućenja isto.
const PAINTED = { color: '#3a3f44', roughness: 0.5, metalness: 0.45 }

export function Garage({
  width,
  length,
  height,
  wallMaterial,
  roofMaterial,
  doorMaterial,
  floorMaterial,
  windows = [],
  door,
  roof,
  gutters = true,
  pedestrianDoors = [],
  extraDoors = [],
  canopy = null,
  scene = null,
  site = null,
  structure = null,
  xray = false,
  hideRoof = false,
  lining = null,
  bare = false,
  buildingType,
}) {
  const dimensions = useMemo(() => ({ width, length, height }), [width, length, height])
  const exploded = useExploded()
  // Nadstrešnica nema zidove, pa joj se skelet uvek vidi.
  const open = isOpenType(buildingType ?? scene?.buildingType)
  // Glavna i dodatna vrata, svaka sa svojim materijalom (dodatna kao glavna kad tip to dozvoljava).
  const doors = useMemo(() => {
    const list = door && door.style !== 'none' ? [{ door, material: doorMaterial }] : []
    extraDoors.forEach((item) => {
      const spec = extraDoorMaterial(item.style, doorMaterial?.id)
      list.push({ door: { ...item, open: door?.open ?? 0, wicket: false }, material: spec?.id === doorMaterial?.id ? doorMaterial : spec })
    })
    return list
  }, [door, doorMaterial, extraDoors])
  const frame = <Structure dimensions={dimensions} roof={roof} door={door} extraDoors={extraDoors} pedestrianDoors={pedestrianDoors} windows={windows} site={site} structure={structure} buildingType={buildingType ?? scene?.buildingType} painted={open && !bare && !exploded && !xray} />
  // Donji ram i stope se vide i kad je objekat obložen: stoje ispod zidova.
  const base = structure?.base === 'frame' ? <BaseFrame dimensions={dimensions} roof={roof} door={door} extraDoors={extraDoors} pedestrianDoors={pedestrianDoors} windows={windows} site={site} structure={structure} buildingType={buildingType ?? scene?.buildingType} painted={open} /> : null
  // Samo čelični skelet, bez lima i krova (slika konstrukcije).
  // Ponuda samo za konstrukciju prikazuje se isto tako.
  if (bare || scene?.structure?.frameOnly) return <group>{frame}{base}</group>
  return (
    <group>
      {!open && !xray && !exploded && (lining?.walls || lining?.roof) && (
        <Lining
          dimensions={dimensions}
          roof={roof}
          walls={lining.walls}
          ceiling={lining.roof}
          hideRoof={hideRoof}
          openingsFor={(id) => wallOpenings(id, windows, pedestrianDoors, doors)}
        />
      )}
      {!open && WALL_IDS.map((id) => (
        <Drift key={id} dir={outward(id, dimensions)} distance={1.5} delay={0.12}>
        <Wall
          id={id}
          dimensions={dimensions}
          material={wallMaterial}
          windows={windows.filter((item) => item.wall === id)}
          pedestrians={pedestrianDoors.filter((item) => item.wall === id)}
          doors={doors}
          ghost={xray}
        />
        </Drift>
      ))}
      {floorMaterial && floorMaterial.id !== 'beton' && (
        <PatternMesh
          position={[0, FLOOR_LEVEL + 0.003, 0]}
          size={[width - PANEL_THICKNESS * 2, 0.006, length - PANEL_THICKNESS * 2]}
          spec={floorMaterial}
          shadows="receive"
        />
      )}
      {!hideRoof && (
        <Drift dir={[0, 1, 0]} distance={1.9}>
          <Roof dimensions={dimensions} roof={roof} wallMaterial={wallMaterial} roofMaterial={roofMaterial} gutters={gutters} ghost={xray} />
        </Drift>
      )}
      {canopy?.enabled && (
        <Drift dir={outward(canopy.wall, dimensions)} distance={2.1} delay={0.05}>
          <Canopy
            scene={{ ...(scene || {}), canopy, dimensions, door, extraDoors, pedestrianDoors, roof, site: site ?? scene?.site }}
            material={roofMaterial}
            wallMaterial={wallMaterial}
          />
        </Drift>
      )}
      {(open || xray || exploded) && frame}
      {/* Srednji red stoji u prostoru, pa se vidi i kad je objekat obložen. */}
      {!(open || xray || exploded) && structure?.middleRow && (
        <Structure dimensions={dimensions} roof={roof} door={door} extraDoors={extraDoors} pedestrianDoors={pedestrianDoors} windows={windows} site={site} structure={structure} buildingType={buildingType ?? scene?.buildingType} middleOnly />
      )}
      {base}
    </group>
  )
}

function Wall({ id, dimensions, material, windows, pedestrians = [], doors, ghost }) {
  const wall = wallFrame(id, dimensions)
  const quaternion = useMemo(() => {
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...wall.axis),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(...wall.normal),
    )
    return new THREE.Quaternion().setFromRotationMatrix(basis)
  }, [wall.axis, wall.normal])
  const onWall = doors.filter((entry) => entry.door.wall === id)
  const panels = wallPanels(wall.span, wall.height, wallOpenings(id, windows, pedestrians, doors))

  return (
    <group position={wall.origin} quaternion={quaternion}>
      {panels.map((panel) => (
        <PatternMesh
          key={`${panel.u0}-${panel.v0}-${panel.u1}-${panel.v1}`}
          position={[(panel.u0 + panel.u1) / 2, (panel.v0 + panel.v1) / 2, 0]}
          size={[panel.u1 - panel.u0, panel.v1 - panel.v0, wall.thickness]}
          spec={material}
          u={panel.u0}
          v={panel.v0}
          ghost={ghost}
        />
      ))}
      {onWall.map((entry) => (
        <GarageDoor key={entry.door.id ?? 'glavna'} door={entry.door} material={entry.material} wallHeight={wall.height} wallSpan={wall.span} />
      ))}
    </group>
  )
}

// Otvori u jednom zidu: prozori, glavna i pešačka vrata.
function wallOpenings(id, windows, pedestrians, doors) {
  const openings = windows
    .filter((item) => item.wall === id)
    .map((item) => ({
      along: item.along,
      sill: item.sill + 0.012,
      width: Math.max(0.1, item.width - 0.024),
      height: Math.max(0.1, item.height - 0.024),
    }))
  doors.forEach(({ door }) => {
    if (door.wall === id) openings.push({ along: door.along, sill: 0, width: door.width, height: door.height })
  })
  pedestrians
    .filter((item) => item.wall === id)
    .forEach((item) => openings.push({ along: item.along, sill: 0, width: item.width, height: item.height }))
  return openings
}

// Čelični skelet iz računice: isti model koji estimate.js broji.
function Structure({ dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType, painted = false, middleOnly = false }) {
  const frame = useMemo(
    () => structureFrame({ dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType }),
    [dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType],
  )
  const steel = painted ? PAINTED : STEEL
  const lines = (segments, thickness, tone = steel) =>
    segments.map((segment, index) => <Bar key={index} from={segment.a} to={segment.b} thickness={thickness} {...tone} />)
  const middle = frame.middle && (
    <group>
      {frame.middle.posts.map((post) => (
        <Box key={`m${post.x}-${post.z}`} position={[post.x, FLOOR_LEVEL + post.height / 2, post.z]} size={[0.12, post.height, 0.12]} {...steel} />
      ))}
      {lines(frame.middle.beams, [0.08, 0.12])}
    </group>
  )
  if (middleOnly) return middle || null
  return (
    <group>
      {middle}
      {frame.posts.map((post) => (
        <Box key={`${post.x}-${post.z}`} position={[post.x, FLOOR_LEVEL + post.height / 2, post.z]} size={[0.08, post.height, 0.08]} {...steel} />
      ))}
      <group>{lines(frame.plates, [0.06, 0.06])}</group>
      <group>{lines(frame.girts, [0.04, 0.04])}</group>
      <group>{lines(frame.headers, [0.05, 0.08])}</group>
      <group>{lines(frame.rafters, [0.04, 0.08])}</group>
      <group>{lines(frame.purlins, [0.04, 0.04])}</group>
      <group>{lines(frame.ties, [0.04, 0.06])}</group>
      <group>{lines(frame.kings, [0.04, 0.04])}</group>
      <group>{lines(frame.chords, [0.04, 0.08])}</group>
      <group>{lines(frame.webs, [0.03, 0.03])}</group>
      <group>{lines(frame.braces, [0.04, 0.04], painted ? PAINTED : BRACE)}</group>
    </group>
  )
}

// Donji ram: grede na tlu i betonske stope ispod stubova.
function BaseFrame({ dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType, painted }) {
  const frame = useMemo(
    () => structureFrame({ dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType }),
    [dimensions, roof, door, extraDoors, pedestrianDoors, windows, site, structure, buildingType],
  )
  const tone = painted ? PAINTED : STEEL
  const depth = frame.sillProfile?.h ?? 0.12
  return (
    <group>
      {frame.sills.map((sill, index) => (
        <Bar key={index} from={sill.a} to={sill.b} thickness={[frame.sillProfile?.b ?? 0.06, depth]} {...tone} />
      ))}
      {frame.footings.map((footing) => (
        <Box key={`${footing.x}-${footing.z}`} position={[footing.x, 0, footing.z]} size={[FOOTING.size, 0.06, FOOTING.size]} color="#b9b6ae" roughness={0.95} metalness={0} />
      ))}
    </group>
  )
}

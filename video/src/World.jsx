import { Grid } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { ThreeCanvas } from '@remotion/three'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { continueRender, delayRender, staticFile } from 'remotion'
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js'
import { sceneMaterials } from '@site/materials'
import { ExplodeProvider } from '@site/components/Explode'
import { SceneExtras, StaticWindow } from '@site/components/Extras'
import { Garage } from '@site/components/Garage'
import { Ground } from '@site/components/Ground'
import { INSIDE } from './scene.js'
import { linear, mix, ramp, T } from './timeline.js'

const SKY_RADIUS = 44
const SKY_HEIGHT = 4.2
// Iza kamere je čist travnjak, a iza garaže drvo i kuće.
const TURN = (81 * Math.PI) / 180
// Visina sunca je kao na panorami; dolazi spreda i zdesna, da ulaz ne bude u senci.
const SUN = [9, 24, 6.6]

// Dvorište: panorama spuštena na tlo. Granica se širi od objekta po travi, pa uz nebo.
function useYard() {
  const [yard, setYard] = useState(null)
  const [handle] = useState(() => delayRender('Panorama dvorišta', { timeoutInMilliseconds: 120000 }))
  useEffect(() => {
    Promise.all([new THREE.TextureLoader().loadAsync(staticFile('yard.jpg')), new HDRLoader().loadAsync(staticFile('yard.hdr'))]).then(([map, light]) => {
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 8
      light.mapping = THREE.EquirectangularReflectionMapping
      const sky = new GroundedSkybox(map, SKY_HEIGHT, SKY_RADIUS, 96)
      sky.position.y = SKY_HEIGHT
      sky.rotation.y = TURN
      const uniforms = { uInner: { value: 0 }, uOuter: { value: 0 } }
      sky.material.toneMapped = false
      sky.material.depthWrite = true // inače ga tlo konfiguratora prekrije
      sky.material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms)
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;')
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nuniform float uInner;\nuniform float uOuter;')
          .replace(
            '#include <opaque_fragment>',
            `float reach = min(length(vWorld.xz), ${SKY_RADIUS.toFixed(1)}) + max(vWorld.y, 0.0) * 1.4;
            if (reach < uInner || reach > uOuter) discard;
            #include <opaque_fragment>
            float edge = min(reach - uInner, uOuter - reach);
            gl_FragColor.rgb = mix(vec3(0.915, 0.479, 0.0), gl_FragColor.rgb, smoothstep(0.25, 0.4, edge));`,
          )
      }
      setYard({ sky, light, uniforms })
      continueRender(handle)
    })
  }, [handle])
  return yard
}

function Rig({ source, light, yardness, inside }) {
  const { camera, scene, gl } = useThree()
  useLayoutEffect(() => {
    camera.fov = source.fov
    camera.near = source.near
    camera.far = source.far
    camera.aspect = source.aspect
    camera.position.copy(source.position)
    camera.quaternion.copy(source.quaternion)
    camera.view = source.view
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    scene.environment = light
    scene.environmentIntensity = mix(0.12, 0.5, yardness) * mix(1, 0.6, inside)
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.05
  })
  return null
}

export function World({ frame, width, height, camera, scene }) {
  const yard = useYard()
  const { dimensions } = scene
  const materials = useMemo(() => sceneMaterials(scene), [scene])
  const open = ramp(frame, ...T.door) * (1 - ramp(frame, T.back + 20, T.back + 60))
  const inside = ramp(frame, T.enter[0] + 40, T.enter[1]) * (1 - ramp(frame, T.exit[0], T.exit[0] + 50))
  const showYard = frame >= T.yard && frame < T.back + 62
  const yardness = ramp(frame, T.yard, T.yard + 40) * (1 - ramp(frame, T.back, T.back + 50))
  if (!yard) return null
  const reach = SKY_RADIUS * 2.6
  yard.uniforms.uOuter.value = mix(0, reach, linear(frame, T.yard, T.yard + 46) ** 2)
  yard.uniforms.uInner.value = mix(0, reach, linear(frame, T.back, T.back + 58) ** 2)

  return (
    <ThreeCanvas width={width} height={height} shadows style={{ position: 'absolute' }} gl={{ antialias: true }}>
      <Rig source={camera} light={yard.light} yardness={yardness} inside={inside} />
      <color attach="background" args={['#dbe4ec']} />
      <hemisphereLight args={['#e7eef6', inside > 0.5 ? '#d8d2c6' : '#b7ad9c', mix(0.55, 0.35, yardness) + inside * 0.9]} />
      <ambientLight intensity={mix(0.3, 0.12, yardness)} />
      <directionalLight
        position={SUN}
        intensity={mix(1.5, 2.6, yardness)}
        color={yardness > 0.5 ? '#fff4e0' : '#ffffff'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.00025}
        shadow-normalBias={0.03}
      />
      {inside > 0 && <pointLight position={[0.6, 2.45, -0.6]} intensity={9 * inside} distance={9} color="#fff1dc" />}

      {/* Tlo iz konfiguratora stoji malo ispod trave, pa ga dvorište prekrije. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
        <planeGeometry args={[700, 700]} />
        <meshBasicMaterial color="#a9b293" toneMapped={false} />
      </mesh>
      <Grid position={[0, -0.05, 0]} args={[44, 44]} cellSize={1} cellThickness={0.6} cellColor="#98a283" sectionSize={5} sectionThickness={1} sectionColor="#87916f" fadeDistance={60} fadeStrength={1.4} />
      {showYard && <primitive object={yard.sky} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow renderOrder={2}>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={mix(0.3, 0.5, yardness)} />
      </mesh>

      <Ground width={dimensions.width} length={dimensions.length} plain />
      <ExplodeProvider on={false} instant>
        <Garage {...dimensions} {...materials} windows={scene.windows} door={{ ...scene.door, open }} roof={scene.roof} gutters={scene.gutters} scene={scene} site={scene.site} structure={scene.structure} />
        {scene.windows.map((item) => (
          <StaticWindow key={item.id} item={item} dimensions={dimensions} />
        ))}
      </ExplodeProvider>
      {frame >= T.door[0] - 10 && <SceneExtras scene={{ ...scene, car: { ...INSIDE.car, rotation: 0 }, furniture: INSIDE.furniture.map((item, id) => ({ ...item, id })) }} interior />}
    </ThreeCanvas>
  )
}

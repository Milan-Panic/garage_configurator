import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { FLOOR_LEVEL } from '../config'
import { CANOPY_SLOPE, canopyFrame } from '../canopy'
import { PatternMesh } from './PatternMesh'
import { Bar, Box, Cyl, paint } from './parts'
import { Drift } from './Explode'

const FRAME = { color: '#33363a', roughness: 0.5, metalness: 0.35 }
const GUTTER = { color: '#9aa0a4', roughness: 0.45, metalness: 0.4 }
const CLEAR = { color: '#dbeafe', roughness: 0.2, metalness: 0, extra: { transparent: true, opacity: 0.42, depthWrite: false } }

// Nadstrešnica uz zid: krov pada od zida, spolja je drže stubovi ili, kod konzolne, kosnici.
// Stubovi, greda i rogovi dolaze iz proračuna (canopy.js), pa su u prikazu iste mere kao u računici.
// Zatvorena varijanta dobija tri zida i vrata, pa postaje aneks.
export function Canopy({ scene, material, wallMaterial }) {
  const canopy = scene.canopy
  const frame = useMemo(() => canopyFrame(scene), [scene])
  const shape = useMemo(() => {
    const { wall, shift } = frame
    const outward = [-wall.normal[0], -wall.normal[2]]
    const rotation = Math.atan2(outward[0], outward[1])
    // Lokalna x osa grupe i osa zida ne moraju gledati na istu stranu.
    const sign = Math.sign(wall.axis[0] * Math.cos(rotation) - wall.axis[2] * Math.sin(rotation)) || 1
    return {
      position: [
        wall.origin[0] + outward[0] * (wall.thickness / 2 + frame.gap) + wall.axis[0] * shift,
        FLOOR_LEVEL,
        wall.origin[2] + outward[1] * (wall.thickness / 2 + frame.gap) + wall.axis[2] * shift,
      ],
      rotation,
      sign,
    }
  }, [frame])
  const { span, top, low } = frame
  const depth = canopy.depth
  const slopeLength = depth / Math.cos(CANOPY_SLOPE)
  const { beam, post, rafter, brace } = frame.sizing
  const beamH = beam?.profile.h ?? 0.08
  const postB = post?.profile.b ?? 0.08
  const rafterH = rafter.profile.h
  const rafterB = rafter.profile.b
  const midBeamH = frame.sizing.middleBeam?.profile.h ?? 0.08
  const midPostB = frame.sizing.middlePost?.profile.b ?? 0.08
  // Visina donje ivice krova na rastojanju z od zida.
  const under = (z) => top - z * Math.tan(CANOPY_SLOPE) - 0.025
  const beamTop = under(depth - postB / 2) - rafterH
  const roofSpec = useMemo(() => (material ? { ...material, tile: material.tile ?? [0.2, 0.2] } : null), [material])

  // Bočni zid aneksa je trapez: viši uz objekat, niži spolja.
  const gable = useMemo(() => {
    if (!canopy.closed && canopy.sides === 'none') return null
    const outline = new THREE.Shape()
    outline.moveTo(0, 0)
    outline.lineTo(depth - 0.02, 0)
    outline.lineTo(depth - 0.02, low - 0.03)
    outline.lineTo(0, top - 0.03)
    outline.closePath()
    return new THREE.ExtrudeGeometry(outline, { depth: 0.06, bevelEnabled: false })
  }, [canopy.closed, canopy.sides, depth, low, top])
  useEffect(() => () => gable?.dispose(), [gable])
  const wallColor = wallMaterial?.color ?? '#3a4044'
  const x = (u) => shape.sign * u
  const sideMaterial = useMemo(() => {
    if (canopy.sides === 'clear') return paint('#dbeafe', 0.2, 0, { transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })
    if (canopy.sides === 'slats') return paint('#9a6b43', 0.75, 0)
    return paint(wallColor, wallMaterial?.roughness ?? 0.5, Math.min(wallMaterial?.metalness ?? 0, 0.15))
  }, [canopy.sides, wallColor, wallMaterial])
  const panels = useMemo(() => {
    const solar = frame.solar
    if (!solar?.count) return []
    const list = []
    const width = solar.cols * (solar.u + 0.03) - 0.03
    for (let row = 0; row < solar.rows; row += 1) {
      for (let col = 0; col < solar.cols; col += 1) {
        const u = -width / 2 + col * (solar.u + 0.03) + solar.u / 2
        const v = 0.1 + row * (solar.v + 0.03) + solar.v / 2
        list.push({ u, z: v * Math.cos(CANOPY_SLOPE), y: top - v * Math.sin(CANOPY_SLOPE) + 0.08 })
      }
    }
    return list
  }, [frame.solar, top])
  const lights = Array.from({ length: canopy.lights || 0 }, (_, index) => -span / 2 + (span * (index + 0.5)) / canopy.lights)

  return (
    <group position={shape.position} rotation={[0, shape.rotation, 0]}>
      <Drift dir={[0, 1, 0]} distance={1.1} delay={0.1}>
        {canopy.cover === 'clear' ? (
          <Box position={[0, (top + under(depth)) / 2 + 0.02, depth / 2]} rotation={[CANOPY_SLOPE, 0, 0]} size={[span + 0.1, 0.016, slopeLength + 0.1]} {...CLEAR} shadow={false} />
        ) : roofSpec?.pattern ? (
          <PatternMesh position={[0, (top + under(depth)) / 2 + 0.03, depth / 2]} rotation={[CANOPY_SLOPE, 0, 0]} size={[span + 0.1, 0.04, slopeLength + 0.1]} spec={roofSpec} />
        ) : (
          <Box position={[0, (top + under(depth)) / 2 + 0.03, depth / 2]} rotation={[CANOPY_SLOPE, 0, 0]} size={[span + 0.1, 0.04, slopeLength + 0.1]} color={material?.color ?? '#3a4044'} roughness={0.5} metalness={0.15} />
        )}
        {panels.map((panel) => (
          <group key={`${panel.u}-${panel.z}`} position={[panel.u, panel.y, panel.z]} rotation={[CANOPY_SLOPE, 0, 0]}>
            <Box position={[0, 0, 0]} size={[frame.solar.u, 0.035, frame.solar.v]} color="#c7ccd1" roughness={0.35} metalness={0.6} />
            <Box position={[0, 0.019, 0]} size={[frame.solar.u - 0.04, 0.004, frame.solar.v - 0.04]} color="#0f1f3d" roughness={0.12} metalness={0.5} shadow={false} />
          </group>
        ))}
        {canopy.gutter && (
          <>
            <Box position={[0, under(depth) - 0.02, depth + 0.1]} size={[span + 0.1, 0.09, 0.12]} {...GUTTER} />
            {!frame.cantilever && frame.posts.length > 0 && (
              <Box position={[x(frame.posts[frame.posts.length - 1]), (under(depth) - 0.06) / 2, depth + 0.1]} size={[0.08, under(depth) - 0.06, 0.08]} {...GUTTER} />
            )}
          </>
        )}
      </Drift>
      {/* Uz zid podužna greda; slobodnostojeća umesto nje ima svoj red stubova sa gredom. */}
      {frame.free ? (
        <>
          <Box position={[0, under(postB / 2) - rafterH - beamH / 2, postB / 2]} size={[span, beamH, Math.max(0.04, beam?.profile.b ?? 0.04)]} {...FRAME} />
          {frame.posts.map((u) => (
            <Box key={`b${u}`} position={[x(u), (under(postB / 2) - rafterH - beamH) / 2, postB / 2]} size={[postB, under(postB / 2) - rafterH - beamH, postB]} {...FRAME} />
          ))}
        </>
      ) : (
        <Box position={[0, top - 0.06 - rafterH / 2, 0.03]} size={[span, rafterH + 0.04, 0.06]} {...FRAME} />
      )}
      {frame.rafters.map((u) => (
        <Box key={u} position={[x(u), (under(0) + under(depth)) / 2 - rafterH / 2, depth / 2]} rotation={[CANOPY_SLOPE, 0, 0]} size={[rafterB, rafterH, slopeLength]} {...FRAME} />
      ))}
      {frame.cantilever &&
        brace &&
        frame.rafters.map((u) => (
          <Bar key={`k${u}`} from={[x(u), under(0) - rafterH - brace.reach, 0.04]} to={[x(u), under(brace.reach) - rafterH, brace.reach]} thickness={0.04} {...FRAME} />
        ))}
      {!frame.cantilever && (
        <>
          <Box position={[0, beamTop - beamH / 2, depth - postB / 2]} size={[span, beamH, Math.max(0.04, beam?.profile.b ?? 0.04)]} {...FRAME} />
          {frame.posts.map((u) => (
            <Box key={u} position={[x(u), (beamTop - beamH) / 2, depth - postB / 2]} size={[postB, beamTop - beamH, postB]} {...FRAME} />
          ))}
          {frame.middle && (
            <>
              <Box position={[0, under(frame.middle) - rafterH - midBeamH / 2, frame.middle]} size={[span, midBeamH, frame.sizing.middleBeam.profile.b]} {...FRAME} />
              {frame.posts.map((u) => (
                <Box key={`m${u}`} position={[x(u), (under(frame.middle) - rafterH - midBeamH) / 2, frame.middle]} size={[midPostB, under(frame.middle) - rafterH - midBeamH, midPostB]} {...FRAME} />
              ))}
            </>
          )}
        </>
      )}
      {lights.map((u) => (
        <group key={`l${u}`} position={[x(u), under(depth / 2) - rafterH - 0.03, depth / 2]}>
          <Cyl position={[0, 0, 0]} size={[0.24, 0.04]} color="#e7e5e4" roughness={0.5} shadow={false} />
          <Cyl position={[0, -0.022, 0]} size={[0.2, 0.006]} color="#fffbeb" extra={{ emissive: '#fff4cf', emissiveIntensity: 1.6 }} shadow={false} />
        </group>
      ))}
      {!canopy.closed &&
        canopy.sides === 'slats' &&
        [-1, 1].flatMap((side) =>
          Array.from({ length: Math.max(1, Math.floor((low - 0.25) / 0.14)) }, (_, index) => (
            <Box key={`t${side}${index}`} position={[side * (span / 2 - 0.03), 0.2 + index * 0.14, depth / 2]} size={[0.025, 0.09, depth - 0.08]} color="#9a6b43" roughness={0.75} />
          )),
        )}
      {!canopy.closed &&
        canopy.sides !== 'slats' &&
        gable &&
        [-1, 1].map((side) => (
          <mesh key={`s${side}`} geometry={gable} material={sideMaterial} position={[side * (span / 2 - 0.03) + 0.03, 0.08, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow={canopy.sides !== 'clear'} receiveShadow />
        ))}
      {canopy.closed && wallMaterial && (
        <>
          <PatternMesh position={[0, (low - 0.13) / 2, depth - 0.03]} size={[span, low - 0.13, 0.06]} spec={wallMaterial} />
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              geometry={gable}
              material={paint(wallColor, wallMaterial.roughness, Math.min(wallMaterial.metalness ?? 0, 0.15))}
              position={[side * (span / 2 - 0.03) + 0.03, 0, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              castShadow
              receiveShadow
            />
          ))}
          <Box position={[x(Math.min(span / 2 - 0.8, 0)), 1.0, depth + 0.005]} size={[0.9, 2, 0.03]} color="#f1eee8" roughness={0.55} />
          <Box position={[x(Math.min(span / 2 - 0.8, 0)) + 0.34, 1.0, depth + 0.025]} size={[0.03, 0.14, 0.03]} color="#1f2428" roughness={0.35} metalness={0.6} />
        </>
      )}
    </group>
  )
}

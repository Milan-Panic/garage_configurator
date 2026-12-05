import { useContext, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ExplodeContext, smooth } from '../explode'

const ORIGIN = new THREE.Vector3()

// Rastavljeni prikaz: krov se diže, zidovi i prozori se razmiču, u sredini ostaje čelični skelet.
// Bez ExplodeProvider-a delovi stoje na svom mestu.
export function ExplodeProvider({ on, instant = false, children }) {
  const state = useRef({ target: 0, value: 0 })
  // Konfigurator crta samo na zahtev, pa animacija sama traži sledeći kadar dok traje.
  const invalidate = useThree((three) => three.invalidate)
  useEffect(() => {
    state.current.target = on ? 1 : 0
    invalidate()
  }, [on, invalidate])
  useFrame((_, delta) => {
    const s = state.current
    if (s.value === s.target) return
    if (instant) s.value = s.target
    else s.value += (s.target - s.value) * (1 - Math.exp(-Math.min(delta, 0.1) * 2.4))
    if (Math.abs(s.target - s.value) < 0.001) s.value = s.target
    invalidate()
  })
  return <ExplodeContext.Provider value={state}>{children}</ExplodeContext.Provider>
}

// Deo koji se pomera za `distance` metara u smeru `dir`; `delay` ga pokreće malo posle ostalih.
export function Drift({ dir, distance, delay = 0, children }) {
  const ctx = useContext(ExplodeContext)
  const ref = useRef(null)
  useFrame(() => {
    if (!ctx || !ref.current) return
    const t = Math.min(1, Math.max(0, (ctx.current.value - delay) / (1 - delay)))
    const k = smooth(t) * distance
    ref.current.position.set(dir[0] * k, dir[1] * k, dir[2] * k)
  })
  return <group ref={ref}>{children}</group>
}

// Kamera se malo odmakne dok se objekat rastavlja, da sve stane u kadar.
// Pomera se srazmerno, pa zumiranje korisnika ostaje kakvo jeste.
export function CameraPull({ target, extra = 0.32 }) {
  const ctx = useContext(ExplodeContext)
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls)
  const factor = useRef(1)
  const offset = useRef(new THREE.Vector3())
  useFrame(() => {
    if (!ctx) return
    const next = 1 + extra * smooth(ctx.current.value)
    if (next === factor.current) return
    const center = controls?.target ?? target ?? ORIGIN
    offset.current.copy(camera.position).sub(center).multiplyScalar(next / factor.current)
    factor.current = next
    camera.position.copy(center).add(offset.current)
    if (!controls) camera.lookAt(center)
  })
  return null
}

import { useContext, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ExplodeContext, smooth } from '../explode'

// Rastavljeni prikaz: krov se diže, zidovi i prozori se razmiču, u sredini ostaje čelični skelet.
// Bez ExplodeProvider-a (u konfiguratoru) delovi stoje na svom mestu.
export function ExplodeProvider({ on, instant = false, children }) {
  const state = useRef({ target: 0, value: 0 })
  useEffect(() => {
    state.current.target = on ? 1 : 0
  }, [on])
  useFrame((_, delta) => {
    const s = state.current
    if (instant) {
      s.value = s.target
      return
    }
    s.value += (s.target - s.value) * (1 - Math.exp(-Math.min(delta, 0.1) * 3.2))
    if (Math.abs(s.target - s.value) < 0.001) s.value = s.target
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

// Kamera se malo odmakne dok je objekat rastavljen, da sve stane u kadar.
export function CameraPull({ target, distance, extra = 0.32 }) {
  const ctx = useContext(ExplodeContext)
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls)
  const offset = useRef(new THREE.Vector3())
  useFrame(() => {
    if (!ctx) return
    const value = ctx.current.value
    if (value === 0 && ctx.current.target === 0 && !offset.current.lengthSq()) return
    const center = controls?.target ?? target
    offset.current.copy(camera.position).sub(center)
    offset.current.setLength(distance * (1 + extra * smooth(value)))
    camera.position.copy(center).add(offset.current)
    if (!controls) camera.lookAt(center)
    if (value === 0) offset.current.set(0, 0, 0)
  })
  return null
}

import { createContext, useContext, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { wallFrame } from './layout'

// Stanje rastavljenog prikaza: target je 0 ili 1, value ide ka njemu iz kadra u kadar.
export const ExplodeContext = createContext(null)

export const smooth = (t) => t * t * (3 - 2 * t)

// Smer u kome se zid odmiče kad se objekat rastavi (normala zida gleda unutra).
export function outward(id, dimensions) {
  const normal = wallFrame(id, dimensions).normal
  return [-normal[0], 0, -normal[2]]
}

// Da li je objekat (makar malo) rastavljen: tada se crta skelet, a obloga sklanja.
export function useExploded() {
  const ctx = useContext(ExplodeContext)
  const [shown, setShown] = useState(false)
  const last = useRef(false)
  useFrame(() => {
    if (!ctx) return
    const next = ctx.current.target > 0 || ctx.current.value > 0.02
    if (next !== last.current) {
      last.current = next
      setShown(next)
    }
  })
  return shown
}

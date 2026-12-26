import { Easing, interpolate } from 'remotion'

// Kadrovi (30 u sekundi). Rezovi padaju na taktove muzike: takt je 72 kadra.
export const T = {
  draw: [8, 112],
  note: [112, 136],
  site: 144, // papir postaje sajt
  width: [204, 238],
  color: 262,
  roof: 294,
  windows: 326,
  yard: 360, // sajt nestaje, dolazi dvorište
  orbit: [376, 584],
  door: [540, 600],
  enter: [584, 680],
  look: [680, 780],
  exit: [780, 878],
  back: 846, // dvorište nestaje, vraća se sajt
  end: 936,
  total: 1026,
}

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
export const mix = (a, b, t) => a + (b - a) * t
export const ramp = (frame, from, to, easing = Easing.inOut(Easing.cubic)) => interpolate(frame, [from, to], [0, 1], { ...clamp, easing })
export const linear = (frame, from, to) => interpolate(frame, [from, to], [0, 1], clamp)

import { Easing } from 'remotion'
import { projector } from './camera.js'
import { HAND } from './fonts.js'
import { linear, mix, ramp, T } from './timeline.js'

// Ivice garaže u metrima; piksele daje kamera filma, pa se crtež poklapa sa 3D objektom.
function edges({ dimensions, door, roof }) {
  const x = dimensions.width / 2
  const z = dimensions.length / 2
  const slope = Math.tan((roof.pitch * Math.PI) / 180)
  const base = 0.08
  const top = (px, pz) => [px, dimensions.height + base + (z - pz) * slope, pz]
  const d0 = door.along - door.width / 2
  const d1 = door.along + door.width / 2
  const f = z + 0.05
  return {
    strokes: [
      [[-x, base, z], [x, base, z]],
      [[x, base, z], [x, base, -z]],
      [[x, base, -z], top(x, -z)],
      [top(x, z), [x, base, z]],
      [[-x, base, z], top(-x, z)],
      [top(-x, z), top(x, z)],
      [top(x, z), top(x, -z)],
      [top(x, -z), top(-x, -z)],
      [top(-x, -z), top(-x, z)],
      [[d0, base, f], [d0, door.height, f]],
      [[d0, door.height, f], [d1, door.height, f]],
      [[d1, door.height, f], [d1, base, f]],
      [[d1, door.height * 0.75, f], [d0, door.height * 0.75, f]],
      [[d0, door.height * 0.5, f], [d1, door.height * 0.5, f]],
      [[d1, door.height * 0.25, f], [d0, door.height * 0.25, f]],
    ],
    notes: [
      { label: `${dimensions.width.toFixed(1).replace('.', ',')} m`, line: [[-x, 0, z + 1.5], [x, 0, z + 1.5]] },
      { label: `${dimensions.length.toFixed(1).replace('.', ',')} m`, line: [[x + 1.5, 0, z], [x + 1.5, 0, -z]] },
    ],
  }
}

const sizeOf = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])
const along = ([a, b], t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

function Pencil({ at: [x, y], leave, scale }) {
  return (
    <g transform={`translate(${x + leave * 260} ${y - leave * 180}) rotate(35) scale(${scale})`} opacity={1 - leave}>
      <path d="M0 0-13-42h26z" fill="#e8c79a" />
      <path d="M0 0-4-13h8z" fill="#2b3238" />
      <path d="M-13-42h26v-210h-26z" fill="#f5b800" />
      <path d="M-13-42h8v-210h-8z" fill="#dba400" />
      <path d="M-13-252h26v-16h-26z" fill="#98a0a8" />
      <path d="M-13-268h26v-20q-13-10-26 0z" fill="#c4615a" />
    </g>
  )
}

export function Sketch({ frame, width, height, camera, scene, center }) {
  const project = projector(camera, width, height)
  const { strokes, notes } = edges(scene)
  const lines = strokes.map((stroke) => stroke.map(project))
  const total = lines.reduce((sum, line) => sum + sizeOf(line), 0)
  const morph = ramp(frame, T.site, T.site + 40)
  const note = linear(frame, ...T.note)
  let left = ramp(frame, ...T.draw, Easing.inOut(Easing.quad)) * total
  let tip = lines[0][0]
  const drawn = lines.map((line) => {
    const size = sizeOf(line)
    const t = Math.min(1, Math.max(0, left / size))
    if (left > 0) tip = along(line, t)
    left -= size
    return { a: line[0], b: along(line, t), t }
  })
  const radius = morph * Math.hypot(width, height)

  return (
    <svg width={width} height={height} style={{ position: 'absolute' }}>
      <defs>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="4" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0.16 0" />
        </filter>
        <filter id="hand" x="-10%" y="-10%" width="120%" height="120%">
          {/* Linija blago „diše“ svakih 6 kadrova, kao crtež rukom. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.007" numOctaves="1" seed={1 + (Math.floor(frame / 6) % 3)} />
          <feDisplacementMap in="SourceGraphic" scale={12 * (1 - morph)} />
        </filter>
        <radialGradient id="vignette" r="0.75">
          <stop offset="0.55" stopColor="#6b5a3a" stopOpacity="0" />
          <stop offset="1" stopColor="#6b5a3a" stopOpacity="0.22" />
        </radialGradient>
        {/* Rupa u papiru kroz koju se vidi 3D objekat. */}
        <mask id="hole">
          <rect width={width} height={height} fill="white" />
          <circle cx={center[0]} cy={center[1]} r={radius} fill="black" />
        </mask>
      </defs>
      <g mask="url(#hole)">
        <rect width={width} height={height} fill="#f4efe4" />
        <rect width={width} height={height} filter="url(#grain)" />
        <rect width={width} height={height} fill="url(#vignette)" />
      </g>
      <g filter="url(#hand)" strokeLinecap="round" fill="none" opacity={1 - linear(morph, 0.3, 0.85)}>
        {drawn.map(({ a, b, t }, index) =>
          t > 0 ? (
            <g key={index} stroke="#3a3f45">
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth="4.2" opacity="0.85" />
              <line x1={a[0] - 3} y1={a[1] + 2.5} x2={b[0] + 4} y2={b[1] - 2.5} strokeWidth="1.8" opacity="0.5" />
            </g>
          ) : null,
        )}
        {note > 0 &&
          notes.map(({ label, line }) => {
            const [a, b] = line.map(project)
            const end = along([a, b], note)
            return (
              <g key={label}>
                <line x1={a[0]} y1={a[1]} x2={end[0]} y2={end[1]} stroke="#1b577e" strokeWidth="3" />
                <text
                  transform={`translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`}
                  y="54"
                  textAnchor="middle"
                  fontFamily={HAND}
                  fontWeight="600"
                  fontSize="62"
                  fill="#1b577e"
                  opacity={linear(note, 0.4, 1)}
                >
                  {label}
                </text>
              </g>
            )
          })}
      </g>
      <Pencil at={tip} leave={linear(frame, T.draw[1], T.draw[1] + 14)} scale={1.5} />
    </svg>
  )
}

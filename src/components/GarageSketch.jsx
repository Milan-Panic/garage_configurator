// Lagana skica objekta dok se 3D prikaz učitava: izometrijski crtež iz mera, krova i vrata,
// bez three.js, pa se pojavi odmah. Ugao gledanja je kao „Ugao“ u konfiguratoru: spreda i zdesna.

const COS = Math.cos(Math.PI / 6)
const SIN = 0.5

function topOf(roof, width, length, height) {
  const kind = roof?.kind || 'flat'
  const slope = kind === 'flat' ? 0 : Math.tan(((roof?.pitch || 0) * Math.PI) / 180)
  return (x, z) => {
    if (!slope) return height
    if (kind === 'mono') {
      if (roof.fall === 'front') return height + (length / 2 - z) * slope
      if (roof.fall === 'back') return height + (z + length / 2) * slope
      if (roof.fall === 'left') return height + (x + width / 2) * slope
      return height + (width / 2 - x) * slope
    }
    if (roof.ridge === 'width') return height + (length / 2 - Math.abs(z)) * slope
    return height + (width / 2 - Math.abs(x)) * slope
  }
}

export function GarageSketch({ dimensions, roof, door, units = 1, className = '' }) {
  const width = (dimensions?.width || 6) * Math.max(1, units || 1)
  const length = dimensions?.length || 6
  const height = dimensions?.height || 2.6
  const top = topOf(roof, width, length, height)
  const duo = roof?.kind === 'duo'
  const ridgeWidth = duo && roof.ridge === 'width'
  const ridgeLength = duo && !ridgeWidth
  const hw = width / 2
  const hl = length / 2

  // Tačka u prostoru (x desno, y gore, z napred) u tačku na slici.
  const project = ([x, y, z]) => [(x - z) * COS, (x + z) * SIN - y]
  const at = (x, z) => [x, top(x, z), z]

  const front = [[-hw, 0, hl], [hw, 0, hl], at(hw, hl), ...(ridgeLength ? [at(0, hl)] : []), at(-hw, hl)]
  const right = [[hw, 0, hl], [hw, 0, -hl], at(hw, -hl), ...(ridgeWidth ? [at(hw, 0)] : []), at(hw, hl)]
  const roofs = ridgeLength
    ? [
        [at(-hw, -hl), at(0, -hl), at(0, hl), at(-hw, hl)],
        [at(0, -hl), at(hw, -hl), at(hw, hl), at(0, hl)],
      ]
    : ridgeWidth
      ? [
          [at(-hw, -hl), at(hw, -hl), at(hw, 0), at(-hw, 0)],
          [at(-hw, 0), at(hw, 0), at(hw, hl), at(-hw, hl)],
        ]
      : [[at(-hw, -hl), at(hw, -hl), at(hw, hl), at(-hw, hl)]]

  const openings = []
  if (door && (door.wall || 'front') === 'front' && door.width) {
    const x0 = (door.along || 0) - door.width / 2
    const x1 = x0 + door.width
    openings.push([[x0, 0, hl], [x1, 0, hl], [x1, door.height || 2.1, hl], [x0, door.height || 2.1, hl]])
  }

  const shapes = [
    { points: front, fill: '#e7e5e4' },
    { points: right, fill: '#c8c4c0' },
    ...openings.map((points) => ({ points, fill: '#8a837d' })),
    ...roofs.map((points, index) => ({ points, fill: index === roofs.length - 1 ? '#57534e' : '#6b6560' })),
  ].map((shape) => ({ ...shape, flat: shape.points.map(project) }))

  const all = shapes.flatMap((shape) => shape.flat)
  const xs = all.map((point) => point[0])
  const ys = all.map((point) => point[1])
  const pad = Math.max(width, length) * 0.12
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad
  const viewBox = `${minX} ${minY} ${Math.max(...xs) - minX + pad} ${Math.max(...ys) - minY + pad}`

  return (
    <svg viewBox={viewBox} className={className} aria-hidden="true">
      {/* Senka na tlu ispod objekta. */}
      <polygon
        points={[[-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl]].map(project).map((point) => point.join(',')).join(' ')}
        fill="#78716c"
        opacity="0.18"
        transform={`translate(${pad * 0.25} ${pad * 0.15})`}
      />
      {shapes.map((shape, index) => (
        <polygon
          key={index}
          points={shape.flat.map((point) => point.join(',')).join(' ')}
          fill={shape.fill}
          stroke="#57534e"
          strokeWidth="1.2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  )
}

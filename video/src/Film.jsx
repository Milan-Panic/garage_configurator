import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { cameraAt, layoutOf, projector } from './camera.js'
import { CONDENSED } from './fonts.js'
import { sceneAt } from './scene.js'
import { EndCard, Header, Panel } from './Site.jsx'
import { Sketch } from './Sketch.jsx'
import { linear, ramp, T } from './timeline.js'
import { World } from './World.jsx'

const CAPTIONS = [
  [T.orbit[0] + 24, T.orbit[1] - 60, 'Obiđi ga sa svih strana'],
  [T.enter[0] + 30, T.look[1] - 14, 'Uđi i pogledaj iznutra'],
]

export function Film() {
  const frame = useCurrentFrame()
  const { width, height } = useVideoConfig()
  const { portrait, header, panel } = layoutOf(width, height)
  const { scene, price } = sceneAt(frame)
  const camera = cameraAt(frame, width, height)
  const center = projector(camera, width, height)([0, 1.4, 0])

  const slide = (enter, leave) => ramp(frame, T.site + enter, T.site + enter + 28) * (1 - ramp(frame, T.yard + leave, T.yard + leave + 24)) + ramp(frame, T.back + 14 + enter, T.back + 42 + enter)
  const top = slide(8, 4)
  const side = slide(14, 0)

  return (
    <AbsoluteFill style={{ background: '#f4efe4' }}>
      {frame >= T.site && frame < T.end + 21 && <World frame={frame} width={width} height={height} camera={camera} scene={scene} />}
      {frame < T.site + 41 && <Sketch frame={frame} width={width} height={height} camera={camera} scene={scene} center={center} />}

      {CAPTIONS.map(([from, to, text]) => (
        <div key={text} style={{ position: 'absolute', left: 0, right: 0, bottom: portrait ? 470 : 90, textAlign: 'center', opacity: linear(frame, from, from + 12) * (1 - linear(frame, to - 12, to)) }}>
          <span style={{ background: '#1f252a', color: 'white', fontFamily: CONDENSED, fontWeight: 700, fontSize: portrait ? 62 : 58, padding: '12px 32px', borderRadius: 8 }}>{text}</span>
        </div>
      ))}

      {side > 0 && (
        <div style={{ position: 'absolute', ...panel, transform: portrait ? `translateY(${(1 - side) * 100}%)` : `translateX(${(side - 1) * 100}%)` }}>
          <Panel frame={frame} panel={panel} portrait={portrait} scene={scene} price={price} />
        </div>
      )}
      {top > 0 && (
        <div style={{ position: 'absolute', left: 0, top: 0, width, height: header, transform: `translateY(${(top - 1) * 100}%)` }}>
          <Header portrait={portrait} />
        </div>
      )}
      {frame >= T.end && <EndCard frame={frame} portrait={portrait} />}
      <Audio src={staticFile('muzika.wav')} />
    </AbsoluteFill>
  )
}

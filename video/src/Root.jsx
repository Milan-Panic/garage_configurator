import { Composition } from 'remotion'
import { Film } from './Film.jsx'
import { T } from './timeline.js'

// Isti film u dva formata: položen za YouTube i uspravan za Instagram.
export function Root() {
  const shared = { component: Film, durationInFrames: T.total, fps: 30 }
  return (
    <>
      <Composition id="youtube" width={1920} height={1080} {...shared} />
      <Composition id="instagram" width={1080} height={1920} {...shared} />
    </>
  )
}

import { Suspense, lazy } from 'react'
import { loadCanvas, loadView } from '../load3d'
import { GarageSketch } from './GarageSketch'

// 3D prikazi koji se učitavaju tek kad zatrebaju (vidi load3d.js).
const View = lazy(() => loadView().then((module) => ({ default: module.GarageView })))
const Editor = lazy(() => loadCanvas().then((module) => ({ default: module.GarageCanvas })))

// Dok se 3D učitava, stoji lagana skica baš tog objekta i pulsira, uz kratku poruku.
function Loading({ className, scene, dimensions, roof, door }) {
  return (
    <div className={`${className} flex flex-col items-center justify-center gap-2 overflow-hidden bg-stone-100`} role="status">
      <GarageSketch
        dimensions={dimensions ?? scene?.dimensions}
        roof={roof ?? scene?.roof}
        door={door ?? scene?.door}
        units={scene?.units}
        className="h-[62%] max-h-80 w-[80%] max-w-xl animate-pulse"
      />
      <span className="flex items-center gap-2 text-sm text-stone-600">
        <span className="size-2 animate-pulse rounded-full bg-accent-500" />
        Učitavam 3D prikaz…
      </span>
    </div>
  )
}

export function GarageView(props) {
  return (
    <Suspense fallback={<Loading {...props} className={props.className ?? 'h-56 w-full'} />}>
      <View {...props} />
    </Suspense>
  )
}

export function GarageCanvas(props) {
  return (
    <Suspense fallback={<Loading {...props} className="absolute inset-0" />}>
      <Editor {...props} />
    </Suspense>
  )
}

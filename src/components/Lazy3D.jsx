import { Suspense, lazy } from 'react'
import { loadCanvas, loadView } from '../load3d'

// 3D prikazi koji se učitavaju tek kad zatrebaju (vidi load3d.js).
const View = lazy(() => loadView().then((module) => ({ default: module.GarageView })))
const Editor = lazy(() => loadCanvas().then((module) => ({ default: module.GarageCanvas })))

function Loading({ className }) {
  return (
    <div className={`${className} flex items-center justify-center bg-stone-200/70`} role="status">
      <span className="flex items-center gap-2 text-sm text-stone-600">
        <span className="size-2 animate-pulse rounded-full bg-accent-500" />
        Učitavam 3D prikaz…
      </span>
    </div>
  )
}

export function GarageView(props) {
  return (
    <Suspense fallback={<Loading className={props.className ?? 'h-56 w-full'} />}>
      <View {...props} />
    </Suspense>
  )
}

export function GarageCanvas(props) {
  return (
    <Suspense fallback={<Loading className="absolute inset-0" />}>
      <Editor {...props} />
    </Suspense>
  )
}

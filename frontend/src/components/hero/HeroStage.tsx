import { Suspense, lazy, useEffect, useState } from 'react'
import { useQualityTier } from '../../lib/useQualityTier'

// three.js and the model are a few hundred kilobytes. Splitting them out here
// means a visitor on a phone, or on a machine that measured slow, downloads
// none of it, and everyone gets the rest of the page without waiting on it.
const PizzaScene = lazy(() => import('./PizzaScene'))

/** Rendered instead of the scene on low-end devices, and while it loads. */
function Poster() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="relative aspect-square w-full max-w-[26rem]">
        <div className="absolute inset-[10%] rounded-full bg-black/60 blur-2xl" />
        <img
          src="/textures/pizza-albedo-sm.webp"
          alt=""
          aria-hidden="true"
          width={512}
          height={512}
          // The albedo map is a square, top-down shot of the model. Masking it
          // to a circle crops the backing colour and leaves a clean pizza.
          className="relative h-full w-full object-cover"
          style={{ clipPath: 'circle(46% at 50% 50%)' }}
        />
      </div>
    </div>
  )
}

export default function HeroStage({
  /** 0..1 through the hero's scroll track, written by the parent every frame. */
  progressRef,
  interactive,
  className = '',
}: {
  progressRef: React.RefObject<number>
  /** False on mobile, where the hero does not scrub and 3D is not worth it. */
  interactive: boolean
  className?: string
}) {
  const tier = useQualityTier()
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  // WebGL can be absent (old browsers, blocklisted drivers, some VMs) even on
  // a machine that measured fast, so ask rather than assume.
  const [webgl] = useState(() => {
    if (typeof document === 'undefined') return false
    try {
      const c = document.createElement('canvas')
      return !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      return false
    }
  })

  const use3d = interactive && tier !== 'low' && webgl && !failed

  // A scene that never reports ready has stalled in a way the loader's error
  // callback did not catch. Fall back rather than hold a blank frame forever.
  useEffect(() => {
    if (!use3d || ready) return
    const id = setTimeout(() => setFailed(true), 12_000)
    return () => clearTimeout(id)
  }, [use3d, ready])

  return (
    <div className={`relative ${className}`}>
      {/* The still and the scene cross-fade; they are never both on screen at
        * once. The canvas is transparent wherever the box isn't, so leaving the
        * still visible underneath a live scene shows the flat pizza ghosting
        * through the 3D one, and the scene only reveals itself once every
        * asset is loaded, so nothing is ever seen popping into place. */}
      {use3d && (
        <div
          className={`absolute inset-0 transition-opacity duration-700 ease-out ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Suspense fallback={null}>
            <PizzaScene
              tier={tier}
              progressRef={progressRef}
              onReady={() => setReady(true)}
              onFailed={() => setFailed(true)}
            />
          </Suspense>
        </div>
      )}

      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${
          use3d && ready ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <Poster />
      </div>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Tier } from '../../lib/useQualityTier'

/**
 * The real 3D hero: a textured pizza model lowering itself into a branded box,
 * scrubbed by the page scroll.
 *
 * This module is loaded lazily and only on devices that can run it, see
 * HeroStage, which serves a still image otherwise. Nothing here is in the main
 * bundle.
 *
 * Notes on the choices:
 *  - Lighting is image-based, from an environment map generated at runtime out
 *    of a 16x8 gradient. Three lights and no environment makes a PBR material
 *    look like painted plastic. A real HDRI would be another megabyte. This
 *    costs nothing and gives the cheese something to reflect.
 *  - The box is built from primitives rather than loaded. It is nine boxes, so
 *    a model would be pure download for no fidelity, and generating it means
 *    its colour is the design system's colour rather than whatever the DCC
 *    file happened to ship.
 *  - The loop renders only while the scene is on screen and something is
 *    actually moving, so an idle hero does not sit there burning a core.
 */

const MODEL_URL = '/models/pizza.glb'

// Box proportions, in model units, the pizza is normalised to 1 unit across.
const BOX = 1.16
const WALL_H = 0.15
const THICK = 0.022
const LID_OPEN = -1.82 // radians, just past vertical
// Seconds for the rendered progress to cover ~63% of the distance to the
// scrolled progress.
//
// A mouse wheel arrives in ~100px jumps, so it needs real smoothing to read as
// continuous. A finger does not: touch scrolling is already continuous and
// momentum-driven, and the same smoothing there feels like the scene lagging
// behind the thumb. Touch gets a much shorter constant.
const SCRUB_SMOOTHING_POINTER = 0.12
const SCRUB_SMOOTHING_TOUCH = 0.045

interface Props {
  tier: Tier
  /** 0..1 scroll position through the hero track. */
  progressRef: React.RefObject<number>
  /** Fired once every asset is loaded *and* a first frame has been drawn. */
  onReady?: () => void
  onFailed?: () => void
}

/** Soft radial blob, used as a fake contact shadow and as the lid print. */
function makeCanvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  draw(ctx, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * A tiny equirectangular gradient, prefiltered into an environment map.
 * Warm from above (the oven), cool and dark below (the table).
 */
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 16
  const h = 8
  const data = new Float32Array(w * h * 4)
  const top = new THREE.Color(0xfff1e0)
  const mid = new THREE.Color(0xffb27a)
  const bottom = new THREE.Color(0x0e1014)
  const c = new THREE.Color()

  for (let y = 0; y < h; y++) {
    const t = y / (h - 1)
    if (t < 0.5) c.copy(top).lerp(mid, t * 2)
    else c.copy(mid).lerp(bottom, (t - 0.5) * 2)
    // A brighter band on one side gives the highlights somewhere to come from.
    for (let x = 0; x < w; x++) {
      const key = 1 + 0.9 * Math.max(0, Math.cos(((x / w) * 2 - 0.55) * Math.PI))
      const i = (y * w + x) * 4
      data[i] = c.r * key
      data[i + 1] = c.g * key
      data[i + 2] = c.b * key
      data[i + 3] = 1
    }
  }

  const src = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  src.mapping = THREE.EquirectangularReflectionMapping
  src.needsUpdate = true

  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromEquirectangular(src).texture
  pmrem.dispose()
  src.dispose()
  return env
}

/** The pizza box: a base, four walls and a hinged lid. */
function makeBox(): { group: THREE.Group; lid: THREE.Group; materials: THREE.Material[] } {
  const group = new THREE.Group()

  // Pale, not dark. A charcoal box on a near-black page is a silhouette with
  // nothing to catch the light, it reads as a hole rather than an object.
  // A bone-white box separates cleanly from the background and lets the
  // pizza's warmth be the only colour in the frame.
  const outside = new THREE.MeshStandardMaterial({
    color: 0xe8e5df,
    roughness: 0.78,
    metalness: 0,
  })
  const inside = new THREE.MeshStandardMaterial({
    color: 0xcfc9bd,
    roughness: 0.92,
    metalness: 0,
  })

  const half = BOX / 2

  const base = new THREE.Mesh(new THREE.BoxGeometry(BOX, THICK, BOX), outside)
  base.position.y = -THICK / 2
  group.add(base)

  // Four walls, standing on the base.
  const wallGeoZ = new THREE.BoxGeometry(BOX, WALL_H, THICK)
  const wallGeoX = new THREE.BoxGeometry(THICK, WALL_H, BOX - THICK * 2)
  const walls: [THREE.BoxGeometry, number, number][] = [
    [wallGeoZ, 0, -half + THICK / 2],
    [wallGeoZ, 0, half - THICK / 2],
  ]
  for (const [geo, x, z] of walls) {
    const m = new THREE.Mesh(geo, inside)
    m.position.set(x, WALL_H / 2, z)
    group.add(m)
  }
  for (const x of [-half + THICK / 2, half - THICK / 2]) {
    const m = new THREE.Mesh(wallGeoX, inside)
    m.position.set(x, WALL_H / 2, 0)
    group.add(m)
  }

  // The lid hangs off a pivot at the top of the back wall, so rotating the
  // pivot swings it shut without any position maths.
  const lid = new THREE.Group()
  lid.position.set(0, WALL_H, -half)

  const print = makeCanvasTexture((ctx, size) => {
    ctx.fillStyle = '#e8e5df'
    ctx.fillRect(0, 0, size, size)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    // The same emoji the site uses as its mark, drawn by the platform's emoji
    // font, so it is whatever the visitor's OS ships.
    ctx.font = `${size * 0.17}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`
    ctx.fillText('\u{1F355}', size / 2, size * 0.36)

    ctx.font = `800 ${size * 0.082}px Outfit, system-ui, sans-serif`
    ctx.fillStyle = '#17181c'
    ctx.fillText('SLICE', size / 2, size * 0.53)
    ctx.fillStyle = '#e8542a'
    ctx.fillText('OVERFLOW', size / 2, size * 0.615)

    ctx.font = `600 ${size * 0.026}px Inter, system-ui, sans-serif`
    ctx.fillStyle = 'rgba(23,24,28,0.5)'
    ctx.letterSpacing = `${size * 0.012}px`
    ctx.fillText('WOOD-FIRED · DELIVERED HOT', size / 2, size * 0.7)
  }, 512)

  const lidTop = new THREE.MeshStandardMaterial({ map: print, roughness: 0.7, metalness: 0 })
  const lidPanel = new THREE.Mesh(
    new THREE.BoxGeometry(BOX, THICK, BOX),
    // Order: +x, -x, +y, -y, +z, -z, only the top face gets the print.
    [outside, outside, lidTop, inside, outside, outside],
  )
  lidPanel.position.set(0, THICK / 2, BOX / 2)
  lid.add(lidPanel)

  // A short lip on the lid's front edge, which is what makes a closed box read
  // as a pizza box rather than a briefcase.
  const lip = new THREE.Mesh(new THREE.BoxGeometry(BOX, WALL_H * 0.75, THICK), outside)
  lip.position.set(0, -WALL_H * 0.3, BOX + THICK / 2)
  lid.add(lip)

  group.add(lid)

  return { group, lid, materials: [outside, inside, lidTop] }
}

export default function PizzaScene({ tier, progressRef, onReady, onFailed }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)

  // Held in refs, not read from the closure: these props are new arrow
  // functions on every parent render, and depending on them would dispose and
  // rebuild the entire WebGL scene each time one changed identity.
  const onReadyRef = useRef(onReady)
  const onFailedRef = useRef(onFailed)
  onReadyRef.current = onReady
  onFailedRef.current = onFailed

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const high = tier === 'high'
    let disposed = false

    // --- renderer -------------------------------------------------------
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: window.devicePixelRatio < 2,
        alpha: true,
        powerPreference: 'high-performance',
        // Only in dev, and only so a forced frame can be read back for
        // checking. It costs a buffer copy every frame, so production does
        // without it.
        preserveDrawingBuffer: import.meta.env.DEV,
      })
    } catch {
      return // No WebGL. HeroStage's poster is already behind us.
    }
    // A phone at devicePixelRatio 3 rendering at 1.5 is being upscaled twice
    // over, which is what reads as a blurry render. 2 is the point past which
    // more pixels stop being visible. The frame-time probe is what protects a
    // slow device, not a permanently soft image.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'

    // --- scene ----------------------------------------------------------
    const scene = new THREE.Scene()
    const env = makeEnvironment(renderer)
    scene.environment = env

    // The subject changes shape completely over the animation: it starts as a
    // tall open lid with a pizza hovering above it, and ends as a flat closed
    // box. One fixed framing either crops the lid or strands the closed box in
    // an empty frame, so the camera reframes as it goes, which is what an
    // operator would do.
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
    const lookAt = new THREE.Vector3(0, 0.62, 0)
    camera.position.set(0, 2.0, 3.55)
    camera.lookAt(lookAt)

    // A warm key from above-left, and a cool rim from behind to lift the box
    // off the page background.
    const key = new THREE.DirectionalLight(0xfff2e6, 2.4)
    key.position.set(-1.9, 3.0, 2.0)
    scene.add(key)
    // Cool and from behind, so the near edges of a pale box still separate
    // from a near-black page.
    const rim = new THREE.DirectionalLight(0x9db8ff, 1.5)
    rim.position.set(2.2, 1.4, -2.4)
    scene.add(rim)
    const fill = new THREE.HemisphereLight(0xfff4ea, 0x39404d, 1.1)
    scene.add(fill)

    // The whole arrangement, so idle motion and parallax move one object.
    const stage = new THREE.Group()
    scene.add(stage)

    const { group: box, lid, materials: boxMaterials } = makeBox()
    stage.add(box)

    // Fake contact shadow: cheaper than a shadow map and softer than one.
    //
    // It has to fade to fully transparent well before the plane's edge AND be
    // small enough to stay inside the frame. Get either wrong and the shadow
    // is cut off by the canvas boundary, which draws a hard straight edge
    // across the page, the scene stops looking like an object floating on the
    // page and starts looking like a rectangle with a picture in it.
    const shadowTex = makeCanvasTexture((ctx, size) => {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
      g.addColorStop(0, 'rgba(0,0,0,0.7)')
      g.addColorStop(0.3, 'rgba(0,0,0,0.34)')
      g.addColorStop(0.62, 'rgba(0,0,0,0.05)')
      g.addColorStop(0.78, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, size, size)
    })
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(BOX * 1.85, BOX * 1.85),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = -THICK - 0.001
    stage.add(shadow)

    // Declared here because the load manager's callback draws the first
    // frame. The body is assigned further down, once the scene exists.
    let draw: (p: number, t: number) => void = () => {}

    // --- pizza ----------------------------------------------------------
    const loader = new GLTFLoader()
    const texLoader = new THREE.TextureLoader()
    const pizzaPivot = new THREE.Group()
    stage.add(pizzaPivot)

    const pizzaMat = new THREE.MeshStandardMaterial({
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 1,
      metalness: 0,
      envMapIntensity: 1.1,
    })

    let pizzaLoaded = false
    const loadedTextures: THREE.Texture[] = []

    // One promise for the whole scene rather than a callback per asset. The
    // stage is only told we are ready when the geometry AND every map is in
    // hand and a first frame has been drawn, otherwise the visitor watches
    // the box appear, then the pizza pop in, then re-skin as its maps arrive,
    // which is exactly what makes a 3D page look like a level streaming in.
    Promise.all([
      loader.loadAsync(MODEL_URL),
      texLoader.loadAsync('/textures/pizza-albedo.webp'),
      texLoader.loadAsync('/textures/pizza-normal.webp'),
      texLoader.loadAsync('/textures/pizza-rough.webp'),
    ])
      .then(([gltf, albedo, normalMap, roughMap]) => {
        if (disposed) {
          for (const t of [albedo, normalMap, roughMap]) t.dispose()
          return
        }
        loadedTextures.push(albedo, normalMap, roughMap)

        albedo.colorSpace = THREE.SRGBColorSpace
        albedo.anisotropy = high ? 8 : 4  // sharper at grazing angles
        pizzaMat.map = albedo
        pizzaMat.normalMap = normalMap
        pizzaMat.roughnessMap = roughMap
        pizzaMat.needsUpdate = true

        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).material = pizzaMat
        })
        // Just inside the box's inner width, the way a real pizza sits in one.
        gltf.scene.scale.setScalar(1.0)
        pizzaPivot.add(gltf.scene)
        pizzaLoaded = true

        // Pose and paint the finished scene before revealing it, so the first
        // frame the visitor sees is the complete one.
        shown = progressRef.current ?? 0
        draw(shown, 0)
        onReadyRef.current?.()
      })
      .catch(() => {
        if (!disposed) onFailedRef.current?.()
      })

    // --- resize ---------------------------------------------------------
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(mount)

    // --- pointer parallax ------------------------------------------------
    // Small, and only on a real pointer: it is the cue that sells the scene as
    // dimensional before the visitor has scrolled at all.
    const pointer = { x: 0, y: 0 }
    const target = { x: 0, y: 0 }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      target.x = (e.clientX / window.innerWidth - 0.5) * 2
      target.y = (e.clientY / window.innerHeight - 0.5) * 2
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })

    // --- visibility -------------------------------------------------------
    let onScreen = true
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting
      },
      { threshold: 0 },
    )
    io.observe(mount)

    // --- loop -------------------------------------------------------------
    const clock = new THREE.Clock()
    let raf = 0
    // The rendered progress chases the scrolled one rather than snapping to
    // it. A wheel notch is a jump of ~100px, which on a track this short is a
    // large fraction of the whole animation, so scrubbing the raw value steps
    // visibly however linear the mapping is. Easing towards the target over a
    // few frames turns those jumps into continuous motion, and costs nothing.
    let shown = progressRef.current ?? 0
    let elapsed = 0
    const smoothing = window.matchMedia('(pointer: coarse)').matches
      ? SCRUB_SMOOTHING_TOUCH
      : SCRUB_SMOOTHING_POINTER

    const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

    // Posing and drawing are split from the rAF scheduling so a single frame
    // can be forced on demand, which is how the scene is checked in dev
    // without depending on the tab actually compositing.
    draw = (p: number, t: number) => {

      // Three beats, matching the copy: the pizza drops in, the lid shuts, the
      // camera eases back off the sealed box.
      //
      // Every one of these maps LINEARLY from scroll position. An ease-out on
      // the drop looks right when it plays on a timeline, but this is scrubbed:
      // it front-loaded the motion so hard that the first wheel notch covered
      // 84% of the descent and the next covered 8%. Scrubbed animation wants a
      // straight mapping, and the smoothing in the render loop supplies the
      // easing instead.
      const drop = clamp01(p / 0.5)
      const close = clamp01((p - 0.5) / 0.34)
      const settle = clamp01((p - 0.84) / 0.16)

      if (pizzaLoaded) {
        // Starts high enough to read as "about to land", low enough to stay
        // on screen, the opening frame has to show a pizza, not an empty box.
        pizzaPivot.position.y = THICK + (1 - drop) * 0.92
        pizzaPivot.rotation.y = (1 - drop) * -1.15 + Math.sin(t * 0.25) * 0.03
        const s = 1 + (1 - drop) * 0.05
        pizzaPivot.scale.setScalar(s)
        // Fade the pizza out as the lid seals it away, so it never shows
        // through the closing gap.
        pizzaMat.opacity = 1 - close * close
        pizzaMat.transparent = close > 0
      }

      lid.rotation.x = LID_OPEN * (1 - close)

      // Idle life: a slow turn, plus the pointer parallax.
      pointer.x += (target.x - pointer.x) * 0.05
      pointer.y += (target.y - pointer.y) * 0.05
      stage.rotation.y = -0.42 + drop * 0.2 + close * 0.14 + pointer.x * 0.16 + Math.sin(t * 0.2) * 0.02
      stage.rotation.x = pointer.y * 0.06
      stage.position.y = Math.sin(t * 0.55) * 0.012 - settle * 0.03

      // Track down and in as the lid comes over. The end pose climbs to a
      // steeper angle rather than a shallower one: once the box is shut, the
      // lid *is* the subject, and at a low angle its print is unreadable.
      // The open lid stands ~1.3 units tall while the shut box is barely 0.2,
      // so no single framing flatters both: it either crops the lid or strands
      // the closed box in an empty frame. The camera starts wide and high
      // enough to hold the lid, then comes in and climbs to a steeper angle, // once the box is shut, the print on the lid *is* the subject, and at a
      // low angle it is unreadable.
      lookAt.y = 0.62 - close * 0.52
      camera.position.y = 2.0 + close * 0.2 + settle * 0.06
      camera.position.z = 3.55 - close * 1.4 + settle * 0.15
      camera.lookAt(lookAt)

      shadow.scale.setScalar(1 + (1 - drop) * 0.12)
      ;(shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 + drop * 0.3

      // The idle turn and the parallax mean there is nearly always something
      // moving, so this renders every frame it is on screen, the visibility
      // gate below is what keeps that from being wasteful.
      renderer.render(scene, camera)
    }

    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (!onScreen) return
      // Clamped so a tab returning from the background does not apply one
      // enormous step. GetDelta is read once, since it also drives the clock.
      const dt = Math.min(0.05, clock.getDelta())
      elapsed += dt
      const target = progressRef.current ?? 0
      // Frame-rate independent exponential smoothing: the same visual easing
      // whether the machine is running at 60, 120 or 30fps.
      shown += (target - shown) * (1 - Math.exp(-dt / smoothing))
      draw(shown, elapsed)
    }
    raf = requestAnimationFrame(frame)

    if (import.meta.env.DEV) {
      ;(window as unknown as { __hero?: unknown }).__hero = { draw, renderer }
    }

    // --- teardown ---------------------------------------------------------
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onPointerMove)

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh) {
          mesh.geometry?.dispose()
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const m of mats) m?.dispose()
        }
      })
      for (const m of boxMaterials) m.dispose()
      for (const t of loadedTextures) t.dispose()
      shadowTex.dispose()
      env.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [tier, progressRef])

  return <div ref={mountRef} className="h-full w-full" aria-hidden="true" />
}

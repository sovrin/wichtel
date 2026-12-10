<script setup lang="ts">
// Snow in two layers. Falling flakes are particles in document space, spawned at the top of the page and drawn on a
// fixed canvas at their scrolled position; the moment one touches anything it
// becomes a cell in a falling-sand grid that covers the whole document. Grid snow falls, slides off slopes, creeps
// sideways once a drift is deep, and is shoved aside by the pointer. On phones, tilting is gravity and shaking knocks
// the snow loose. Page elements are stamped into the grid as solids.

const SURFACES = '.card, .lid, .box, .tag, .gift-box .label, .ground'
const CELL = 3 // css px per grid cell
const DEPTH = 8 // deepest a stack gets; snow landing on a full stack packs down into it
const SLIDE = 0.6 // chance per frame that fresh snow rolls down a diagonal
const SETTLE = 12 // frames of rest after which snow sticks where it is
const AVALANCHE = 0.45 // tilt beyond which even settled snow slides
const PUSH = 7 // pointer radius, in cells
const SHADES = 8
const RAMP = 10000 // ms from the first flakes to full snowfall

type Flake = { x: number, y: number, r: number, vx: number, vy: number, sway: number, phase: number }

// ready: the first frame is drawn, so the page can be shown
const emit = defineEmits<{ ready: [] }>()

const sky = ref<HTMLCanvasElement>()
const ground = ref<HTMLCanvasElement>()
let cleanup = () => {}
onBeforeUnmount(() => cleanup())

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    emit('ready')
    return
  }

  const flakeCanvas = sky.value!
  const gridCanvas = ground.value!
  const fx = flakeCanvas.getContext('2d')!
  const gx = gridCanvas.getContext('2d')!
  const scene = gridCanvas.parentElement!
  const flakes: Flake[] = []
  const born = performance.now()
  type Area = { x0: number, x1: number, y0: number, y1: number }
  let width = 0
  let height = 0
  let pointerX = -1e4
  let pointerY = -1e4
  let last = performance.now()
  let tick = 0
  let raf = 0
  let pointerVX = 0 // how fast the pointer is moving, px per event, decaying
  let pointerVY = 0
  // device sensors: tilt is gravity's sideways pull in screen space (-1..1)
  let tilt = 0
  let tiltTarget = 0
  let sensing = false
  let lastJolt = 0

  // Each bauble is a pendulum on an elastic string. It hangs along gravity (the phone's tilt), sways in the wind,
  // drops in with a bounce, can be flicked by the pointer or shaken, and is solid for the snow.
  type Bauble = { el: HTMLElement, ball: HTMLElement, angle: number, spin: number, stretch: number, bounce: number }
  const baubles: Bauble[] = [...document.querySelectorAll<HTMLElement>('.bauble')].map(el => ({
    el,
    ball: el.querySelector('img')!,
    angle: (Math.random() - 0.5) * 0.4,
    spin: 0,
    stretch: -20 - Math.random() * 20, // start pulled up, so they drop in and bounce
    bounce: 0
  }))

  // ── grid ───────────────────────────────────────────────────────────
  // shortcut: the whole document is simulated every frame; fine for these short pages, cull to the viewport if one gets long.
  let W = 0
  let H = 0
  let cells = new Uint8Array(0) // 1 = snow
  let shade = new Uint8Array(0) // per-cell texture, travels with the cell
  let age = new Uint8Array(0) // frames a cell has rested; fresh snow may still roll, settled snow sticks
  let solid = new Uint8Array(0)
  let run = new Uint16Array(0) // depth of the snow stack under the cell being simulated, per column
  let image: ImageData | undefined
  let pixels = new Uint32Array(0)

  const resizeGrid = () => {
    const w = Math.ceil(scene.scrollWidth / CELL)
    const h = Math.ceil(scene.scrollHeight / CELL)
    if (w === W && h === H) return
    const next = new Uint8Array(w * h)
    const nextShade = new Uint8Array(w * h)
    const nextAge = new Uint8Array(w * h)
    // keep the snow that still fits (mobile toolbars resize the page while scrolling)
    for (let y = 0; y < Math.min(h, H); y++) {
      for (let x = 0; x < Math.min(w, W); x++) {
        next[y * w + x] = cells[y * W + x]!
        nextShade[y * w + x] = shade[y * W + x]!
        nextAge[y * w + x] = age[y * W + x]!
      }
    }
    W = w
    H = h
    cells = next
    shade = nextShade
    age = nextAge
    solid = new Uint8Array(w * h)
    run = new Uint16Array(w)
    gridCanvas.width = w
    gridCanvas.height = h
    gridCanvas.style.width = `${w * CELL}px`
    gridCanvas.style.height = `${h * CELL}px`
    image = gx.createImageData(w, h)
    pixels = new Uint32Array(image.data.buffer)
  }

  const free = (i: number) => !cells[i] && !solid[i]
  const put = (i: number) => {
    cells[i] = 1
    shade[i] = Math.floor(Math.random() * SHADES)
    age[i] = 0
  }
  // loose: the snow was knocked about and has to settle again
  const move = (from: number, to: number, loose = false) => {
    cells[to] = 1
    shade[to] = shade[from]!
    age[to] = loose ? 0 : age[from]!
    cells[from] = 0
  }
  // the first free cell at or above (x, y), within reach
  const freeAbove = (x: number, y: number, reach = 24) => {
    for (let yy = y; yy >= 0 && yy > y - reach; yy--) if (free(yy * W + x)) return yy * W + x
    return -1
  }

  // Make a cell solid; snow that was there is lifted to the first free cell above.
  const solidify = (x: number, y: number) => {
    const i = y * W + x
    solid[i] = 1
    if (cells[i]) {
      cells[i] = 0
      const up = freeAbove(x, y - 1)
      if (up >= 0) put(up)
    }
  }

  // Stamp every visible surface into the solid mask, rounded corners included, then the baubles as discs.
  const stamp = () => {
    solid.fill(0)
    for (const { ball } of baubles) {
      const rect = ball.getBoundingClientRect()
      if (!rect.width) continue
      const r = (ball.offsetWidth * 0.46) / CELL // the sprite's sphere, ignoring the rotated box around it
      const cx = (rect.left + rect.width / 2 + scrollX) / CELL
      const cy = (rect.top + rect.height / 2 + scrollY) / CELL + r * 0.1
      for (let y = Math.max(0, Math.round(cy - r)); y <= Math.min(H - 1, cy + r); y++) {
        const half = Math.sqrt(Math.max(0, r * r - (y - cy) ** 2))
        for (let x = Math.max(0, Math.round(cx - half)); x < Math.min(W, Math.round(cx + half)); x++) solidify(x, y)
      }
    }
    for (const surface of document.querySelectorAll(SURFACES)) {
      const style = getComputedStyle(surface)
      // Fading out (its own opacity) or gone with a faded-out parent (the opened present): no longer solid.
      if (Number(style.opacity) < 1 || surface.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue
      const rect = surface.getBoundingClientRect()
      const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, rect.width / 2, rect.height / 2) / CELL
      const left = (rect.left + scrollX) / CELL
      const right = (rect.right + scrollX) / CELL
      const top = Math.round((rect.top + scrollY) / CELL)
      const bottom = Math.min(H, Math.round((rect.bottom + scrollY) / CELL))
      for (let y = Math.max(0, top); y < bottom; y++) {
        const curve = Math.min(y - top + 0.5, bottom - y - 0.5)
        const inset = curve < radius ? radius - Math.sqrt(radius ** 2 - (radius - curve) ** 2) : 0
        const x0 = Math.max(0, Math.round(left + inset))
        const x1 = Math.min(W, Math.round(right - inset))
        for (let x = x0; x < x1; x++) solidify(x, y)
      }
    }
  }

  // Shove snow out of the pointer's circle, outwards along the line from its centre.
  const shove = () => {
    const px = (pointerX + scrollX) / CELL
    const py = (pointerY + scrollY) / CELL
    if (px < -PUSH || py < -PUSH || px > W + PUSH || py > H + PUSH) return
    for (let y = Math.max(0, Math.floor(py - PUSH)); y <= Math.min(H - 1, py + PUSH); y++) {
      for (let x = Math.max(0, Math.floor(px - PUSH)); x <= Math.min(W - 1, px + PUSH); x++) {
        const i = y * W + x
        const dx = x - px
        const dy = y - py
        const d = Math.hypot(dx, dy)
        if (!cells[i] || d > PUSH) continue
        const ux = d ? dx / d : Math.random() - 0.5
        const uy = d ? dy / d : -1
        for (let step = PUSH - d + 1; step < PUSH + 6; step++) {
          const tx = Math.round(x + ux * step)
          const ty = Math.round(y + uy * step)
          if (tx < 0 || ty < 0 || tx >= W || ty >= H || solid[ty * W + tx]) break
          if (free(ty * W + tx)) {
            move(i, ty * W + tx, true)
            break
          }
        }
      }
    }
  }

  // Snow is sticky, not sand: it falls while nothing holds it, may roll down a slope for a few frames after
  // landing, and then stays put (overhangs included) until it loses its support, is knocked loose, or the
  // phone is tipped far enough for an avalanche.
  const simulate = () => {
    run.fill(0)
    for (let x = 0; x < W; x++) cells[(H - 1) * W + x] = 0 // snow that reaches the bottom of the page is gone
    const downhill = tilt > 0.12 ? 1 : tilt < -0.12 ? -1 : 0
    const avalanche = Math.abs(tilt) > AVALANCHE
    for (let y = H - 2; y >= 0; y--) {
      const ltr = (y + tick) & 1
      for (let n = 0; n < W; n++) {
        const x = ltr ? n : W - 1 - n
        const i = y * W + x
        if (!cells[i]) {
          run[x] = 0
          continue
        }
        const below = i + W
        if (free(below)) {
          move(i, below, true)
          run[x] = 0
          continue
        }
        const fresh = age[i]! < SETTLE
        if (!fresh && !avalanche) {
          run[x] = run[x]! + 1
          continue
        }
        if (fresh && run[x]! >= DEPTH) {
          cells[i] = 0 // packs down into the full stack below
          run[x] = 0
          continue
        }

        let moved = false
        // roll down a diagonal: downhill first when tilted, never uphill once the tilt is clear
        const first = downhill || (Math.random() < 0.5 ? -1 : 1)
        for (const side of downhill && Math.abs(tilt) > 0.35 ? [first] : [first, -first]) {
          const nx = x + side
          if (nx >= 0 && nx < W && free(below + side) && free(i + side) && Math.random() < SLIDE) {
            move(i, below + side)
            moved = true
            break
          }
        }
        // tipped far enough, the surface layer slides along the slope
        if (!moved && avalanche && Math.random() < (Math.abs(tilt) - AVALANCHE) * 1.5) {
          const nx = x + downhill
          if (nx >= 0 && nx < W && free(i + downhill)) {
            move(i, i + downhill)
            moved = true
          }
        }
        if (!moved && age[i]! < 255) age[i] = age[i]! + 1
        run[x] = moved ? 0 : run[x]! + 1
      }
    }
  }

  // A shake knocks settled snow loose: a share of it hops up and sideways, then gravity takes over again.
  // Without an area it's the whole page; with one (in cells) only the snow there.
  const jolt = (dir: number, area: Area = { x0: 0, x1: W, y0: 1, y1: H }) => {
    for (let y = Math.max(1, area.y0); y < Math.min(H, area.y1); y++) {
      for (let x = Math.max(0, area.x0); x < Math.min(W, area.x1); x++) {
        const i = y * W + x
        if (!cells[i] || Math.random() > 0.35) continue
        const tx = x + (dir || (Math.random() < 0.5 ? -1 : 1)) * (1 + Math.floor(Math.random() * 3))
        const ty = y - 1 - Math.floor(Math.random() * 3)
        if (tx >= 0 && tx < W && ty >= 0 && free(ty * W + tx)) move(i, ty * W + tx, true)
      }
    }
  }

  // ── colours ────────────────────────────────────────────────────────
  // Custom properties hold unresolved light-dark() tokens, so let a canvas' computed colours resolve them.
  const colors = { flake: '', top: new Uint32Array(SHADES), deep: new Uint32Array(SHADES), rim: 0 }
  const rgb = (css: string) => (css.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number)
  // ImageData is RGBA in memory, so on little-endian machines a pixel packs as ABGR
  const pack = ([r = 0, g = 0, b = 0]: number[]) => ((255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0
  const mix = (a: number[], b: number[], t: number) => a.map((v, k) => v + (b[k]! - v) * t)
  const readColors = () => {
    const style = getComputedStyle(flakeCanvas)
    const drift = rgb(style.color)
    const line = rgb(style.outlineColor)
    colors.flake = style.borderTopColor
    colors.rim = pack(line)
    for (let s = 0; s < SHADES; s++) {
      colors.top[s] = pack(mix(drift, line, s * 0.012))
      colors.deep[s] = pack(mix(drift, line, 0.08 + s * 0.015))
    }
  }

  const draw = () => {
    if (!image) return
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) pixels[i] = i < W || !cells[i - W] ? colors.top[shade[i]!]! : colors.deep[shade[i]!]!
      else pixels[i] = cells[i + W] ? colors.rim : 0
    }
    gx.putImageData(image, 0, 0)
  }

  // ── flakes ─────────────────────────────────────────────────────────
  // New flakes start just above the top of the document, a little staggered so they don't arrive in a line.
  const spawn = (flake: Partial<Flake> = {}): Flake => {
    const r = 0.8 + Math.random() ** 2 * 2.2
    return Object.assign(flake, {
      x: Math.random() * W * CELL,
      y: -10 - Math.random() * 60,
      r,
      vx: 0,
      vy: 0.35 + r * 0.32,
      sway: 0.6 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2
    }) as Flake
  }

  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 2)
    width = innerWidth
    height = innerHeight
    flakeCanvas.width = width * dpr
    flakeCanvas.height = height * dpr
    fx.setTransform(dpr, 0, 0, dpr, 0, 0)
    resizeGrid()
    // as dense as before on screen, but spread down the whole document
    const count = Math.min(1500, Math.round((W * CELL * H * CELL) / 6500))
    while (flakes.length < count) flakes.push(spawn())
    flakes.length = count
  }

  const cellAt = (dx: number, dy: number) => {
    const x = Math.floor(dx / CELL)
    const y = Math.floor(dy / CELL)
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y, i: y * W + x } : undefined
  }

  // Move a flake; once it touches snow or a surface it turns into grid snow where it just was.
  const fly = (f: Flake, t: number, wind: number, dt: number) => {
    const dx = f.x - pointerX - scrollX
    const dy = f.y - pointerY - scrollY
    const d = Math.hypot(dx, dy)
    if (d < 90 && d > 0) {
      const push = (1 - d / 90) * 0.5
      f.vx += (dx / d) * push
      f.y += (dy / d) * push * dt
    }
    f.vx += ((wind + tilt * 1.5) * (f.r / 2) - f.vx) * 0.03 * dt

    const prevX = f.x
    const prevY = f.y
    f.x += (f.vx + Math.sin(t * f.sway + f.phase) * 0.35) * dt
    f.y += f.vy * dt

    const here = cellAt(f.x, f.y)
    if (here && (cells[here.i] || solid[here.i])) {
      const was = cellAt(prevX, prevY)
      if (was) {
        for (let k = 0; k < (f.r > 2 ? 3 : 2); k++) {
          const at = freeAbove(was.x, was.y, 6)
          if (at >= 0) put(at)
        }
      }
      spawn(f)
    } else if (f.y > H * CELL + 10) spawn(f)
    else if (f.x < -10) f.x += W * CELL + 20
    else if (f.x > W * CELL + 10) f.x -= W * CELL + 20
  }

  // Pendulum maths in CSS rotation terms: a positive angle swings the ball to the left.
  const hang = (wind: number, dt: number) => {
    const plumb = -Math.asin(Math.max(-1, Math.min(1, tilt))) // baubles hang along gravity, against the phone's tilt
    for (const b of baubles) {
      const rect = b.ball.getBoundingClientRect()
      if (!rect.width) continue
      const length = Math.max(30, b.el.offsetHeight - rect.height / 2)
      let push = sensing ? 0 : wind * 0.0003
      const d = Math.hypot(pointerX - (rect.left + rect.width / 2), pointerY - (rect.top + rect.height / 2))
      if (d < rect.width * 0.7 + 10) {
        push -= pointerVX * 0.003 // pointer moving right flicks the ball right
        b.bounce += pointerVY * 0.25
      }
      b.spin += (-(0.6 / length) * Math.sin(b.angle - plumb) - b.spin * 0.015 + push) * dt
      b.angle += b.spin * dt
      // the elastic string
      b.bounce += (-0.06 * b.stretch - 0.09 * b.bounce) * dt
      b.stretch = Math.max(-length * 0.5, Math.min(48, b.stretch + b.bounce * dt))
      b.el.style.transform = `rotate(${b.angle.toFixed(4)}rad)`
      b.el.style.setProperty('--stretch', `${b.stretch.toFixed(1)}px`)
    }
  }

  // ── loop ───────────────────────────────────────────────────────────
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 16.7, 3)
    last = now
    tick++
    const t = now / 1000
    const wind = Math.sin(t / 7) * 0.45 + Math.sin(t / 2.3) * 0.15

    if (sensing) tilt += (tiltTarget - tilt) * 0.1 * dt
    hang(wind, dt)
    pointerVX *= 0.6
    pointerVY *= 0.6

    stamp()
    shove()
    simulate()
    // it starts to snow: a few flakes first, easing in to the full count
    const falling = flakes.slice(0, Math.ceil(flakes.length * Math.min(1, (now - born) / RAMP) ** 2))
    for (const f of falling) fly(f, t, wind, dt)

    fx.clearRect(0, 0, width, height)
    fx.fillStyle = colors.flake
    // flakes are one or two grid cells, snapped to the same pixel grid the settled snow lives on; only those on screen are drawn
    for (const f of falling) {
      const y = Math.floor(f.y / CELL) * CELL - scrollY
      if (y < -CELL * 2 || y > height) continue
      const size = f.r > 2 ? CELL * 2 : CELL
      fx.fillRect(Math.floor(f.x / CELL) * CELL - scrollX, y, size, size)
    }
    draw()
    if (tick === 1) emit('ready')

    raf = requestAnimationFrame(frame)
  }

  const onPointer = (e: PointerEvent) => {
    if (pointerX > -1e3) {
      pointerVX = e.clientX - pointerX
      pointerVY = e.clientY - pointerY
    }
    pointerX = e.clientX
    pointerY = e.clientY
  }
  const onLeave = () => {
    pointerX = pointerY = -1e4
  }
  // a finger stops pushing when it lifts; a mouse keeps hovering
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') onLeave()
  }

  // Screen-space sideways gravity from the phone's attitude, whichever way the screen is turned.
  const onOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null) return
    const angle = screen.orientation?.angle ?? 0
    const deg = angle === 90 ? -e.beta : angle === 270 || angle === -90 ? e.beta : angle === 180 ? -e.gamma : e.gamma
    tiltTarget = Math.sin((Math.max(-60, Math.min(60, deg)) * Math.PI) / 180)
    sensing = true
  }
  const onMotion = (e: DeviceMotionEvent) => {
    const a = e.acceleration
    if (!a || a.x === null || a.y === null) return
    const force = Math.hypot(a.x, a.y, a.z ?? 0)
    if (force < 14 || performance.now() - lastJolt < 250) return
    lastJolt = performance.now()
    rattle(force, Math.sign(a.x))
  }
  const rattle = (force: number, dir = 0) => {
    jolt(dir)
    for (const b of baubles) {
      b.spin += (Math.random() - 0.5) * Math.min(force, 30) * 0.006
      b.bounce += (Math.random() - 0.3) * Math.min(force, 30) * 0.5
    }
  }
  // the page can shake the scene too, e.g. when the gift is unwrapped
  const onRattle = () => rattle(24)
  // one element shakes (the unopened present): loosen only the snow on and around it
  const onJolt = (event: Event) => {
    const rect = (event as CustomEvent<Element>).detail.getBoundingClientRect()
    jolt(0, {
      x0: Math.floor((rect.left + scrollX) / CELL) - 2,
      x1: Math.ceil((rect.right + scrollX) / CELL) + 2,
      y0: Math.floor((rect.top + scrollY) / CELL) - DEPTH * 2,
      y1: Math.ceil((rect.bottom + scrollY) / CELL)
    })
  }
  const listen = () => {
    addEventListener('deviceorientation', onOrientation)
    addEventListener('devicemotion', onMotion)
  }
  // iOS hands out motion data only after asking, and only while handling a finished tap (touchend or click count
  // as user activation, pointerdown does not). Keep offering until the person has answered.
  type Asks = { requestPermission?: () => Promise<'granted' | 'denied'> }
  const orientationEvent = DeviceOrientationEvent as unknown as Asks
  const motionEvent = DeviceMotionEvent as unknown as Asks
  const mustAsk = typeof orientationEvent.requestPermission === 'function'
  let asking = false
  const stopAsking = () => {
    removeEventListener('touchend', askOnTap)
    removeEventListener('click', askOnTap)
  }
  const askOnTap = () => {
    if (asking) return
    asking = true
    Promise.all([orientationEvent.requestPermission!(), motionEvent.requestPermission?.()])
      .then(([orientation]) => {
        stopAsking() // answered, either way
        if (orientation === 'granted') listen()
      })
      .catch(() => {}) // not counted as a tap (e.g. a scroll): try again on the next one
      .finally(() => (asking = false))
  }
  const scheme = matchMedia('(prefers-color-scheme: dark)')
  const observer = new ResizeObserver(resize)

  readColors()
  resize()
  observer.observe(scene)
  addEventListener('resize', resize)
  addEventListener('pointermove', onPointer, { passive: true })
  document.addEventListener('pointerleave', onLeave)
  addEventListener('pointerup', onUp)
  addEventListener('pointercancel', onUp)
  scheme.addEventListener('change', readColors)
  addEventListener('wichtel:rattle', onRattle)
  addEventListener('wichtel:jolt', onJolt)
  if (mustAsk) {
    addEventListener('touchend', askOnTap)
    addEventListener('click', askOnTap)
  } else {
    listen()
  }
  raf = requestAnimationFrame(frame)

  cleanup = () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    removeEventListener('resize', resize)
    removeEventListener('pointermove', onPointer)
    document.removeEventListener('pointerleave', onLeave)
    removeEventListener('pointerup', onUp)
    removeEventListener('pointercancel', onUp)
    stopAsking()
    removeEventListener('deviceorientation', onOrientation)
    removeEventListener('devicemotion', onMotion)
    scheme.removeEventListener('change', readColors)
    removeEventListener('wichtel:rattle', onRattle)
    removeEventListener('wichtel:jolt', onJolt)
    for (const { el } of baubles) {
      el.style.removeProperty('transform')
      el.style.removeProperty('--stretch')
    }
  }
})
</script>

<template>
  <canvas
    ref="ground"
    class="drifts"
    aria-hidden="true"
  />
  <canvas
    ref="sky"
    class="snow"
    aria-hidden="true"
  />
</template>

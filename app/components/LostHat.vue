<script setup lang="ts">
// The Wichtel's hat once it's knocked off: a small 2D body in page coordinates. Gravity pulls it down, it bounces
// off the page's surfaces (the ones the snow lands on, minus the speech bubble) and the edges of the page. It is a
// triangle, collides by its rotated outline, and comes to rest on whichever of its three sides is nearest the floor. Drag it to throw it around; a click without dragging, or dropping it on the Wichtel, hands it back.
const props = defineProps<{ from: { x: number, y: number }, side: number, home?: HTMLElement | null }>()
const emit = defineEmits<{ back: [] }>()

const SURFACES = '.card, .lid, .box, .tag, .gift-box .label, .ground'
const GRAVITY = 0.45 // px per frame², at 60 fps
const BOUNCE = 0.35 // share of speed kept when hitting something
const FRICTION = 0.85 // share of sideways speed kept per frame while resting on a surface
const AIR = 0.995

const el = useTemplateRef('el')
const body = { x: props.from.x, y: props.from.y, vx: props.side * (3 + Math.random() * 2), vy: -9, angle: 0, spin: props.side * 0.3 }
let drag: { id: number, dx: number, dy: number, moved: number, lastX: number, lastY: number } | undefined
let raf = 0
let last = 0

// The sprite is 15x11 pixels: tip at the top middle, brim corners at the bottom. Rotation turns it about the
// element's centre, like the CSS transform does.
const TRIANGLE = [[7.5, 0], [1, 11], [14, 11]] as const
const CENTROID = [7.5, 22 / 3] as const

// The rotated triangle's bounding box and centroid, as offsets from body.x/y.
const outline = () => {
  const w = el.value!.offsetWidth
  const k = w / 15
  const [cx, cy] = [w / 2, (11 * k) / 2]
  const [cos, sin] = [Math.cos(body.angle), Math.sin(body.angle)]
  const turn = ([x, y]: readonly [number, number]) => [cx + (x * k - cx) * cos - (y * k - cy) * sin, cy + (x * k - cx) * sin + (y * k - cy) * cos]
  const points = TRIANGLE.map(turn)
  const xs = points.map(point => point[0]!)
  const ys = points.map(point => point[1]!)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), middle: turn(CENTROID)[0]! }
}

// The three resting angles: brim down, or lying on either slanted side (that side's normal pointing down).
const SIDE = Math.PI / 2 + Math.atan2(6.5, 11)
const RESTS = [0, SIDE, -SIDE]
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
// how far to turn to the nearest resting angle
const toRest = () => RESTS.map(rest => wrap(rest - body.angle)).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))

// Every surface as a rectangle in page coordinates.
const surfaces = () => [...document.querySelectorAll<HTMLElement>(SURFACES)]
  .filter(s => s.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false)
  .map((s) => {
    const r = s.getBoundingClientRect()
    return { left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY }
  })

const step = (dt: number) => {
  const page = document.documentElement

  if (!drag) {
    body.vy += GRAVITY * dt
    body.vx *= AIR ** dt
    body.x += body.vx * dt
    body.y += body.vy * dt
  }

  const box = outline()
  let resting = false
  // how far the surfaces it stands on reach: with its centroid past that, it tips over the edge
  let supportLeft = Infinity
  let supportRight = -Infinity
  // Push the hat's outline out of each surface it overlaps, along the shallower axis, and bounce. While held it
  // passes over them freely; it's dropped on top instead (see lift).
  for (const s of drag ? [] : surfaces()) {
    const left = body.x + box.left
    const top = body.y + box.top
    const overlapX = Math.min(body.x + box.right, s.right) - Math.max(left, s.left)
    const overlapY = Math.min(body.y + box.bottom, s.bottom) - Math.max(top, s.top)
    if (overlapX <= 0 || overlapY <= 0) continue
    if (overlapY < overlapX) {
      const above = top + (box.bottom - box.top) / 2 < (s.top + s.bottom) / 2
      body.y += above ? -overlapY : overlapY
      if (above ? body.vy > 0 : body.vy < 0) body.vy = -body.vy * BOUNCE
      if (above) {
        resting = true
        supportLeft = Math.min(supportLeft, s.left)
        supportRight = Math.max(supportRight, s.right)
      }
    } else {
      const toLeft = left + (box.right - box.left) / 2 < (s.left + s.right) / 2
      body.x += toLeft ? -overlapX : overlapX
      if (toLeft ? body.vx > 0 : body.vx < 0) body.vx = -body.vx * BOUNCE
    }
  }

  const middle = body.x + box.middle
  if (resting && !drag && (middle < supportLeft || middle > supportRight)) {
    // past its tipping point: roll over the edge and slide off instead of settling
    const side = middle < supportLeft ? -1 : 1
    resting = false
    body.vx += side * 0.35 * dt
    body.spin = side * Math.min(Math.abs(body.spin) + 0.02 * dt, 0.25)
  }

  // The page's edges are walls: it never leaves the page.
  if (body.x + box.left < 0 || body.x + box.right > page.scrollWidth) {
    body.x = Math.max(-box.left, Math.min(page.scrollWidth - box.right, body.x))
    body.vx = -body.vx * BOUNCE
    body.spin = -body.spin
  }
  if (body.y + box.top < 0) {
    body.y = -box.top
    body.vy = Math.abs(body.vy) * BOUNCE
  }
  if (body.y + box.bottom > page.scrollHeight) {
    body.y = page.scrollHeight - box.bottom
    body.vy = -Math.abs(body.vy) * BOUNCE
    resting = true
  }

  if (resting && !drag) {
    // on something: slow down, stop bouncing, and roll onto the nearest of its three sides
    body.vx *= FRICTION ** dt
    if (Math.abs(body.vy) < 1) body.vy = 0
    body.spin = toRest() * 0.15
  } else if (!drag) {
    body.spin *= 0.99 ** dt
  }
  body.angle += body.spin * dt
}

const render = () => {
  el.value!.style.transform = `translate(${body.x}px, ${body.y}px) rotate(${body.angle}rad)`
}

const frame = (now: number) => {
  step(Math.min((now - last) / 16.7, 3))
  last = now
  render()
  raf = requestAnimationFrame(frame)
}

const onDown = (e: PointerEvent) => {
  el.value!.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, dx: e.pageX - body.x, dy: e.pageY - body.y, moved: 0, lastX: e.pageX, lastY: e.pageY }
  body.vx = body.vy = 0
}
const onMove = (e: PointerEvent) => {
  if (!drag || e.pointerId !== drag.id) return
  drag.moved += Math.hypot(e.pageX - drag.lastX, e.pageY - drag.lastY)
  // the pointer's speed becomes the throw
  body.vx = (e.pageX - drag.lastX) * 0.6
  body.vy = (e.pageY - drag.lastY) * 0.6
  body.spin = body.vx * 0.01
  body.x = e.pageX - drag.dx
  body.y = e.pageY - drag.dy
  drag.lastX = e.pageX
  drag.lastY = e.pageY
}
const onUp = (e: PointerEvent) => {
  if (!drag || e.pointerId !== drag.id) return
  const click = drag.moved < 5
  drag = undefined
  if (click || overHome()) emit('back')
  else lift()
}
// Let go over a surface: it lands on top of it rather than inside. Repeats in case that puts it in the one above.
const lift = () => {
  const box = outline()
  for (const s of surfaces().sort((a, b) => b.top - a.top)) {
    const inside = body.x + box.right > s.left && body.x + box.left < s.right
      && body.y + box.bottom > s.top && body.y + box.top < s.bottom
    if (inside) body.y = s.top - box.bottom
  }
}
// dropped with its middle on (or just around) the Wichtel
const overHome = () => {
  const target = props.home?.getBoundingClientRect()
  const hat = el.value!.getBoundingClientRect()
  if (!target) return false
  const x = hat.left + hat.width / 2
  const y = hat.top + hat.height / 2
  return x > target.left - 16 && x < target.right + 16 && y > target.top - 24 && y < target.bottom + 8
}

// keyboard: Enter or Space hands it back
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('back')
  }
}
// a shake (or the gift being unwrapped) kicks the hat about
const onRattle = () => {
  body.vy -= 6 + Math.random() * 4
  body.vx += (Math.random() - 0.5) * 8
  body.spin += (Math.random() - 0.5) * 0.4
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // no flight: let it drop where it lands, simulated ahead and drawn once, settled
    body.vx = body.vy = body.spin = 0
    for (let n = 0; n < 600; n++) step(1)
    body.angle += toRest()
    render()
    return
  }
  addEventListener('wichtel:rattle', onRattle)
  last = performance.now()
  raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  removeEventListener('wichtel:rattle', onRattle)
})
</script>

<template>
  <Teleport to="body">
    <button
      ref="el"
      class="lost-hat"
      type="button"
      aria-label="Hut zurückgeben"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @keydown="onKey"
    >
      <img
        src="/images/pixel/hat.png"
        alt=""
      >
    </button>
  </Teleport>
</template>

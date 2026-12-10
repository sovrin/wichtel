<script setup lang="ts">
import { version } from '~~/package.json'
import gift from '~/assets/images/gift.png'

// The link preview in chat apps: the same for every page, so a shared personal link gives nothing away.
// Chat apps want an absolute image URL.
const { origin } = useRequestURL()
useSeoMeta({
  ogTitle: `Wichteln ${new Date().getFullYear()}`,
  ogDescription: 'Dein Wichtel-Link. Pssst!',
  ogImage: `${origin}/images/pixel/og.png`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Ein Pixel-Wichtel mit Geschenk im Schnee',
  ogType: 'website',
  twitterCard: 'summary_large_image'
})

// The ground's sprites, arranged anew on every load: shuffled into one slot each (so they never overlap), nudged
// within it, trees and snowman mirrored at random. Picked during SSR and handed to the client, so both agree.
// The night sky (dark mode only): a few dozen pixel stars, mostly in the upper part. Every fourth is a bright
// little cross, and every other one of those twinkles.
const stars = useState('stars', () => Array.from({ length: 36 }, (_, n) => ({
  x: Math.random() * 100,
  y: Math.random() ** 1.6 * 85,
  dim: n % 4 === 0 ? 0.9 : 0.35 + Math.random() * 0.35,
  cross: n % 4 === 0,
  twinkle: n % 8 === 0 ? 3 + Math.random() * 4 : 0
})))

// Shown once the font is in and the snow engine has drawn its first frame, so nothing pops in afterwards.
const ready = ref(false)
const reveal = () => document.fonts.ready.then(() => (ready.value = true))

const SPRITES = ['tree', 'tree tree--small', 'tree tree--small', 'snowman', 'house'] as const
const scenery = useState('scenery', () => {
  const order = SPRITES.map(kind => ({ kind, sort: Math.random() })).sort((a, b) => a.sort - b.sort)
  return order.map(({ kind }, slot) => ({
    kind,
    x: ((slot + 0.5 + (Math.random() - 0.5) * 0.4) / order.length) * 100,
    flip: kind !== 'house' && Math.random() < 0.5
  }))
})
</script>

<template>
  <div>
    <!-- three hopping gifts while the page gets ready -->
    <div
      class="loader"
      :class="{ ready }"
      role="status"
      :aria-hidden="ready"
    >
      <div class="gifts">
        <img
          v-for="n in 3"
          :key="n"
          :src="gift"
          alt=""
        >
      </div>
      <p>Die Wichtel packen noch ein …</p>
    </div>
    <div
      class="scene"
      :class="{ ready }"
    >
      <div
        class="sky"
        aria-hidden="true"
      >
        <i
          v-for="(star, n) in stars"
          :key="n"
          :class="{ cross: star.cross, twinkle: star.twinkle }"
          :style="{ left: `${star.x}%`, top: `${star.y}%`, opacity: star.dim, animationDuration: star.twinkle ? `${star.twinkle}s` : undefined }"
        />
      </div>
      <ClientOnly>
        <SnowEngine @ready="reveal" />
      </ClientOnly>
      <!-- a fir garland along the top of the page; the baubles hang from it -->
      <div
        class="garland"
        aria-hidden="true"
      />
      <div
        class="baubles"
        aria-hidden="true"
      >
        <span
          v-for="n in 4"
          :key="n"
          class="bauble"
        ><img
          :src="`/images/pixel/bauble${n}.png`"
          alt=""
        ></span>
      </div>
      <div class="page">
        <main>
          <slot />
        </main>
      </div>
      <!-- The ground the page stands on: the snow settles here, and so does a hat knocked off the Wichtel. -->
      <footer class="ground">
        <div
          class="ground__scenery"
          aria-hidden="true"
        >
          <template
            v-for="(sprite, n) in scenery"
            :key="n"
          >
            <!-- the house, with smoke from its chimney and a light that flickers now and then -->
            <span
              v-if="sprite.kind === 'house'"
              class="house"
              :style="{ left: `clamp(var(--half), ${sprite.x}%, 100% - var(--half))` }"
            >
              <img
                src="/images/pixel/house.png"
                alt=""
              >
              <span class="smoke"><i /><i /><i /></span>
              <span class="light" />
            </span>
            <img
              v-else
              :src="sprite.kind === 'snowman' ? '/images/pixel/snowman.png' : '/images/pixel/tree.png'"
              alt=""
              :class="[sprite.kind, { flip: sprite.flip }]"
              :style="{ left: `clamp(var(--half), ${sprite.x}%, 100% - var(--half))` }"
            >
          </template>
        </div>
        <p>
          Handgewichtelt von <a href="https://kamlowski.com">kamlowski.com</a> · {{ new Date().getFullYear() }} · v{{ version }}
        </p>
      </footer>
    </div>
  </div>
</template>

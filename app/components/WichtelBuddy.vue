<script setup lang="ts">
// The little Wichtel: says one of its lines, and the next one when poked. Poke it too often and it gets grumpy,
// then its hat flies off (LostHat); clicking the hat puts it back.
const props = defineProps<{ lines: string[], cheer?: boolean }>()
const id = useId()
// picked during SSR and handed to the client, so both render the same line
const start = useState(`wichtel-${id}`, () => Math.floor(Math.random() * 1000))
const GRUMPY = ['Hey! Ich bin doch kein Knopf.', 'Noch einmal und …', 'Ich warne dich!']
const COLD = ['Ohne Hut ist mir kalt.', 'Der liegt jetzt im Schnee. Danke auch.', 'Holst du ihn mir wieder?']
const HAT_OFF = 8 // the poke that knocks the hat off; the three before it are the warnings

const pokes = ref(0)
const said = ref<string>()
const hat = ref<{ from: { x: number, y: number }, side: number }>()
const line = computed(() => said.value ?? props.lines[(start.value + pokes.value) % props.lines.length])
// new lines from the page (the gift was opened) win over whatever it was grumbling about
watch(() => props.lines, () => {
  said.value = undefined
})
const sprite = useTemplateRef('sprite')
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const hop = () => {
  if (still()) return
  sprite.value?.animate(
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)' }, { transform: 'translateY(0)' }],
    { duration: 360, easing: 'steps(6)' }
  )
}

// Knock the hat off: it leaves from the top of the head, flung to one side, and LostHat takes it from there.
const knockHatOff = () => {
  const head = sprite.value!.getBoundingClientRect()
  hat.value = { from: { x: head.left + scrollX, y: head.top + scrollY }, side: Math.random() < 0.5 ? -1 : 1 }
}

const poke = () => {
  pokes.value++
  hop()
  if (hat.value) said.value = COLD[pokes.value % COLD.length]
  else if (pokes.value >= HAT_OFF) {
    said.value = 'Mein Hut! Na super.'
    knockHatOff()
  } else if (pokes.value > HAT_OFF - 4) said.value = GRUMPY[pokes.value - (HAT_OFF - 3)]
  else said.value = undefined
}

const putHatBack = () => {
  hat.value = undefined
  pokes.value = 0
  said.value = 'Ah, viel besser. Danke!'
  hop()
}
</script>

<template>
  <div
    class="wichtel"
    :class="{ cheer }"
  >
    <button
      type="button"
      aria-label="Wichtel anstupsen"
      @click="poke"
    >
      <img
        ref="sprite"
        :src="hat ? '/images/pixel/wichtel-bald.png' : cheer ? '/images/pixel/wichtel-cheer.png' : '/images/pixel/wichtel.png'"
        alt=""
      >
    </button>
    <p
      class="bubble"
      aria-live="polite"
    >
      <span
        :key="line"
        class="say"
      >{{ line }}</span>
    </p>
    <LostHat
      v-if="hat"
      :from="hat.from"
      :side="hat.side"
      :home="sprite"
      @back="putHatBack"
    />
  </div>
</template>

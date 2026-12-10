<script setup lang="ts">
defineProps<{ receiver: string }>()
const emit = defineEmits<{ open: [] }>()
const open = ref(false)

const unwrap = () => {
  open.value = true
  emit('open')
  // once the lid is off, shake the snow and baubles
  setTimeout(() => dispatchEvent(new Event('wichtel:rattle')), 300)
}

// each rattle of the unopened present (it starts every loop of the CSS animation) shakes the snow off its lid
const shakeSnow = (event: AnimationEvent) => {
  if (event.animationName !== 'rattle') return
  dispatchEvent(new CustomEvent('wichtel:jolt', { detail: event.target }))
}
</script>

<template>
  <div
    class="gift"
    :class="{ open }"
  >
    <button
      class="gift-box"
      type="button"
      :aria-expanded="open"
      aria-controls="receiver"
      @click="unwrap"
    >
      <span
        class="wrap"
        aria-hidden="true"
        @animationstart="shakeSnow"
        @animationiteration="shakeSnow"
      >
        <span class="lid"><span class="bow" /></span>
        <span class="box" />
      </span>
      <span class="label">Geschenk auspacken</span>
    </button>
    <p
      id="receiver"
      aria-live="polite"
    >
      <span
        v-if="open"
        class="reveal"
      >
        <span class="muted">Dieses Jahr bist du Wichtel:in für</span>
        <strong class="receiver">{{ receiver }}</strong>
      </span>
    </p>
  </div>
</template>

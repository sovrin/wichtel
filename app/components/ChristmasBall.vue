<script setup lang="ts">
// Picked once on the server, so hydration sees the same ball.
const ball = useState('ball', () => Math.floor(Math.random() * 4) + 1)
</script>

<template>
  <img
    class="ball"
    alt=""
    :src="`/images/ball${ball}.png`"
  >
</template>

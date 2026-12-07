<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const message = computed(() => props.error.statusCode === 500 ? 'Leider ist ein Systemfehler aufgetreten.' : props.error.statusMessage || 'Nichts gefunden!')
</script>

<template>
  <NuxtLayout>
    <article class="stack">
      <h1 class="code">
        {{ error.statusCode }}
      </h1>
      <p class="lead">
        {{ message }}
      </p>
    </article>
  </NuxtLayout>
</template>

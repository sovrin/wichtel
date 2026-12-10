<script setup lang="ts">
defineProps<{ year: number, group?: string }>()
</script>

<template>
  <header class="title">
    <h1>Wichteln <span>{{ year }}</span></h1>
    <p
      v-if="group"
      class="tag"
    >
      Gruppe {{ group }}
    </p>
  </header>
</template>

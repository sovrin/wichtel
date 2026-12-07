<script setup lang="ts">
defineProps<{ year: number, group?: string }>()
</script>

<template>
  <header class="title">
    <h1>Wichteln – {{ year }}</h1>
    <p v-if="group">
      Gruppe: <strong>{{ group }}</strong>
    </p>
  </header>
</template>

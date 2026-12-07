<script setup lang="ts">
const route = useRoute('admin-pairs-year-group')
const { data, error } = await useFetch(`/admin/api/pairs/${route.params.year}/${encodeURIComponent(String(route.params.group))}`)
if (error.value) throw createError({ ...error.value, fatal: true })
const admin = data.value!
</script>

<template>
  <article class="stack">
    <PageHeader
      :year="admin.year"
      :group="admin.group"
    />
    <section class="card">
      <h2>Paare:</h2>
      <ul class="stack">
        <li
          v-for="{ giver, receiver } in admin.pairs"
          :key="giver"
        >
          {{ giver }} → {{ receiver }}
        </li>
      </ul>
    </section>
  </article>
</template>

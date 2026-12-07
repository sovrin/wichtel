<script setup lang="ts">
const route = useRoute('admin-links-year-group')
const { origin } = useRequestURL()
const { data, error } = await useFetch(`/admin/api/links/${route.params.year}/${encodeURIComponent(String(route.params.group))}`)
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
      <h2>Personalisierte Links:</h2>
      <ul class="stack">
        <li
          v-for="{ name, path } in admin.links"
          :key="path"
          class="stack"
        >
          <strong>{{ name }}</strong>
          <a
            class="break-all"
            :href="origin + path"
          >{{ origin + path }}</a>
        </li>
      </ul>
    </section>
  </article>
</template>

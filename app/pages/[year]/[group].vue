<script setup lang="ts">
const route = useRoute('year-group')
const { data, error } = await useFetch(`/api/santa/${route.params.year}/${encodeURIComponent(String(route.params.group))}`, {
  query: { id: route.query.id }
})
if (error.value) throw createError({ ...error.value, fatal: true })
const santa = data.value!
</script>

<template>
  <article class="stack">
    <PageHeader
      :year="santa.year"
      :group="santa.group"
    />

    <template v-if="'giver' in santa">
      <div class="stack">
        <h2>Hallo, <span class="accent">{{ santa.giver }}</span>! 🎄</h2>
        <p>Dieses Jahr bist du der/die Wichtel:in für <strong class="receiver">{{ santa.receiver }}</strong>! 🎁</p>
        <p>Mach dir Gedanken, was ihnen Freude bereiten könnte, und lass den Zauber des Schenkens beginnen.</p>
      </div>

      <section class="card">
        <h2>Rahmenbedingungen:</h2>
        <ul class="stack">
          <li>Der Preis des Geschenks sollte nicht teurer als <strong>{{ santa.value }} Euro</strong> sein.</li>
          <li>Das Geschenk sollte am <strong>{{ santa.deadline }}</strong> übergeben werden.</li>
          <li>Bitte halte dein Geschenk geheim, bis es Zeit ist, es zu übergeben.</li>
          <li>Sei kreativ und denke an die Vorlieben von {{ santa.receiver }}!</li>
        </ul>
        <ChristmasBall />
      </section>
    </template>

    <section
      v-else
      class="card"
    >
      <h2>Teilnehmerübersicht 🎄</h2>
      <p>Hier sind alle bisher eingetragenen Teilnehmer der Gruppe {{ santa.group }}:</p>
      <ul class="stack">
        <li
          v-for="name in santa.participants"
          :key="name"
        >
          {{ name }}
        </li>
      </ul>
      <ChristmasBall />
    </section>

    <p>Viel Spaß beim Wichteln! 😊</p>
  </article>
</template>

<template>
  <article class="stack">
    <PageHeader :year="new Date().getFullYear()" />
    <WichtelBuddy
      :lines="[
        'Hier gibt’s nichts zu sehen. Außer mir.',
        'Ich bewache nur die Geschenke.',
        'Du suchst deinen Link? Der steckt in deiner Nachricht.'
      ]"
    />
    <section class="card">
      <h3>Hier wohnt nur der Wichtel</h3>
      <p>
        Wer wen beschenkt, steht in deinem persönlichen Link. Den hast du per Nachricht bekommen.
      </p>
      <p class="muted">
        Noch keinen Link? Dann frag die Person, die das Wichteln organisiert.
      </p>
    </section>
  </article>
</template>

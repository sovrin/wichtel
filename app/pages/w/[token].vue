<script setup lang="ts">
const route = useRoute('w-token')
const { data, error } = await useFetch(`/api/w/${encodeURIComponent(String(route.params.token))}`)
if (error.value) throw createError({ ...error.value, fatal: true })
const santa = data.value!
// a personal link is nobody else's business: keep it out of search engines and referrers
useHead({ meta: [{ name: 'robots', content: 'noindex' }, { name: 'referrer', content: 'no-referrer' }] })

const opened = ref(false)
// the wish list is a last resort: folded away, and only after the gift is open
const peeked = ref(false)
const peek = (event: Event) => {
  if ((event.target as HTMLDetailsElement).open) peeked.value = true
}

const wishes = ref(santa.wishes)
const savedWishes = ref(santa.wishes)
const saving = ref(false)
const wishError = ref('')
const saveWishes = async () => {
  saving.value = true
  wishError.value = ''
  try {
    const result = await $fetch<{ wishes: string }>(`/api/w/${encodeURIComponent(String(route.params.token))}/wishes`, { method: 'PUT', body: { wishes: wishes.value } })
    wishes.value = savedWishes.value = result.wishes
  } catch (failure) {
    wishError.value = (failure as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'Das hat nicht geklappt.'
  } finally {
    saving.value = false
  }
}
const countdown = santa.days > 1 ? `noch ${santa.days} Tage` : santa.days === 1 ? 'schon morgen!' : santa.days === 0 ? 'heute!' : 'schon vorbei'
const before = [
  'Na, neugierig?',
  'Ich hab nicht reingeschaut. Ehrlich.',
  'Na los, reiß das Papier auf!',
  'Ich hab extra eine Schleife drangemacht.',
  'Schütteln bringt nichts. Hab ich probiert.'
]
const peeking = [
  'Ach, keine Idee? Ich hab nix gesehen.',
  'Nur gucken, nicht abschreiben!',
  'Ein Wunschzettel ist keine Einkaufsliste. Sagt man.'
]
const after = [
  'Pssst! Das bleibt unter uns.',
  'Das Los hat gesprochen!',
  'Ich sag nix. Großes Wichtelehrenwort.',
  'Jetzt heißt es: unauffällig Wünsche ausspionieren.',
  'Kein Wort, auch nicht an Weihnachten auf dem Sofa.'
]
</script>

<template>
  <article class="stack">
    <PageHeader
      :year="santa.year"
      :group="santa.group"
    />

    <div class="intro">
      <h2>Hallo, <span class="accent">{{ santa.giver }}</span>!</h2>
      <p class="muted">
        Unter dem Papier steht, wen du dieses Jahr beschenkst.
      </p>
    </div>

    <GiftReveal
      :receiver="santa.receiver"
      @open="opened = true"
    />

    <WichtelBuddy
      :lines="peeked ? peeking : opened ? after : before"
      :cheer="opened"
    />

    <section class="card">
      <h3>Rahmenbedingungen</h3>
      <div class="facts">
        <p class="fact">
          <span>Höchstens</span>
          <strong>{{ santa.value }} Euro</strong>
        </p>
        <p class="fact">
          <span>Übergabe am</span>
          <strong>{{ santa.deadline }}</strong>
          <small>{{ countdown }}</small>
        </p>
      </div>
      <ul class="tips">
        <li>Geheimhaltung ist Ehrensache: kein Wort, bis das Geschenk übergeben ist.</li>
        <li>Hör unauffällig hin, was sich dein Wichtelkind wünscht. Selbstgemachtes zählt doppelt.</li>
      </ul>
    </section>

    <details
      v-if="opened"
      class="card fold"
      @toggle="peek"
    >
      <summary>
        <h3>Keine Idee?</h3>
        <span class="muted">Lieber erst selbst überlegen. Und wenn gar nichts kommt: der Wunschzettel von {{ santa.receiver }}.</span>
      </summary>
      <p
        v-if="santa.receiverWishes"
        class="wishes"
      >
        {{ santa.receiverWishes }}
      </p>
      <p
        v-else
        class="muted"
      >
        {{ santa.receiver }} hat (noch) nichts notiert. Also doch: Ohren offen halten.
      </p>
    </details>

    <section class="card">
      <h3>Wer ist dabei?</h3>
      <ul class="names">
        <li
          v-for="name in santa.participants"
          :key="name"
        >
          {{ name }}
        </li>
      </ul>
    </section>

    <details class="card fold">
      <summary>
        <h3>Dein Wunschzettel <small class="muted">(freiwillig)</small></h3>
        <span class="muted">Nur für den Notfall: Dein Wichtel sieht ihn erst, wenn ihm gar nichts einfällt.</span>
      </summary>
      <form
        class="stack"
        @submit.prevent="saveWishes"
      >
        <label class="field">
          <span class="sr-only">Deine Wünsche</span>
          <textarea
            v-model="wishes"
            rows="4"
            maxlength="500"
            placeholder="Ein paar Ideen, gern auch, was du nicht brauchst."
          />
        </label>
        <p
          v-if="wishError"
          class="error"
          role="alert"
        >
          {{ wishError }}
        </p>
        <div class="actions">
          <button
            class="btn"
            :disabled="saving || wishes.trim() === savedWishes"
          >
            {{ wishes.trim() === savedWishes && savedWishes ? 'Gespeichert' : 'Speichern' }}
          </button>
          <small class="muted">{{ wishes.length }}/500</small>
        </div>
      </form>
    </details>

    <p class="intro muted">
      Viel Spaß beim Wichteln, und frohe Weihnachten!
    </p>
  </article>
</template>

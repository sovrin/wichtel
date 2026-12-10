<script setup lang="ts">
// Set up groups, people and exclusions, run a year's draw and hand out the links. Pairs are never listed here:
// whoever runs this page is usually taking part too.

type Person = { id: string, name: string, groupId: string, excludes: string[] }
type Group = { id: string, name: string, value: number, deadline: string, members: string[], draw: { at: string, stale: boolean } | null }
type Link = { id: string, name: string, path: string }

const { origin } = useRequestURL()
const year = ref(new Date().getFullYear())
const { data: state, refresh, error } = await useFetch<{ groups: Group[], participants: Person[] }>('/admin/api/state', { query: { year } })
if (error.value) throw createError({ ...error.value, fatal: true })

const selectedId = ref(state.value?.groups[0]?.id)
const group = computed(() => state.value?.groups.find(entry => entry.id === selectedId.value))
const people = computed(() => state.value?.participants ?? [])
const members = computed(() => people.value.filter(person => person.groupId === group.value?.id))

const message = ref('')
const busy = ref(false)
const run = async (work: () => Promise<unknown>) => {
  busy.value = true
  message.value = ''
  try {
    await work()
    await refresh()
    await loadLinks()
  } catch (failure) {
    const { data, statusMessage } = failure as { data?: { statusMessage?: string }, statusMessage?: string }
    message.value = data?.statusMessage ?? statusMessage ?? 'Das hat nicht geklappt.'
  } finally {
    busy.value = false
  }
}
const send = (url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: object) => $fetch(url, { method, body })

// ── groups ──
const fresh = reactive({ name: '', value: 30, deadline: '12-24' })
const creating = ref(false)
const createGroup = () => run(async () => {
  const { id } = await send('/admin/api/groups', 'POST', fresh) as { id: string }
  selectedId.value = id
  fresh.name = ''
  creating.value = false
})

const form = reactive({ name: '', value: 0, deadline: '' })
watch(group, (current) => {
  if (current) Object.assign(form, { name: current.name, value: current.value, deadline: current.deadline })
}, { immediate: true })
const saveGroup = () => run(() => send(`/admin/api/groups/${selectedId.value}`, 'PATCH', form))
const deleteGroup = () => {
  if (!group.value || !confirm(`Gruppe ${group.value.name} mit allen Personen und Ziehungen löschen?`)) return
  run(async () => {
    await send(`/admin/api/groups/${selectedId.value}`, 'DELETE')
    selectedId.value = undefined
  })
}
watch(state, (current) => {
  if (!current?.groups.some(entry => entry.id === selectedId.value)) selectedId.value = current?.groups[0]?.id
})

// ── people ──
const newPerson = ref('')
const addPerson = () => run(async () => {
  await send('/admin/api/participants', 'POST', { name: newPerson.value, groupId: group.value?.id })
  newPerson.value = ''
})
// renaming happens in the chip: click the name, type, Enter or click away saves, Escape cancels
const editing = ref<string>()
const rename = (person: Person, name: string) => {
  if (editing.value !== person.id) return
  editing.value = undefined
  if (name.trim() && name.trim() !== person.name) run(() => send(`/admin/api/participants/${person.id}`, 'PATCH', { name }))
}
const vFocus = { mounted: (el: HTMLInputElement) => el.select() }
const removePerson = (person: Person) => {
  if (confirm(`${person.name} aus der Gruppe löschen? Eine bestehende Ziehung muss danach neu gezogen werden.`)) run(() => send(`/admin/api/participants/${person.id}`, 'DELETE'))
}
// exclusions go both ways (neither of the two draws the other), so each pair is listed once
const exclusions = computed(() => members.value.flatMap(person => members.value
  .filter(other => other.id > person.id && person.excludes.includes(other.id))
  .map(other => ({ person, other }))))
const setExclusion = (person: Person, other: string, excluded: boolean) => {
  const next = excluded ? [...person.excludes, other] : person.excludes.filter(id => id !== other)
  run(() => send(`/admin/api/participants/${person.id}`, 'PATCH', { excludes: next }))
}
const pair = reactive({ a: '', b: '' })
const addExclusion = () => {
  const person = members.value.find(member => member.id === pair.a)
  if (!person || !pair.b || pair.a === pair.b || person.excludes.includes(pair.b)) return
  setExclusion(person, pair.b, true)
  pair.a = pair.b = ''
}

// ── draw ──
const links = ref<Link[]>([])
const loadLinks = async () => {
  links.value = group.value?.draw ? await $fetch<Link[]>(`/admin/api/groups/${group.value.id}/draws/${year.value}`) : []
}
watch([() => group.value?.id, () => group.value?.draw?.at, year], loadLinks, { immediate: true })

const draw = () => {
  if (!group.value) return
  if (group.value.draw && !confirm(`Neu ziehen? Alle bisherigen Links für ${year.value} funktionieren danach nicht mehr.`)) return
  run(() => send(`/admin/api/groups/${group.value!.id}/draws/${year.value}`, 'POST'))
}

// Who already got their link, kept in this browser only (by link, so a redraw starts over).
const sent = ref<string[]>([])
onMounted(() => (sent.value = JSON.parse(localStorage.getItem('wichtel:sent') ?? '[]')))
const markSent = (link: Link, done = true) => {
  sent.value = done ? [...new Set([...sent.value, link.path])] : sent.value.filter(path => path !== link.path)
  localStorage.setItem('wichtel:sent', JSON.stringify(sent.value))
}
const sentCount = computed(() => links.value.filter(link => sent.value.includes(link.path)).length)

const note = (link: Link) => `Hallo ${link.name}, hier ist dein Wichtel-Link für ${year.value}: ${origin + link.path}`
const copied = ref<string>()
const copy = async (link: Link) => {
  await navigator.clipboard.writeText(note(link))
  copied.value = link.id
  markSent(link)
}
const canShare = ref(false)
onMounted(() => (canShare.value = typeof navigator.share === 'function'))
const share = (link: Link) => navigator.share({ title: `Wichteln ${year.value}`, text: `Hallo ${link.name}, hier ist dein Wichtel-Link:`, url: origin + link.path })
  .then(() => markSent(link), () => {})

// one word per group in the tabs: what's left to do there this year
const status = (entry: Group) => !entry.draw ? 'offen' : entry.draw.stale ? 'neu ziehen' : 'gezogen'
const settingsOpen = ref(false)
watch(selectedId, () => {
  settingsOpen.value = false
  newPerson.value = message.value = ''
})

const revealed = ref<Record<string, string>>({})
const reveal = (link: Link) => {
  if (!confirm(`Wirklich anzeigen, wen ${link.name} beschenkt? Danach weißt du es.`)) return
  run(async () => {
    const { receiver } = await $fetch<{ receiver: string }>(`/admin/api/groups/${group.value!.id}/draws/${year.value}/${link.id}`)
    revealed.value = { ...revealed.value, [link.id]: receiver }
  })
}
watch([() => group.value?.id, () => group.value?.draw?.at, year], () => (revealed.value = {}))

const handover = (deadline: string) => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' }).format(new Date(`2000-${deadline}T12:00`))
const formatDay = (at: string) => new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at))
useHead({ title: 'Wichteln verwalten', meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <article class="stack admin">
    <header class="title">
      <h1>Verwalten</h1>
      <div
        class="stepper"
        role="group"
        aria-label="Jahr"
      >
        <button
          type="button"
          class="btn small quiet"
          aria-label="Vorjahr"
          @click="year--"
        >
          ‹
        </button>
        <strong>{{ year }}</strong>
        <button
          type="button"
          class="btn small quiet"
          aria-label="Nächstes Jahr"
          @click="year++"
        >
          ›
        </button>
      </div>
    </header>

    <WichtelBuddy
      :lines="[
        'Ich verrate keine Paare. Auch dir nicht.',
        'Erst alle eintragen, dann ziehen.',
        'Links verschicken nicht vergessen!',
        'Ausschlüsse gelten in beide Richtungen. Hab ich gehört.'
      ]"
    />

    <section class="card">
      <nav
        class="tabs"
        aria-label="Gruppen"
      >
        <button
          v-for="entry in state?.groups"
          :key="entry.id"
          type="button"
          class="tab"
          :aria-pressed="entry.id === selectedId && !creating"
          @click="selectedId = entry.id; creating = false"
        >
          {{ entry.name }}
          <small :class="['state', status(entry).replace(' ', '-')]">{{ status(entry) }}</small>
        </button>
        <button
          type="button"
          class="tab add"
          :aria-pressed="creating || !state?.groups.length"
          @click="creating = true"
        >
          + Gruppe
        </button>
      </nav>

      <p
        v-if="message"
        class="error"
        role="alert"
      >
        {{ message }}
      </p>

      <form
        v-if="creating || !state?.groups.length"
        class="fields"
        @submit.prevent="createGroup"
      >
        <label class="field">
          <span>Name der neuen Gruppe</span>
          <input
            v-model="fresh.name"
            required
            maxlength="60"
            placeholder="z. B. Familie"
          >
        </label>
        <label class="field narrow">
          <span>Budget in Euro</span>
          <input
            v-model.number="fresh.value"
            type="number"
            min="0"
            max="10000"
            required
          >
        </label>
        <button
          class="btn"
          :disabled="busy"
        >
          Anlegen
        </button>
      </form>

      <template v-else-if="group">
        <div class="summary">
          <p>
            <strong>{{ group.value }} €</strong> Budget · Übergabe am <strong>{{ handover(group.deadline) }}</strong>
            · {{ members.length }} {{ members.length === 1 ? 'Person' : 'Personen' }}
          </p>
          <button
            type="button"
            class="btn small quiet"
            :aria-expanded="settingsOpen"
            @click="settingsOpen = !settingsOpen"
          >
            {{ settingsOpen ? 'Schließen' : 'Bearbeiten' }}
          </button>
        </div>
        <form
          v-if="settingsOpen"
          class="fields panel"
          @submit.prevent="saveGroup"
        >
          <label class="field">
            <span>Name</span>
            <input
              v-model="form.name"
              required
              maxlength="60"
            >
          </label>
          <label class="field narrow">
            <span>Budget in Euro</span>
            <input
              v-model.number="form.value"
              type="number"
              min="0"
              max="10000"
              required
            >
          </label>
          <label class="field narrow">
            <span>Übergabe (MM-TT)</span>
            <input
              v-model="form.deadline"
              required
              pattern="(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])"
            >
          </label>
          <div class="actions grow">
            <button
              class="btn"
              :disabled="busy"
            >
              Speichern
            </button>
            <button
              type="button"
              class="btn quiet danger"
              :disabled="busy"
              @click="deleteGroup"
            >
              Gruppe löschen
            </button>
          </div>
        </form>

        <section class="step">
          <h3><span class="num">1</span> Wer ist dabei?</h3>
          <ul
            v-if="members.length"
            class="chips"
          >
            <li
              v-for="person in members"
              :key="person.id"
              class="chip"
            >
              <input
                v-if="editing === person.id"
                v-focus
                class="rename"
                :value="person.name"
                :aria-label="`Neuer Name für ${person.name}`"
                maxlength="60"
                :size="Math.max(person.name.length, 4)"
                @keydown.enter="rename(person, ($event.target as HTMLInputElement).value)"
                @keydown.esc="editing = undefined"
                @blur="rename(person, ($event.target as HTMLInputElement).value)"
              >
              <button
                v-else
                type="button"
                class="name"
                :title="`${person.name} umbenennen`"
                @click="editing = person.id"
              >
                {{ person.name }}
              </button>
              <button
                type="button"
                :aria-label="`${person.name} löschen`"
                :disabled="busy"
                @click="removePerson(person)"
              >
                ×
              </button>
            </li>
          </ul>
          <p
            v-else
            class="muted"
          >
            Noch niemand in dieser Gruppe.
          </p>
          <form
            class="fields"
            @submit.prevent="addPerson"
          >
            <label class="field">
              <span class="sr-only">Neue Person</span>
              <input
                v-model="newPerson"
                required
                maxlength="60"
                placeholder="Neue Person"
              >
            </label>
            <button
              class="btn quiet"
              :disabled="busy"
            >
              Hinzufügen
            </button>
          </form>
        </section>

        <section
          v-if="members.length > 1"
          class="step"
        >
          <h3><span class="num">2</span> Wer zieht wen nicht?</h3>
          <p class="muted">
            Etwa Paare. Gilt immer in beide Richtungen.
          </p>
          <ul
            v-if="exclusions.length"
            class="chips"
          >
            <li
              v-for="{ person, other } in exclusions"
              :key="person.id + other.id"
              class="chip"
            >
              {{ person.name }} ⇄ {{ other.name }}
              <button
                type="button"
                :aria-label="`Ausschluss ${person.name} und ${other.name} aufheben`"
                :disabled="busy"
                @click="setExclusion(person, other.id, false)"
              >
                ×
              </button>
            </li>
          </ul>
          <form
            class="fields"
            @submit.prevent="addExclusion"
          >
            <label class="field">
              <span class="sr-only">Person</span>
              <select
                v-model="pair.a"
                required
              >
                <option
                  value=""
                  disabled
                >
                  Person …
                </option>
                <option
                  v-for="member in members"
                  :key="member.id"
                  :value="member.id"
                >
                  {{ member.name }}
                </option>
              </select>
            </label>
            <label class="field">
              <span class="sr-only">und</span>
              <select
                v-model="pair.b"
                required
              >
                <option
                  value=""
                  disabled
                >
                  … und
                </option>
                <option
                  v-for="member in members.filter(entry => entry.id !== pair.a)"
                  :key="member.id"
                  :value="member.id"
                >
                  {{ member.name }}
                </option>
              </select>
            </label>
            <button
              class="btn quiet"
              :disabled="busy"
            >
              Ausschließen
            </button>
          </form>
        </section>

        <section class="step">
          <h3><span class="num">{{ members.length > 1 ? 3 : 2 }}</span> Ziehung {{ year }}</h3>
          <div class="summary">
            <p
              v-if="!group.draw"
              class="muted"
            >
              Noch nicht gezogen. Erst wenn alle dabei sind und die Ausschlüsse stimmen.
            </p>
            <p
              v-else-if="group.draw.stale"
              class="warn"
            >
              Die Gruppe hat sich seit der Ziehung am {{ formatDay(group.draw.at) }} geändert. Bitte neu ziehen.
            </p>
            <p
              v-else
              class="muted"
            >
              Gezogen am {{ formatDay(group.draw.at) }} · {{ sentCount }} von {{ links.length }} Links verschickt
            </p>
            <button
              type="button"
              :class="['btn', { quiet: group.draw && !group.draw.stale }]"
              :disabled="busy || members.length < 2"
              @click="draw"
            >
              {{ group.draw ? 'Neu ziehen' : 'Jetzt ziehen' }}
            </button>
          </div>

          <ul
            v-if="links.length"
            class="links"
          >
            <li
              v-for="link in links"
              :key="link.id"
              :class="{ sent: sent.includes(link.path) }"
            >
              <label class="check">
                <input
                  type="checkbox"
                  :checked="sent.includes(link.path)"
                  @change="markSent(link, ($event.target as HTMLInputElement).checked)"
                >
                <span class="sr-only">{{ link.name }} hat den Link</span>
              </label>
              <strong>{{ link.name }}</strong>
              <span class="meta">
                <a
                  class="token"
                  :href="link.path"
                  :title="origin + link.path"
                >{{ link.path.slice(3) }}</a>
                <span v-if="revealed[link.id]"> → {{ revealed[link.id] }}</span>
              </span>
              <div class="actions">
                <button
                  type="button"
                  class="btn small"
                  :class="{ quiet: sent.includes(link.path) }"
                  :aria-label="`Nachricht mit Link für ${link.name} kopieren`"
                  @click="copy(link)"
                >
                  {{ copied === link.id ? 'Kopiert!' : 'Kopieren' }}
                </button>
                <button
                  v-if="canShare"
                  type="button"
                  class="btn small quiet"
                  @click="share(link)"
                >
                  Teilen
                </button>
                <button
                  v-if="!revealed[link.id]"
                  type="button"
                  class="btn small quiet"
                  :aria-label="`Zeigen, wen ${link.name} beschenkt`"
                  @click="reveal(link)"
                >
                  Paar zeigen
                </button>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </section>
  </article>
</template>

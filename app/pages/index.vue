<script setup lang="ts">
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'

useSeoMeta({ title: 'Identités à vérifier · DrymHome Admin' })

const route = useRoute()
const page = computed(() => Math.max(1, Math.trunc(Number(route.query.page)) || 1))
const { lateAfterDays } = useRuntimeConfig().public
const { data: queue, error, status, refresh } = await useQueue(page)
const done = useState<string | null>('decision', () => null)

const count = computed(() => queue.value?.waiting ?? 0)
const summary = computed(() => `${count.value} ${count.value > 1 ? 'personnes attendent' : 'personne attend'}. La plus ancienne est en haut.`)
const people = computed(() => (queue.value?.people ?? []).map(person => ({
  ...person,
  name: fullName(person),
  account: accountLabel(person),
  documentName: documentLabel(person),
  attemptName: attemptLabel(person.attempt),
  sent: sentLabel(person.sentAt, queue.value!.readAt),
  late: isLate(person.sentAt, queue.value!.readAt, Number(lateAfterDays)),
})))

const PT = { table: { class: 'queue__table' } }

watch(queue, (current) => {
  if (current !== undefined && current.people.length === 0 && page.value > 1) {
    void navigateTo({ query: current.lastPage > 1 ? { page: current.lastPage } : {} }, { replace: true })
  }
}, { immediate: true })
onBeforeRouteLeave(() => {
  done.value = null
})

if (import.meta.client && !useNuxtApp().isHydrating) {
  await refresh({ dedupe: 'defer' })
}
</script>

<template>
  <p v-if="done" class="notice" role="status">{{ done }}</p>
  <div>
    <h1>Identités à vérifier</h1>
    <p v-if="count > 0" class="meta queue__summary">{{ summary }}</p>
  </div>
  <BaseCard v-if="error" as="section" class="blank">
    <p role="alert">La liste ne s’ouvre pas. Réessayez dans un instant.</p>
    <BaseButton :disabled="status === 'pending'" @click="refresh()">Réessayer</BaseButton>
  </BaseCard>
  <BaseCard v-else-if="count === 0" as="section" class="blank">
    <h2>Personne n’attend</h2>
    <p class="meta">Les nouvelles demandes apparaîtront ici, la plus ancienne en haut.</p>
    <BaseButton :disabled="status === 'pending'" @click="refresh()">Actualiser</BaseButton>
  </BaseCard>
  <template v-else>
    <BaseCard as="section">
      <DataTable :value="people" data-key="id" class="queue" :pt="PT">
        <Column header="Personne">
          <template #body="{ data: person }"><b>{{ person.name }}</b><span v-if="person.agencyName" class="queue__agency">{{ person.agencyName }}</span></template>
        </Column>
        <Column header="Compte" field="account" />
        <Column header="Document" field="documentName" />
        <Column header="Demande" field="attemptName" />
        <Column header="Envoyée">
          <template #body="{ data: person }"><span :class="{ late: person.late }">{{ person.sent }}</span></template>
        </Column>
        <Column>
          <template #header><span class="visually-hidden">Action</span></template>
          <template #body="{ data: person }"><BaseButton :to="`/identites/${person.id}`" :aria-label="`Vérifier l’identité ${ofPerson(person.name)}`">Vérifier</BaseButton></template>
        </Column>
      </DataTable>
      <ul class="cards">
        <li v-for="person in people" :key="person.id">
          <NuxtLink :to="`/identites/${person.id}`">
            <b>{{ person.name }}</b>
            <span :class="person.late ? 'late' : 'meta'">{{ person.sent }}</span>
            <span class="meta">{{ person.account }}, {{ person.documentName.toLowerCase() }}</span>
            <span class="meta">{{ person.attemptName }} demande</span>
          </NuxtLink>
        </li>
      </ul>
    </BaseCard>
    <nav v-if="queue && queue.lastPage > 1" class="pages" aria-label="Pages de la liste">
      <BaseButton v-if="page > 1" :to="{ query: page > 2 ? { page: page - 1 } : {} }">Page précédente</BaseButton>
      <span class="meta">Page {{ queue.page }} sur {{ queue.lastPage }}</span>
      <BaseButton v-if="page < queue.lastPage" :to="{ query: { page: page + 1 } }">Page suivante</BaseButton>
    </nav>
  </template>
</template>

<style scoped>
.queue__summary {
  margin: var(--space-1) 0 0;
}
.queue :deep(table) {
  width: 100%;
  border-collapse: collapse;
}
.queue :deep(th) {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-hairline);
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: left;
}
.queue :deep(td) {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-hairline);
  overflow-wrap: anywhere;
}
.queue :deep(tr:last-child td) {
  border-bottom: 0;
}
.queue :deep(td:last-child) {
  text-align: right;
}
.queue__agency {
  display: block;
  color: var(--color-muted);
  font-size: var(--text-xs);
}
.late {
  color: var(--color-warning);
  font-weight: 600;
}
.cards {
  display: none;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cards li + li {
  border-top: 1px solid var(--color-hairline);
}
.cards a {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--space-1) var(--space-3);
  padding: var(--space-4);
  color: inherit;
  text-decoration: none;
  overflow-wrap: anywhere;
}
.cards a:focus-visible {
  outline-offset: -2px;
}
.cards span:nth-child(even) {
  text-align: right;
}
.pages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
}
.blank {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
  padding: var(--space-6);
}
.blank h2 {
  font-size: var(--text-xl);
}
.blank p {
  margin: 0;
}
@media (max-width: 639.98px) {
  .queue {
    display: none;
  }
  .cards {
    display: block;
  }
  .blank {
    padding: var(--space-5) var(--space-4);
  }
}
</style>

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
</style>

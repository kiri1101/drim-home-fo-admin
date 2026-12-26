<script setup lang="ts">
import type { PromotionPage } from '#shared/types/promotion'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'

useSeoMeta({ title: 'Promotions · DrymHome Admin' })

const route = useRoute()
const { refresh: checkAccount } = useAccount()
const page = computed(() => Math.max(1, Math.trunc(Number(route.query.page)) || 1))
const { data: list, error, status, refresh } = await useFetch<PromotionPage>('/api/promotions', { key: 'promotions', query: { page } })
const done = useState<string | null>('promotion-done', () => null)

const promotions = computed(() => (list.value?.promotions ?? []).map(promotion => ({
  ...promotion,
  who: groupLabel(promotion.group),
  period: periodLabel(promotion.firstDay, promotion.lastDay),
  count: `${counted(promotion.agents, 'agent')}${promotion.status === 'scheduled' ? ' aujourd’hui' : ''}`,
})))

if (import.meta.client) {
  watch(error, (failure) => {
    if (failure) {
      void checkAccount()
    }
  }, { immediate: true })
}
watch(list, (current) => {
  if (current !== undefined && current.promotions.length === 0 && page.value > 1) {
    void navigateTo({ query: current.lastPage > 1 ? { page: current.lastPage } : {} }, { replace: true })
  }
}, { immediate: true })
onBeforeRouteLeave(() => {
  done.value = null
})
</script>

<template>
  <p v-if="done" class="notice" role="status">{{ done }}</p>
  <div class="workhead">
    <div>
      <h1>Promotions</h1>
      <p class="meta intro">Donnez une formule payante à des agents pour une durée limitée.</p>
    </div>
    <BaseButton v-if="promotions.length > 0" to="/promotions/nouvelle" variant="primary">Créer une promotion</BaseButton>
  </div>
  <BaseCard v-if="error" as="section" class="blank">
    <p role="alert">La liste ne s’ouvre pas. Réessayez dans un instant.</p>
    <BaseButton :disabled="status === 'pending'" @click="refresh()">Réessayer</BaseButton>
  </BaseCard>
  <BaseCard v-else-if="promotions.length === 0" as="section" class="blank">
    <h2>Aucune promotion</h2>
    <p class="meta">Créez-en une pour offrir une formule payante à des agents pendant une période.</p>
    <BaseButton to="/promotions/nouvelle" variant="primary">Créer une promotion</BaseButton>
  </BaseCard>
  <template v-else>
    <BaseCard as="section">
      <DataTable :value="promotions" data-key="id" class="queue">
        <Column header="Promotion">
          <template #body="{ data: promotion }"><b>{{ promotion.name }}</b><span class="queue__agency">{{ promotion.plan.name }}</span></template>
        </Column>
        <Column header="État">
          <template #body="{ data: promotion }"><PromotionState :status="promotion.status" /></template>
        </Column>
        <Column header="Pour qui" field="who" />
        <Column header="Période" field="period" />
        <Column header="Agents" field="count" />
        <Column>
          <template #header><span class="visually-hidden">Action</span></template>
          <template #body="{ data: promotion }"><BaseButton :to="`/promotions/${promotion.id}`" :aria-label="`Voir « ${promotion.name} »`">Voir</BaseButton></template>
        </Column>
      </DataTable>
      <ul class="cards">
        <li v-for="promotion in promotions" :key="promotion.id">
          <NuxtLink :to="`/promotions/${promotion.id}`">
            <b>{{ promotion.name }}</b>
            <PromotionState :status="promotion.status" />
            <span class="meta">{{ promotion.period }}</span>
            <span class="meta">{{ promotion.count }}</span>
            <span class="meta wide">{{ promotion.who }}</span>
          </NuxtLink>
        </li>
      </ul>
    </BaseCard>
    <nav v-if="list && list.lastPage > 1" class="pages" aria-label="Pages de la liste">
      <BaseButton v-if="page > 1" :to="{ query: page > 2 ? { page: page - 1 } : {} }">Page précédente</BaseButton>
      <span class="meta">Page {{ list.page }} sur {{ list.lastPage }}</span>
      <BaseButton v-if="page < list.lastPage" :to="{ query: { page: page + 1 } }">Page suivante</BaseButton>
    </nav>
  </template>
  <PromotionOffers />
</template>

<style scoped>
.intro {
  margin: var(--space-1) 0 0;
}
.wide {
  grid-column: 1 / -1;
}
@media (max-width: 639.98px) {
  .workhead .btn {
    width: 100%;
  }
}
</style>

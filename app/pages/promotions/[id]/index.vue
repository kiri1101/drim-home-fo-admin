<script setup lang="ts">
import type { PromotionDetail } from '#shared/types/promotion'

const id = String(useRoute().params.id)
const { asAccount, refresh: checkAccount } = useAccount()
const { data: promotion, error, refresh } = await useFetch<PromotionDetail>(`/api/promotions/${encodeURIComponent(id)}`, { key: `promotion-${id}` })
const done = useState<string | null>('promotion-done', () => null)
const told = useTemplateRef<HTMLElement>('told')
const dialog = ref<'last-day' | 'stop' | 'delete' | null>(null)
const today = useState('promotion-today', () => dayOf(new Date()))

if (error.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Unknown promotion', fatal: true })
}

useSeoMeta({ title: () => `${promotion.value?.name ?? 'Promotion'} · DrymHome Admin` })

const daysLeft = computed(() => {
  const { status, daysLeft: left, stoppedOn, firstDay } = promotion.value!
  if (status === 'scheduled') {
    return `Commence le ${fullDayLabel(firstDay)}`
  }
  if (stoppedOn !== null) {
    return `Arrêtée le ${fullDayLabel(stoppedOn)}`
  }
  if (status === 'ended') {
    return ''
  }
  return left ? `Encore ${counted(left, 'jour')}` : 'Dernier jour'
})
const result = computed(() => {
  const { agents, impact, schedule } = promotion.value!
  const got = `${counted(agents, 'agent')} ${agents > 1 ? 'l’ont reçue' : 'l’a reçue'}.`
  return impact!.listings === 0
    ? `${got} Aucune annonce n’est passée en brouillon.`
    : `${got} ${counted(impact!.listings, 'annonce')} de ${counted(impact!.agents, 'agent')} ${impact!.listings > 1 ? 'sont passées' : 'est passée'} en brouillon le ${dayLabel(schedule.comesDownOn)}.`
})
const stopResult = computed(() => {
  const { agents, listings } = promotion.value!.ifStopped!
  return listings === 0
    ? 'Aucune annonce ne passera en brouillon.'
    : `Ensuite, ${counted(listings, 'annonce')} de ${counted(agents, 'agent')} ${listings > 1 ? 'passeront' : 'passera'} en brouillon.`
})
const laterReminders = computed(() => promotion.value!.ifStopped!.reminders.slice(1))

const shown = (name: 'last-day' | 'stop' | 'delete') => computed({
  get: () => dialog.value === name,
  set: (visible: boolean) => {
    dialog.value = visible ? name : null
  },
})
const [changingLastDay, stopping, deleting] = [shown('last-day'), shown('stop'), shown('delete')]

if (import.meta.client) {
  watch(error, (failure) => {
    if (failure) {
      void checkAccount()
    }
  }, { immediate: true })
}
onBeforeRouteLeave(() => {
  done.value = null
})

async function open(name: 'last-day' | 'stop', status: PromotionDetail['status']): Promise<void> {
  done.value = null
  today.value = dayOf(new Date())
  await refresh()
  if (promotion.value?.status === status) {
    dialog.value = name
  } else if (promotion.value) {
    done.value = 'Cette promotion vient de changer. Voici son état actuel.'
  }
}

async function change(action: () => Promise<PromotionDetail>, message: (changed: PromotionDetail) => string): Promise<void> {
  try {
    promotion.value = await asAccount(action())
    done.value = message(promotion.value)
  } catch (cause) {
    if (errorCode(cause) !== 'PROMOTION_NOT_RUNNING') {
      throw cause
    }
    await refresh()
    done.value = 'Cette promotion vient de changer. Voici son état actuel.'
  }
  dialog.value = null
}

const saveLastDay = (lastDay: string): Promise<void> => change(
  () => $fetch<PromotionDetail>(`/api/promotions/${id}/last-day`, { method: 'PUT', body: { last_day: lastDay } }),
  changed => `La promotion se termine maintenant le ${fullDayLabel(changed.lastDay)}.`,
)
const stop = (): Promise<void> => change(
  () => $fetch<PromotionDetail>(`/api/promotions/${id}/stop`, { method: 'POST', body: {} }),
  () => 'La promotion est arrêtée. Chaque agent sera prévenu par e-mail.',
)

async function remove(): Promise<void> {
  const { name } = promotion.value!
  try {
    await asAccount($fetch(`/api/promotions/${id}`, { method: 'DELETE', body: {} }))
  } catch (cause) {
    if (errorCode(cause) !== 'PROMOTION_STARTED') {
      throw cause
    }
    await refresh()
    done.value = 'Cette promotion vient de commencer. Vous ne pouvez plus la supprimer.'
    dialog.value = null
    return
  }
  await navigateTo('/promotions')
  done.value = `« ${name} » est supprimée.`
}
</script>

<template>
  <template v-if="promotion">
    <p v-if="done" ref="told" class="notice" role="status" tabindex="-1">{{ done }}</p>
    <div class="workhead">
      <div class="heading">
        <NuxtLink to="/promotions" class="link link--target"><i class="pi pi-arrow-left back" aria-hidden="true" />Promotions</NuxtLink>
        <h1>{{ promotion.name }}</h1>
        <p class="now"><PromotionState :status="promotion.status" /><span class="meta">{{ daysLeft }}</span></p>
      </div>
      <div v-if="promotion.status === 'running'" class="acts">
        <BaseButton @click="open('last-day', 'running')">Changer la date de fin</BaseButton>
        <BaseButton variant="refuse" @click="open('stop', 'running')">Arrêter</BaseButton>
      </div>
      <div v-else-if="promotion.status === 'scheduled'" class="acts">
        <BaseButton :to="`/promotions/${id}/modifier`">Modifier</BaseButton>
        <BaseButton variant="refuse" @click="deleting = true">Supprimer</BaseButton>
      </div>
    </div>
    <p v-if="promotion.status === 'scheduled'" class="notice">Tout peut encore changer avant le premier jour.</p>
    <p v-else-if="promotion.impact?.done" class="notice">{{ result }}</p>
    <div v-else-if="promotion.impact" class="stats">
      <BaseCard as="section" class="stat"><span class="meta">Agents avec la promotion</span><b>{{ promotion.agents.toLocaleString('fr-FR') }}</b></BaseCard>
      <BaseCard as="section" class="stat"><span class="meta">{{ promotion.freeListings === null ? 'Agents avec trop d’annonces' : `Ont plus de ${counted(promotion.freeListings, 'annonce')} en ligne` }}</span><b>{{ promotion.impact.agents.toLocaleString('fr-FR') }}</b></BaseCard>
      <BaseCard as="section" class="stat"><span class="meta">Annonces qui passeront en brouillon</span><b>{{ promotion.impact.listings.toLocaleString('fr-FR') }}</b></BaseCard>
    </div>
    <div class="split">
      <BaseCard as="section" class="fact">
        <h2>Dates</h2>
        <PromotionDates :first-day="promotion.firstDay" :plan="promotion.plan.name" :schedule="promotion.schedule" :free-listings="promotion.freeListings" :stopped="promotion.stoppedOn !== null" />
      </BaseCard>
      <BaseCard as="section" class="fact">
        <h2>Résumé</h2>
        <dl>
          <div><dt>Formule offerte</dt><dd>{{ promotion.plan.name }}</dd></div>
          <div><dt>Pour qui</dt><dd>{{ groupLabel(promotion.group) }}</dd></div>
          <div v-if="promotion.group.neighbourhoods.length > 1"><dt>Quartiers</dt><dd>{{ promotion.group.neighbourhoods.map(place => place.name).join(', ') }}</dd></div>
          <div v-if="promotion.status === 'scheduled'"><dt>Agents concernés aujourd’hui</dt><dd>{{ promotion.agents.toLocaleString('fr-FR') }}</dd></div>
          <div><dt>Période</dt><dd>{{ periodLabel(promotion.firstDay, promotion.lastDay) }}</dd></div>
          <div><dt>{{ promotion.createdBy ? 'Créée par' : 'Créée' }}</dt><dd>{{ promotion.createdBy ? `${promotion.createdBy}, le` : 'Le' }} {{ fullDayLabel(promotion.createdOn) }}</dd></div>
        </dl>
      </BaseCard>
    </div>
    <PromotionLastDay v-if="promotion.status === 'running'" v-model:visible="changingLastDay" :promotion="promotion" :today="today" :save="saveLastDay" @after-hide="told?.focus()" />
    <PromotionConfirm v-model:visible="stopping" :title="`Arrêter « ${promotion.name} » ?`" action="Arrêter la promotion" :act="stop" @after-hide="told?.focus()">
      <template v-if="promotion.ifStopped">
        <p>{{ promotion.agents > 1 ? `Les ${promotion.agents.toLocaleString('fr-FR')} agents garderont` : 'Les agents garderont' }} {{ promotion.plan.name }} jusqu’au {{ dayLabel(promotion.ifStopped.onlineUntil) }}. {{ stopResult }}</p>
        <p>Chaque agent sera prévenu par e-mail aujourd’hui{{ laterReminders.length > 0 ? `, puis ${daysLabel(laterReminders)}` : '' }}.</p>
      </template>
      <p class="meta">Une promotion arrêtée ne peut pas reprendre. Vous pourrez en créer une nouvelle.</p>
    </PromotionConfirm>
    <PromotionConfirm v-model:visible="deleting" :title="`Supprimer « ${promotion.name} » ?`" action="Supprimer" :act="remove" @after-hide="told?.focus()">
      <p>Aucun agent ne l’a encore reçue. Elle disparaîtra de la liste.</p>
    </PromotionConfirm>
  </template>
  <template v-else>
    <div>
      <NuxtLink to="/promotions" class="link link--target"><i class="pi pi-arrow-left back" aria-hidden="true" />Promotions</NuxtLink>
      <h1>Promotion</h1>
    </div>
    <BaseCard as="section" class="fact">
      <p role="alert">Cette promotion ne s’ouvre pas. Réessayez dans un instant.</p>
      <div><BaseButton @click="refresh()">Réessayer</BaseButton></div>
    </BaseCard>
  </template>
</template>

<style scoped>
.heading {
  min-width: 0;
  overflow-wrap: anywhere;
}
.now {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin: var(--space-2) 0 0;
}
.acts {
  display: flex;
  gap: var(--space-3);
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
}
.stat {
  display: grid;
  align-content: space-between;
  gap: var(--space-2);
  padding: var(--space-4);
}
.stat b {
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  line-height: 1;
}
@media (max-width: 639.98px) {
  .acts {
    width: 100%;
  }
  .acts .btn {
    flex: 1;
  }
  .stats {
    grid-template-columns: minmax(0, 1fr);
  }
  .stat {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
  }
}
</style>

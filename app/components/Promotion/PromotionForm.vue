<script setup lang="ts">
import type { Promotion, PromotionBody, PromotionOptions } from '#shared/types/promotion'

const props = defineProps<{ options: PromotionOptions, current?: Promotion, save: (body: PromotionBody) => Promise<void> }>()

const { form, blocked, pending, errors, notice, submit } = useSubmission()
const from = props.current
const draft = reactive({
  name: from?.name ?? '',
  plan: from?.plan.id ?? (props.options.plans.length === 1 ? props.options.plans[0]!.id : ''),
  firstDay: from?.firstDay ?? '',
  lastDay: from?.lastDay ?? '',
  neighbourhoods: from?.group.neighbourhoods.map(place => place.id) ?? [],
  registeredFrom: from?.group.registeredFrom ?? '',
  registeredUntil: from?.group.registeredUntil ?? '',
})
const some = ref(draft.neighbourhoods.length > 0 || draft.registeredFrom !== '' || draft.registeredUntil !== '')
const tried = ref(false)
const confirming = ref(false)

const planName = computed(() => props.options.plans.find(plan => plan.id === draft.plan)?.name ?? 'la formule')
const group = computed(() => some.value
  ? { neighbourhoods: draft.neighbourhoods, registered_from: draft.registeredFrom || null, registered_until: draft.registeredUntil || null }
  : { neighbourhoods: [], registered_from: null, registered_until: null })
const datesHold = computed(() => draft.firstDay !== '' && draft.lastDay >= draft.firstDay)
const emptyGroup = computed(() => some.value && draft.neighbourhoods.length === 0 && draft.registeredFrom === '' && draft.registeredUntil === '')

const missing = computed(() => ({
  name: draft.name.trim() === '' ? 'Donnez un nom à la promotion.' : undefined,
  plan: draft.plan === '' ? 'Choisissez une formule.' : undefined,
  first_day: draft.firstDay === '' ? 'Choisissez le premier jour.' : undefined,
  last_day: draft.lastDay === '' ? 'Choisissez le dernier jour.' : undefined,
  neighbourhoods: emptyGroup.value ? 'Choisissez au moins un quartier ou une date d’inscription.' : undefined,
}))
const wrong = computed(() => ({
  first_day: draft.firstDay !== '' && draft.firstDay < props.options.today ? 'Choisissez aujourd’hui ou une date plus tard.' : undefined,
  last_day: draft.lastDay !== '' && draft.lastDay < draft.firstDay ? `Choisissez le ${dayLabel(draft.firstDay)} ou une date plus tard.` : undefined,
  registered_until: some.value && draft.registeredUntil !== '' && draft.registeredUntil < draft.registeredFrom ? `Choisissez le ${dayLabel(draft.registeredFrom)} ou une date plus tard.` : undefined,
}))
const problems = computed<Record<string, string | undefined>>(() => ({
  ...errors.value,
  ...Object.fromEntries(Object.entries(tried.value ? missing.value : {}).filter(([, message]) => message)),
  ...Object.fromEntries(Object.entries(wrong.value).filter(([, message]) => message)),
}))
const groupProblem = computed(() => problems.value.neighbourhoods ?? Object.entries(errors.value).find(([field]) => field.startsWith('neighbourhoods.'))?.[1])
const incomplete = computed(() => [missing.value, wrong.value].some(found => Object.values(found).some(message => message !== undefined)))

const wanted = computed(() => wrong.value.registered_until !== undefined
  ? null
  : { ...group.value, ...(datesHold.value ? { first_day: draft.firstDay, last_day: draft.lastDay } : {}) })
const { preview, pending: counting, failed, load } = usePromotionPreview(wanted)

const startsNow = computed(() => draft.firstDay === props.options.today)
const announced = computed(() => {
  const count = preview.value?.agents
  const receive = `${planName.value} ${fromPeriod(draft.firstDay, draft.lastDay)}`
  if (!count || counting.value) {
    return `Les agents concernés recevront ${receive}.`
  }
  return `${counted(count, 'agent')} ${count > 1 ? 'recevront' : 'recevra'} ${receive}.`
})

async function focusProblem(): Promise<void> {
  await nextTick()
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

async function check(): Promise<void> {
  tried.value = true
  if (incomplete.value) {
    await focusProblem()
    return
  }
  confirming.value = true
}

async function confirm(): Promise<void> {
  await submit(() => props.save({ name: draft.name.trim(), plan: draft.plan, first_day: draft.firstDay, last_day: draft.lastDay, ...group.value }))
  if (Object.keys(errors.value).length > 0) {
    confirming.value = false
  }
}
</script>

<template>
  <form ref="form" class="sheet" novalidate @submit.prevent="check">
    <div class="split">
      <BaseCard as="section" class="fact">
        <InputField v-model="draft.name" label="Nom" hint="Les agents verront ce nom." :error="problems.name" maxlength="100" autocomplete="off" />
        <InputSelect v-model="draft.plan" label="Formule offerte" :options="options.plans" placeholder="Choisir une formule" :error="problems.plan" />
        <div class="pair">
          <InputDay v-model="draft.firstDay" label="Premier jour" :min="options.today" :error="problems.first_day" />
          <InputDay v-model="draft.lastDay" label="Dernier jour" :min="draft.firstDay || options.today" :error="problems.last_day" />
        </div>
        <div class="field" role="group" aria-labelledby="audience">
          <span id="audience" class="field__label">Pour qui</span>
          <div class="chips">
            <BaseChip :active="!some" @click="some = false">Tous les agents</BaseChip>
            <BaseChip :active="some" @click="some = true">Certains agents</BaseChip>
          </div>
        </div>
        <template v-if="some">
          <InputNeighbourhoods v-model="draft.neighbourhoods" label="Quartiers" :options="options.neighbourhoods" hint="L’agent a un bien dans au moins un de ces quartiers. Laissez vide pour tous." :error="groupProblem" />
          <div class="pair">
            <InputDay v-model="draft.registeredFrom" label="Inscrits à partir du" hint="Facultatif." clearable :error="problems.registered_from" />
            <InputDay v-model="draft.registeredUntil" label="Inscrits jusqu’au" hint="Facultatif." clearable :min="draft.registeredFrom" :error="problems.registered_until" />
          </div>
        </template>
      </BaseCard>
      <div class="aside">
        <BaseCard as="section" class="fact">
          <h2>Agents concernés</h2>
          <template v-if="failed">
            <p role="alert">Le calcul ne répond pas.</p>
            <div><BaseButton @click="load">Réessayer</BaseButton></div>
          </template>
          <div v-else class="count" aria-live="polite" :aria-busy="counting">
            <p :class="['big', { 'big--old': counting }]">{{ preview ? preview.agents.toLocaleString('fr-FR') : '…' }}</p>
            <p v-if="preview?.agents === 0 && !counting" class="notice">Aucun agent ne remplit ces conditions aujourd’hui. Vous pouvez quand même créer la promotion : elle servira aux futurs agents.</p>
            <p v-else-if="some && preview" class="meta">aujourd’hui, sur {{ preview.allAgents.toLocaleString('fr-FR') }}. Un agent qui remplit ces conditions plus tard recevra aussi la promotion.</p>
            <p v-else class="meta">aujourd’hui. Les agents qui s’inscrivent pendant la promotion la recevront aussi.</p>
          </div>
        </BaseCard>
        <BaseCard as="section" class="fact">
          <h2>Ce qui va se passer</h2>
          <PromotionDates v-if="datesHold && preview?.schedule" :class="{ 'big--old': counting }" :first-day="draft.firstDay" :plan="planName" :schedule="preview.schedule" :free-listings="preview.freeListings" />
          <p v-else class="meta">Choisissez les deux dates pour voir les étapes.</p>
        </BaseCard>
      </div>
    </div>
    <DecisionBar>
      <p class="meta">Vous vérifierez le résumé avant de confirmer.</p>
      <BaseButton :to="current ? `/promotions/${current.id}` : '/promotions'">Annuler</BaseButton>
      <BaseButton type="submit" variant="primary">Continuer</BaseButton>
    </DecisionBar>
    <BaseDialog v-model:visible="confirming" :title="current ? `Enregistrer « ${draft.name.trim()} » ?` : `Créer la promotion « ${draft.name.trim()} » ?`" :closable="!pending" @after-hide="focusProblem">
      <p>{{ announced }}</p>
      <p>{{ groupLabel({ neighbourhoods: options.neighbourhoods.filter(place => group.neighbourhoods.includes(place.id)), registeredFrom: group.registered_from, registeredUntil: group.registered_until }) }}.</p>
      <p v-if="startsNow"><b>Elle commence tout de suite.</b> La formule et les agents concernés ne pourront plus changer. Vous pourrez changer la date de fin ou l’arrêter plus tôt.</p>
      <p v-else>Vous pourrez changer la date de fin ou l’arrêter plus tôt. La formule et les agents concernés ne changeront plus après le premier jour.</p>
      <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
      <div class="dialog__actions">
        <BaseButton :disabled="pending" autofocus @click="confirming = false">Revenir</BaseButton>
        <BaseButton variant="primary" :disabled="blocked" @click="confirm">{{ current ? 'Enregistrer' : 'Créer la promotion' }}</BaseButton>
      </div>
    </BaseDialog>
  </form>
</template>

<style scoped>
.sheet {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-4);
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
}
.sheet :deep(input),
.sheet :deep(button),
.sheet :deep([role="combobox"]) {
  scroll-margin-bottom: 96px;
}
.count {
  display: grid;
  gap: var(--space-2);
}
.big {
  font-family: var(--font-display);
  font-size: 44px;
  font-weight: 700;
  line-height: 1;
}
.big--old {
  opacity: 0.45;
}
@media (max-width: 479.98px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

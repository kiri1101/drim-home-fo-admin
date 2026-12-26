<script setup lang="ts">
import type { PromotionDetail } from '#shared/types/promotion'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ promotion: PromotionDetail, today: string, save: (lastDay: string) => Promise<void> }>()

const { form, blocked, pending, errors, notice, submit } = useSubmission()
const lastDay = ref(props.promotion.lastDay)
const same = computed(() => lastDay.value === props.promotion.lastDay)
const { preview, pending: counting } = usePromotionPreview(() => same.value ? null : { first_day: props.promotion.firstDay, last_day: lastDay.value })

watch(visible, (opened) => {
  if (opened) {
    lastDay.value = props.promotion.lastDay
  }
})

const outcome = computed(() => {
  const { agents, plan, freeListings } = props.promotion
  const schedule = preview.value?.schedule
  const keep = `${agents > 1 ? `Les ${agents.toLocaleString('fr-FR')} agents garderont` : 'Les agents garderont'} ${plan.name} jusqu’au ${dayLabel(lastDay.value)}.`
  const after = !counting.value && schedule && freeListings !== null ? ` Leurs annonces en trop passeront en brouillon le ${dayLabel(schedule.comesDownOn)}.` : ''
  return `${keep}${after} Les rappels suivront la nouvelle date.`
})
</script>

<template>
  <BaseDialog v-model:visible="visible" title="Changer la date de fin" :closable="!pending">
    <form ref="form" novalidate @submit.prevent="submit(() => save(lastDay))">
      <InputDay v-model="lastDay" label="Dernier jour" :hint="`Aujourd’hui prévu : ${fullDayLabel(promotion.lastDay)}.`" :min="today" :error="errors.last_day" />
      <p v-if="!same" aria-live="polite">{{ outcome }}</p>
      <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
      <div class="dialog__actions">
        <BaseButton :disabled="pending" @click="visible = false">Annuler</BaseButton>
        <BaseButton type="submit" variant="primary" :disabled="blocked || same">Enregistrer</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>

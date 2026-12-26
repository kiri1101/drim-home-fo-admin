<script setup lang="ts">
import type { PromotionSchedule } from '#shared/types/promotion'

const props = defineProps<{ firstDay: string, plan: string, schedule: PromotionSchedule, freeListings: number | null, stopped?: boolean }>()

const steps = computed(() => {
  const { lastDay, reminders, onlineUntil, comesDownOn } = props.schedule
  const [first, ...others] = reminders
  const kept = props.freeListings
  return [
    { day: dayLabel(props.firstDay), text: `Les agents reçoivent ${props.plan} et un e-mail.` },
    ...(first === undefined || props.stopped ? [] : [{ day: dayLabel(first), text: others.length > 0 ? `Premier rappel, puis ${daysLabel(others)}.` : 'Rappel par e-mail.' }]),
    { day: dayLabel(lastDay), text: props.stopped ? `Promotion arrêtée.${others.length > 0 ? ` Rappels ${daysLabel(others)}.` : ''}` : 'Dernier jour de la promotion.' },
    ...(onlineUntil > lastDay ? [{ day: shortPeriodLabel(nextDay(lastDay), onlineUntil), text: `${counted(daysBetween(lastDay, onlineUntil), 'jour')} de plus, déjà prévus pour toutes les formules.` }] : []),
    { day: dayLabel(comesDownOn), text: kept === null ? 'Les agents reviennent à la formule gratuite.' : `Chaque agent garde ${counted(kept, 'annonce')} en ligne. Les autres passent en brouillon.` },
  ]
})
</script>

<template>
  <ol class="dates">
    <li v-for="step in steps" :key="step.text"><b>{{ step.day }}</b><span>{{ step.text }}</span></li>
  </ol>
</template>

<style scoped>
.dates {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.dates li {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: var(--space-3);
}
@media (max-width: 639.98px) {
  .dates li {
    grid-template-columns: 96px minmax(0, 1fr);
  }
}
</style>

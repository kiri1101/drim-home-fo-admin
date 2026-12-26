<script setup lang="ts">
import DatePicker from 'primevue/datepicker'

const model = defineModel<string>({ required: true })
defineProps<{ label: string, hint?: string, error?: string, min?: string, max?: string, clearable?: boolean }>()

const id = useId()

function toDate(day?: string): Date | undefined {
  if (!day) {
    return undefined
  }
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year!, month! - 1, date)
}

const chosen = computed({
  get: () => toDate(model.value) ?? null,
  set: (date: Date | null) => {
    model.value = date === null ? '' : [String(date.getFullYear()), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
  },
})

function openFromInput(event: MouseEvent): void {
  if (event.target instanceof HTMLInputElement) {
    (event.currentTarget as HTMLElement).querySelector('button')?.click()
  }
}

const PT = {
  dropdown: { class: 'day__open' },
  panel: { class: 'day__panel' },
  header: { class: 'day__head' },
  title: { class: 'day__title' },
  selectMonth: { class: 'day__switch' },
  selectYear: { class: 'day__switch' },
  pcPrevButton: { root: { class: 'day__arrow' } },
  pcNextButton: { root: { class: 'day__arrow' } },
  dayView: { class: 'day__table' },
  weekDay: { class: 'day__weekday' },
  dayCell: { class: 'day__cell' },
  day: { class: 'day__date' },
  monthView: { class: 'day__grid' },
  month: { class: 'day__choice' },
  yearView: { class: 'day__grid' },
  year: { class: 'day__choice' },
  buttonbar: { class: 'day__foot' },
  pcTodayButton: { root: { class: 'day__foot-button' } },
  pcClearButton: { root: { class: 'day__foot-button' } },
}
</script>

<template>
  <InputFrame :id="id" v-slot="{ describedBy, invalid }" :label="label" :hint="hint" :error="error">
    <DatePicker
      v-model="chosen"
      :input-id="id"
      :manual-input="false"
      :show-on-focus="false"
      show-icon
      icon="pi pi-calendar"
      prev-icon="pi pi-chevron-left"
      next-icon="pi pi-chevron-right"
      :min-date="toDate(min)"
      :max-date="toDate(max)"
      :show-button-bar="clearable"
      placeholder="Choisir une date"
      :invalid="invalid"
      :class="['input', 'day', { 'input--error': invalid }]"
      :pt="{ ...PT, pcInputText: { root: { 'aria-describedby': describedBy } } }"
      @click="openFromInput"
    />
  </InputFrame>
</template>

<style>
.day {
  position: relative;
  padding-right: 0;
}
.input.day input {
  cursor: pointer;
  text-overflow: ellipsis;
}
.day input::placeholder {
  color: var(--color-muted);
  opacity: 1;
}
.day__open {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  width: 44px;
  min-height: var(--tap-control);
  margin-block: -1px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
}
.day__open:focus-visible {
  outline-offset: -2px;
}
.day__panel {
  --p-anchor-gutter: var(--space-1);
  width: min(328px, calc(100vw - 16px));
  min-width: 0 !important;
  padding: var(--space-3);
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-sm);
  box-shadow: var(--shadow-overlay);
}
.day__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.day__title {
  display: flex;
}
.day__switch,
.day__arrow,
.day__foot-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 44px;
  padding: 0 var(--space-2);
  border: 0;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-ink);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.day__switch:hover,
.day__arrow:hover,
.day__foot-button:hover,
.day__date:hover,
.day__choice:hover {
  background: var(--color-shell);
}
.day__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.day__weekday {
  padding: var(--space-1) 0;
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: center;
}
.day__cell {
  padding: 0;
}
.day__date,
.day__choice {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  border-radius: var(--radius-input);
  cursor: pointer;
}
.day__date:focus-visible,
.day__choice:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: -2px;
}
.day__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-1);
}
.day__choice {
  min-height: 44px;
}
.day__cell[data-p-today="true"] .day__date {
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.day__date[aria-disabled="true"],
.day__choice[data-p-disabled="true"],
.day__cell[data-p-other-month="true"] .day__date {
  color: var(--color-muted);
  opacity: 0.55;
}
.day__date[aria-disabled="true"],
.day__choice[data-p-disabled="true"] {
  background: transparent;
  cursor: default;
}
.day__date[aria-selected="true"],
.day__choice[data-p-selected="true"] {
  background: var(--color-action);
  color: var(--color-surface);
}
.day__foot {
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-2);
  border-top: 1px solid var(--color-hairline);
}
.day__foot-button {
  color: var(--color-action);
}
</style>

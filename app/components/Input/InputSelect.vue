<script setup lang="ts">
import type { Named } from '#shared/types/promotion'
import Select from 'primevue/select'

const model = defineModel<string>({ required: true })
defineProps<{ label: string, options: Named[], placeholder: string, hint?: string, error?: string }>()

const id = useId()

const PT = {
  dropdown: { class: 'choice__open' },
  overlay: { class: 'choice__panel' },
  listContainer: { class: 'choice__scroll' },
  list: { class: 'choice__list' },
  option: { class: 'choice__option' },
  emptyMessage: { class: 'choice__none' },
}
</script>

<template>
  <InputFrame :id="id" v-slot="{ describedBy, invalid }" :label="label" :hint="hint" :error="error">
    <Select
      v-model="model"
      :label-id="id"
      :options="options"
      option-label="name"
      option-value="id"
      :placeholder="placeholder"
      dropdown-icon="pi pi-chevron-down"
      scroll-height="16rem"
      :invalid="invalid"
      :aria-labelledby="`${id}-label ${id}`"
      empty-message="Aucun choix possible"
      selection-message="Option choisie"
      empty-selection-message="Aucun choix"
      :class="['input', 'choice', { 'input--error': invalid }]"
      :pt="{ ...PT, label: { 'class': 'choice__value', 'aria-describedby': describedBy } }"
    />
  </InputFrame>
</template>

<style>
.choice {
  cursor: pointer;
}
.choice__value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.choice__value:focus-visible {
  outline: none;
}
.choice__open {
  flex: none;
  color: var(--color-muted);
}
.choice__panel {
  --p-anchor-gutter: var(--space-1);
  overflow: hidden;
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-input);
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: var(--text-sm);
  box-shadow: var(--shadow-overlay);
}
.choice__scroll {
  overflow-y: auto;
}
.choice__list {
  margin: 0;
  padding: var(--space-1);
  list-style: none;
}
.choice__option,
.choice__none {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: var(--tap-control);
  padding: 0 var(--space-3);
  border-radius: var(--radius-chip);
}
.choice__option {
  cursor: pointer;
}
.choice__option:hover,
.choice__option[data-p-focused="true"] {
  background: var(--color-shell);
}
.choice__option[aria-selected="true"] {
  font-weight: 600;
}
</style>

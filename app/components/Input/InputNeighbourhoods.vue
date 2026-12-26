<script setup lang="ts">
import type { Neighbourhood } from '#shared/types/promotion'
import AutoComplete, { type AutoCompleteCompleteEvent } from 'primevue/autocomplete'

const model = defineModel<string[]>({ required: true })
const props = defineProps<{ label: string, options: Neighbourhood[], hint?: string, error?: string }>()

const id = useId()
const typed = ref('')
const suggestions = ref<Neighbourhood[]>([])

const chosen = computed({
  get: () => model.value.flatMap(wanted => props.options.find(place => place.id === wanted) ?? []),
  set: (places: Neighbourhood[]) => {
    model.value = places.map(place => place.id)
  },
})

const noneFound = computed(() => typed.value !== '' && suggestions.value.length === 0 ? 'Aucun quartier trouvé' : ' ')

function suggest({ query }: AutoCompleteCompleteEvent): void {
  typed.value = query
  suggestions.value = props.options
    .filter(place => !model.value.includes(place.id) && neighbourhoodMatches(place, query))
    .sort((one, other) => one.name.localeCompare(other.name, 'fr'))
}

function keepFormOpen(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement) {
    event.preventDefault()
  }
}

const PT = {
  inputMultiple: { class: 'picker__chips' },
  inputChip: { class: 'picker__entry' },
  overlay: { class: 'choice__panel' },
  listContainer: { class: 'choice__scroll' },
  list: { class: 'choice__list' },
  option: { class: 'choice__option' },
  emptyMessage: { class: 'choice__none' },
}
</script>

<template>
  <InputFrame :id="id" v-slot="{ describedBy, invalid }" :label="label" :hint="hint" :error="error">
    <AutoComplete
      v-model="chosen"
      multiple
      auto-option-focus
      force-selection
      placeholder="Écrire un quartier"
      :input-id="id"
      :aria-labelledby="`${id}-label`"
      :suggestions="suggestions"
      option-label="name"
      data-key="id"
      :delay="100"
      scroll-height="16rem"
      :invalid="invalid"
      :empty-search-message="noneFound"
      search-message="{0} quartiers proposés"
      selection-message="{0} quartiers choisis"
      empty-selection-message="Aucun quartier choisi"
      :class="['picker__box', { 'input--error': invalid }]"
      input-class="picker__typed"
      :pt="{ ...PT, input: { 'aria-describedby': describedBy } }"
      @complete="suggest"
      @keydown.enter="keepFormOpen"
    >
      <template #chip="{ value, removeCallback }">
        <BaseChip :active="false" :aria-label="`Retirer ${value.name}`" @click="removeCallback">{{ value.name }}<i class="pi pi-times picker__remove" aria-hidden="true" /></BaseChip>
      </template>
      <template #option="{ option }">
        <span>{{ option.name }}</span>
        <span v-if="matchingAlias(option, typed)" class="field__hint">aussi écrit « {{ matchingAlias(option, typed) }} »</span>
      </template>
    </AutoComplete>
  </InputFrame>
</template>

<style>
.picker__box {
  display: block;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-input);
  background: var(--color-surface);
}
.picker__box.input--error {
  border-color: var(--color-danger);
}
.picker__box:focus-within {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
}
.picker__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}
.picker__chips:focus-visible,
.picker__typed:focus-visible {
  outline: none;
}
.picker__remove {
  margin-left: var(--space-2);
  font-size: 0.75em;
}
.picker__typed::placeholder {
  color: var(--color-muted);
  opacity: 1;
}
.picker__entry {
  flex: 1 1 16ch;
  min-width: 16ch;
}
.picker__typed {
  width: 100%;
  min-height: var(--tap-control);
  padding: 0 var(--space-1);
  border: 0;
  background: transparent;
  color: var(--color-ink);
  font: inherit;
}
</style>

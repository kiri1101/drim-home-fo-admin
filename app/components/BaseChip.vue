<script setup lang="ts">
defineProps<{ active: boolean }>()
</script>

<template>
  <button type="button" :class="['chip', { 'chip--on': active }]" :aria-pressed="active"><slot /></button>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--tap-chip);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-control);
  border-radius: var(--radius-chip);
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-xs);
  cursor: pointer;
}
.chip:hover {
  border-color: var(--color-ink);
}
.chip--on {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-surface);
}
</style>

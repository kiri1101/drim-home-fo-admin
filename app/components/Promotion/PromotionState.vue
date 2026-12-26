<script setup lang="ts">
import type { Promotion } from '#shared/types/promotion'

defineProps<{ status: Promotion['status'] }>()
</script>

<template>
  <span :class="['state', `state--${status}`]">{{ STATUS_LABELS[status] }}</span>
</template>

<style scoped>
.state {
  display: inline-flex;
  align-items: center;
  align-self: start;
  justify-self: end;
  padding: 2px var(--space-2);
  border-radius: var(--radius-chip);
  background: var(--color-hairline);
  color: var(--color-ink);
  font-size: var(--text-xs);
  font-weight: 600;
  white-space: nowrap;
}
.state--running {
  background: color-mix(in srgb, var(--color-trust) 12%, var(--color-surface));
  color: var(--color-trust);
}
.state--scheduled {
  background: color-mix(in srgb, var(--color-warning) 12%, var(--color-surface));
  color: var(--color-warning);
}
</style>

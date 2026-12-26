<template>
  <div class="decide"><slot /></div>
</template>

<style scoped>
.decide {
  position: sticky;
  z-index: 1;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  margin: auto calc(-1 * var(--space-5)) calc(-1 * var(--space-5));
  padding: var(--space-3) var(--space-5);
  border-top: 1px solid var(--color-hairline);
  background: var(--color-surface);
}
.decide :deep(p) {
  flex: 1;
  margin: 0;
}
@media (max-width: 1023.98px) {
  .decide {
    margin: auto calc(-1 * var(--space-4)) calc(-1 * var(--space-4));
    padding: var(--space-3) var(--space-4);
  }
}
@media (max-width: 639.98px) {
  .decide {
    flex-wrap: wrap;
  }
  .decide :deep(p) {
    flex-basis: 100%;
    font-size: var(--text-xs);
  }
  .decide :deep(.btn) {
    flex: 1;
  }
}
</style>

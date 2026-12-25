<template>
  <span class="brand"><span class="brand__name">DrymHome</span><span class="brand__tag">Admin</span></span>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: baseline;
  gap: var(--space-2);
}
.brand__name {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--text-xl);
}
.brand__tag {
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: 600;
}
</style>

<template>
  <main class="signin">
    <BaseCard class="signin__card">
      <AdminBrand />
      <slot />
    </BaseCard>
  </main>
</template>

<style scoped>
.signin {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: var(--space-4);
}
.signin__card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
  width: 100%;
  max-width: 400px;
  padding: var(--space-5);
}
.signin__card :deep(h1) {
  font-size: var(--text-2xl);
}
.signin__card :deep(p) {
  margin: 0;
}
.signin__card :deep(form) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}
.signin__card :deep(.link--target) {
  justify-self: start;
}
@media (max-width: 639.98px) {
  .signin__card {
    padding: var(--space-4);
  }
}
</style>

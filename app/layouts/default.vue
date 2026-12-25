<template>
  <div class="admin">
    <aside class="admin__side">
      <AdminBrand class="admin__brand" />
      <AdminNav />
    </aside>
    <div class="admin__main">
      <header class="admin__top">
        <span class="admin__phone"><NavMenu /><AdminBrand /></span>
        <span class="grow" />
        <AccountMenu />
      </header>
      <main class="admin__page"><slot /></main>
    </div>
  </div>
</template>

<style scoped>
.admin {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  min-height: 100vh;
}
.admin__side {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: var(--space-5) var(--space-3);
  border-right: 1px solid var(--color-hairline);
  background: var(--color-surface);
}
.admin__brand {
  padding: 0 var(--space-3);
}
.admin__main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.admin__top {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: 60px;
  padding: var(--space-2) var(--space-5);
  border-bottom: 1px solid var(--color-hairline);
  background: var(--color-surface);
}
.admin__phone {
  display: none;
  flex: none;
  align-items: center;
  gap: var(--space-3);
}
.admin__phone :deep(.brand__tag) {
  display: none;
}
.admin__page {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--space-4);
  padding: var(--space-5);
}
.admin__page :deep(h1) {
  font-size: var(--text-2xl);
}
@media (max-width: 1023.98px) {
  .admin {
    grid-template-columns: minmax(0, 1fr);
  }
  .admin__side {
    display: none;
  }
  .admin__phone {
    display: inline-flex;
  }
  .admin__top {
    padding-inline: var(--space-4);
  }
  .admin__page {
    padding: var(--space-4);
  }
}
</style>

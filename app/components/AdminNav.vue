<script setup lang="ts">
const route = useRoute()

const GROUPS = [
  { label: 'À traiter', links: [{ to: '/', label: 'Identités', covers: ['/', '/identites'] }] },
]

const isCurrent = (covers: string[]): boolean => covers.some(path => route.path === path || (path !== '/' && route.path.startsWith(`${path}/`)))
</script>

<template>
  <nav aria-label="Navigation principale" class="adminnav">
    <div v-for="group in GROUPS" :key="group.label">
      <p class="adminnav__label">{{ group.label }}</p>
      <ul>
        <li v-for="link in group.links" :key="link.to">
          <NuxtLink :to="link.to" :class="['adminnav__link', { 'adminnav__link--on': isCurrent(link.covers) }]" :aria-current="isCurrent(link.covers) ? 'page' : undefined">{{ link.label }}</NuxtLink>
        </li>
      </ul>
    </div>
  </nav>
</template>

<style scoped>
.adminnav {
  display: grid;
  gap: var(--space-5);
}
.adminnav ul {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.adminnav__label {
  margin: 0 0 var(--space-1);
  padding: 0 var(--space-3);
  color: var(--color-muted);
  font-size: var(--text-xs);
  font-weight: 600;
}
.adminnav__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: var(--tap-control);
  padding: 0 var(--space-3);
  border-radius: var(--radius-input);
  color: var(--color-ink);
  text-decoration: none;
}
.adminnav__link:hover {
  background: var(--color-shell);
}
.adminnav__link--on {
  background: var(--color-shell);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--color-action);
}
</style>

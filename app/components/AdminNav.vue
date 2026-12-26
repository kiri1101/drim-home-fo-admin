<script setup lang="ts">
const route = useRoute()
const { data: queue } = useQueue()
const waiting = computed(() => queue.value?.waiting ?? 0)

const GROUPS = [
  { label: 'À traiter', links: [{ to: '/', label: 'Identités', covers: ['/', '/identites'], countsQueue: true }] },
  { label: 'Gestion', links: [{ to: '/promotions', label: 'Promotions', covers: ['/promotions'], countsQueue: false }] },
]

const isCurrent = (covers: string[]): boolean => covers.some(path => route.path === path || (path !== '/' && route.path.startsWith(`${path}/`)))
</script>

<template>
  <nav aria-label="Navigation principale" class="adminnav">
    <div v-for="group in GROUPS" :key="group.label">
      <p class="adminnav__label">{{ group.label }}</p>
      <ul>
        <li v-for="link in group.links" :key="link.to">
          <NuxtLink :to="link.to" :class="['adminnav__link', { 'adminnav__link--on': isCurrent(link.covers) }]" :aria-current="isCurrent(link.covers) ? 'page' : undefined">{{ link.label }}<span v-if="link.countsQueue && waiting > 0" class="adminnav__count">{{ waiting }}<span class="visually-hidden"> en attente</span></span></NuxtLink>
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
.adminnav__count {
  min-width: 22px;
  padding: 2px 6px;
  border-radius: var(--radius-chip);
  background: var(--color-action);
  color: var(--color-surface);
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: center;
}
.adminnav__link--on {
  background: var(--color-shell);
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--color-action);
}
</style>

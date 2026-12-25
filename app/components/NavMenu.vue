<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'

const route = useRoute()
const open = ref(false)
const opener = ref<ComponentPublicInstance | null>(null)

const PT = {
  mask: { class: 'navmenu__mask' },
  root: { class: 'navmenu' },
  header: { class: 'navmenu__head' },
  pcCloseButton: { root: { class: 'navmenu__close' }, label: { class: 'navmenu__close-label' } },
  content: { class: 'navmenu__body' },
}

watch(() => route.fullPath, () => {
  open.value = false
})

function giveFocusBack(): void {
  (opener.value?.$el as HTMLElement | undefined)?.focus()
}
</script>

<template>
  <Button ref="opener" class="navmenu__opener" aria-label="Ouvrir le menu" aria-haspopup="dialog" :aria-expanded="open" @click="open = true">
    <i class="pi pi-bars" aria-hidden="true" />
  </Button>
  <Drawer v-model:visible="open" aria-label="Menu" block-scroll close-icon="pi pi-times" :close-button-props="{ 'aria-label': 'Fermer le menu' }" :pt="PT" @after-hide="giveFocusBack">
    <template #header><AdminBrand /></template>
    <AdminNav />
  </Drawer>
</template>

<style>
.navmenu__opener {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-input);
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}
.navmenu__opener:hover {
  border-color: var(--color-border-control);
}
.navmenu__opener:focus-visible,
.navmenu__close:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
}
.navmenu__opener .pi {
  font-size: var(--text-lg);
}
.navmenu__mask {
  background: color-mix(in srgb, var(--color-ink) 45%, transparent);
}
.navmenu {
  display: flex;
  flex-direction: column;
  width: min(320px, 85vw);
  height: 100%;
  background: var(--color-surface);
  color: var(--color-ink);
  box-shadow: var(--shadow-overlay);
}
.navmenu__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border-bottom: 1px solid var(--color-hairline);
}
.navmenu__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
}
.navmenu__close:hover {
  background: var(--color-shell);
  color: var(--color-ink);
}
.navmenu__close-label {
  display: none;
}
.navmenu__body {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-2) var(--space-3);
}
.p-drawer-enter-active,
.p-drawer-leave-active {
  transition: transform 200ms ease-out;
}
.p-drawer-enter-from,
.p-drawer-leave-to {
  transform: translateX(-100%);
}
</style>

<script setup lang="ts">
import Dialog from 'primevue/dialog'

const visible = defineModel<boolean>('visible', { required: true })
withDefaults(defineProps<{ title: string, wide?: boolean, closable?: boolean }>(), { wide: false, closable: true })

const PT = { mask: { class: 'dialog__mask' }, header: { class: 'dialog__head' }, title: { class: 'dialog__title' }, content: { class: 'dialog__body' }, pcCloseButton: { root: { class: 'dialog__close' }, label: { class: 'visually-hidden' } } }
</script>

<template>
  <Dialog v-model:visible="visible" modal block-scroll :draggable="false" :header="title" :closable="closable" :close-on-escape="closable" close-icon="pi pi-times" :close-button-props="{ 'aria-label': 'Fermer' }" :pt="{ ...PT, root: { class: ['dialog', { 'dialog--wide': wide }] } }">
    <slot />
  </Dialog>
</template>

<style>
.dialog__mask {
  padding: var(--space-4);
  background: color-mix(in srgb, var(--color-ink) 45%, transparent);
}
.dialog {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: min(480px, 100%);
  max-height: 92vh;
  padding: var(--space-5);
  overflow-y: auto;
  border-radius: var(--radius-card);
  background: var(--color-surface);
  color: var(--color-ink);
  box-shadow: var(--shadow-overlay);
}
.dialog--wide {
  width: min(1100px, 100%);
}
.dialog__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}
.dialog__title {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: var(--text-xl);
  line-height: 1.15;
}
.dialog__close {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: calc(-1 * var(--space-2));
  border: 0;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
}
.dialog__close:hover {
  background: var(--color-shell);
  color: var(--color-ink);
}
.dialog__body,
.dialog__body form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}
.dialog__body p {
  margin: 0;
}
.dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}
@media (max-width: 639.98px) {
  .dialog__mask {
    align-items: flex-end !important;
    padding: 0;
  }
  .dialog {
    width: 100%;
    padding: var(--space-4);
    border-radius: var(--radius-card) var(--radius-card) 0 0;
  }
  .dialog__actions .btn {
    flex: 1;
  }
}
</style>

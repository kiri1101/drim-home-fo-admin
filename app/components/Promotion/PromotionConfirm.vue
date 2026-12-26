<script setup lang="ts">
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ title: string, action: string, act: () => Promise<void> }>()

const { blocked, pending, notice, submit } = useSubmission()
</script>

<template>
  <BaseDialog v-model:visible="visible" :title="title" :closable="!pending">
    <slot />
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <div class="dialog__actions">
      <BaseButton :disabled="pending" autofocus @click="visible = false">Annuler</BaseButton>
      <BaseButton variant="danger" :disabled="blocked" @click="submit(act)">{{ action }}</BaseButton>
    </div>
  </BaseDialog>
</template>

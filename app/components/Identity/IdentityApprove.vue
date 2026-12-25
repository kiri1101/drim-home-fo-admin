<script setup lang="ts">
import type { Verification } from '#shared/types/verification'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ request: Verification, decide: () => Promise<void> }>()

const { blocked, pending, notice, submit } = useSubmission()
const name = computed(() => fullName(props.request))
</script>

<template>
  <BaseDialog v-model:visible="visible" :title="`Approuver l’identité ${ofPerson(name)} ?`" :closable="!pending">
    <p>Le badge « Identité vérifiée » apparaîtra sur son compte{{ request.isAgent ? ` et ${request.firstName} pourra publier ses annonces` : '' }}.</p>
    <p class="meta">Cette décision ne peut pas être annulée ici.</p>
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <div class="dialog__actions">
      <BaseButton :disabled="pending" autofocus @click="visible = false">Annuler</BaseButton>
      <BaseButton variant="primary" :disabled="blocked" @click="submit(decide)">Approuver</BaseButton>
    </div>
  </BaseDialog>
</template>

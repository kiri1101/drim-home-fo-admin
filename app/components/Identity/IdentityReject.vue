<script setup lang="ts">
import type { Verification } from '#shared/types/verification'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ request: Verification, decide: (reason: string) => Promise<void> }>()

const { form, blocked, pending, errors, notice, submit } = useSubmission()
const reason = ref('')
const tried = ref(false)
const missing = computed(() => tried.value && reason.value.trim() === '')
const name = computed(() => fullName(props.request))
const error = computed(() => missing.value ? 'Écrivez la raison du refus.' : errors.value.rejection_reason)
const wait = computed(() => `${props.request.retryHours} heure${props.request.retryHours > 1 ? 's' : ''}`)

async function refuse(): Promise<void> {
  tried.value = true
  if (missing.value) {
    await nextTick()
    form.value?.querySelector('textarea')?.focus()
    return
  }
  await submit(() => props.decide(reason.value))
}
</script>

<template>
  <BaseDialog v-model:visible="visible" :title="`Refuser l’identité ${ofPerson(name)}`" :closable="!pending">
    <form ref="form" novalidate @submit.prevent="refuse">
      <div class="field" role="group" aria-labelledby="reasons">
        <span id="reasons" class="field__label">Motif</span>
        <div class="chips">
          <BaseChip v-for="option in REASONS" :key="option.label" :active="reason.includes(option.message)" @click="reason = toggleReason(reason, option.message)">{{ option.label }}</BaseChip>
        </div>
      </div>
      <InputArea v-model="reason" :label="`Message pour ${request.firstName}`" :hint="`${request.firstName} lira ce message mot pour mot. 1 000 caractères au plus.`" :error="error" :maxlength="MAX_REASON" rows="4" />
      <p v-if="request.isLastAttempt" class="notice"><span><b>{{ attemptLabel(request.attempt) }} demande sur {{ request.maxAttempts }}.</b> Si vous refusez, cette personne ne pourra plus envoyer de documents.</span></p>
      <p v-else class="meta">{{ request.firstName }} pourra envoyer de nouveaux documents dans {{ wait }}.</p>
      <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
      <div class="dialog__actions">
        <BaseButton :disabled="pending" @click="visible = false">Annuler</BaseButton>
        <BaseButton type="submit" variant="danger" :disabled="blocked">Refuser</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>

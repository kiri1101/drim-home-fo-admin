<script setup lang="ts">
const model = defineModel<string>({ required: true })
defineProps<{ error?: string }>()
</script>

<template>
  <InputField v-model="model" class="code" label="Code à 6 chiffres" :error="error" inputmode="numeric" autocomplete="one-time-code" maxlength="9" spellcheck="false" required />
</template>

<style>
.input.code {
  font-size: var(--text-lg);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.1em;
}
</style>

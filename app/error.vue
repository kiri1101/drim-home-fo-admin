<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)

useSeoMeta({ title: () => `${notFound.value ? 'Page introuvable' : 'Erreur'} · DrymHome Admin` })
</script>

<template>
  <main class="wrap error">
    <p class="eyebrow">Erreur {{ error.statusCode }}</p>
    <h1>{{ notFound ? 'Cette page est introuvable' : 'Une erreur est survenue' }}</h1>
    <p class="lede">{{ notFound ? 'Le lien est peut-être incomplet.' : 'Réessayez dans un instant.' }}</p>
    <BaseButton variant="primary" @click="clearError({ redirect: '/' })">Retour à l’accueil</BaseButton>
  </main>
</template>

<style scoped>
.error {
  display: grid;
  gap: var(--space-3);
  justify-items: start;
  padding-block: var(--space-8);
}
.error h1 {
  font-size: var(--text-3xl);
}
</style>

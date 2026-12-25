<script setup lang="ts">
const { signOut } = useAccount()
const failed = ref(false)

async function leave(): Promise<void> {
  failed.value = false
  await signOut().catch(() => {
    failed.value = true
  })
}
</script>

<template>
  <button type="button" class="link link--target" @click="leave">Revenir à la connexion</button>
  <p v-if="failed" class="field__error" role="alert">La déconnexion n’a pas abouti. Réessayez.</p>
</template>

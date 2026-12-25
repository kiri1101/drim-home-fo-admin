<script setup lang="ts">
definePageMeta({ layout: 'signin' })

const { account, signIn } = useAccount()
const { blocked, errors, notice, submit } = useSubmission()

const email = ref('')
const password = ref('')

function send(): void {
  void submit(async () => {
    await signIn({ email: email.value, password: password.value })
    await navigateTo(pageInstead('/connexion', account.value?.step ?? null))
  })
}

useSeoMeta({ title: 'Connexion · DrymHome Admin' })
</script>

<template>
  <h1>Connexion</h1>
  <form ref="form" method="post" @submit.prevent="send">
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <InputField v-model="email" label="E-mail" :error="errors.email" type="email" autocomplete="username" autocapitalize="none" inputmode="email" spellcheck="false" required />
    <InputPassword v-model="password" label="Mot de passe" :error="errors.password" autocomplete="current-password" required />
    <BaseButton variant="primary" type="submit" block :disabled="blocked">Se connecter</BaseButton>
  </form>
  <p class="fineprint">Réservé à l’équipe DrymHome.</p>
</template>

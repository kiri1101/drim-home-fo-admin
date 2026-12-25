<script setup lang="ts">
definePageMeta({ layout: 'signin' })

const { sendCode } = useAccount()
const { blocked, errors, notice, submit } = useSubmission()

const code = ref('')
const recoveryCode = ref('')
const phoneLost = ref(false)

function send(): void {
  void submit(async () => {
    await sendCode(phoneLost.value ? { recovery_code: recoveryCode.value } : { code: code.value })
    await navigateTo('/')
  })
}

useSeoMeta({ title: () => `${phoneLost.value ? 'Code de secours' : 'Votre code'} · DrymHome Admin` })
</script>

<template>
  <h1>{{ phoneLost ? 'Code de secours' : 'Votre code' }}</h1>
  <p v-if="phoneLost" class="meta">Écrivez un des codes gardés quand vous avez activé la protection.</p>
  <p v-else class="meta">Ouvrez votre application d’authentification et écrivez le code affiché pour DrymHome.</p>
  <form ref="form" method="post" @submit.prevent="send">
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <InputField v-if="phoneLost" key="recovery" v-model="recoveryCode" label="Code de secours" :error="errors.recovery_code" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" required />
    <InputCode v-else key="code" v-model="code" :error="errors.code" />
    <BaseButton variant="primary" type="submit" block :disabled="blocked">Continuer</BaseButton>
  </form>
  <p v-if="phoneLost" class="fineprint">Vous n’avez plus vos codes ? Le superadministrateur peut remettre la protection à zéro.</p>
  <button type="button" class="link link--target" @click="phoneLost = !phoneLost">{{ phoneLost ? 'Utiliser l’application' : 'Utiliser un code de secours' }}</button>
  <BackToSignIn />
</template>

<script setup lang="ts">
import type { ProtectionSetup } from '#shared/types/account'

definePageMeta({ layout: 'signin' })

const { startProtection, confirmProtection } = useAccount()
const { blocked, errors, notice, submit } = useSubmission()

const setup = ref<ProtectionSetup | null>(null)
const setupFailure = ref<string | null>(null)
const code = ref('')
const recoveryCodes = ref<string[]>([])
const copied = ref<'yes' | 'failed' | null>(null)
const codesTitle = useTemplateRef<HTMLElement>('codesTitle')

const readableKey = computed(() => setup.value?.key.match(/.{1,4}/g)?.join(' ') ?? '')

async function prepare(): Promise<void> {
  setupFailure.value = null
  try {
    setup.value = await startProtection()
    if (setup.value === null) {
      await navigateTo('/connexion/code')
    }
  } catch (error) {
    setupFailure.value = formFailure(error).message
  }
}

function send(): void {
  void submit(async () => {
    recoveryCodes.value = await confirmProtection(code.value)
    await nextTick()
    codesTitle.value?.focus()
  })
}

async function copy(): Promise<void> {
  copied.value = await navigator.clipboard.writeText(recoveryCodes.value.join('\n')).then(() => 'yes' as const, () => 'failed' as const)
}

function warnBeforeLosingCodes(event: BeforeUnloadEvent): void {
  if (recoveryCodes.value.length > 0) {
    event.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeLosingCodes)
  void prepare()
})
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeLosingCodes))

useSeoMeta({ title: () => `${recoveryCodes.value.length > 0 ? 'Codes de secours' : 'Protégez votre compte'} · DrymHome Admin` })
</script>

<template>
  <template v-if="recoveryCodes.length > 0">
    <h1 ref="codesTitle" tabindex="-1">Gardez vos codes de secours</h1>
    <p>Si vous perdez votre téléphone, un de ces codes vous permettra d’entrer. Chaque code ne sert qu’une fois.</p>
    <ul class="codes" aria-label="Codes de secours">
      <li v-for="recoveryCode in recoveryCodes" :key="recoveryCode">{{ recoveryCode }}</li>
    </ul>
    <p class="notice">Vous ne reverrez plus ces codes. Notez-les ou imprimez-les, mais pas sur votre téléphone.</p>
    <BaseButton block @click="copy">{{ copied === 'yes' ? 'Codes copiés' : 'Copier les codes' }}</BaseButton>
    <p v-if="copied === 'failed'" class="field__error" role="alert">La copie n’a pas marché. Notez les codes à la main.</p>
    <BaseButton variant="primary" block @click="navigateTo('/')">J’ai gardé mes codes</BaseButton>
  </template>
  <template v-else>
    <h1>Protégez votre compte</h1>
    <p class="meta">Un code sera demandé à chaque connexion, en plus du mot de passe.</p>
    <ol class="steps">
      <li>Installez une application d’authentification sur votre téléphone, comme Google Authenticator.</li>
      <li>Scannez ce code avec l’application.</li>
      <li>Écrivez le code qu’elle affiche.</li>
    </ol>
    <div v-if="setupFailure" class="notice" role="alert">
      <span class="grow">{{ setupFailure }}</span>
      <button type="button" class="link" @click="prepare">Réessayer</button>
    </div>
    <template v-else>
      <div class="qr" :aria-busy="setup === null">
        <img v-if="setup" :src="setup.qrCode" width="180" height="180" alt="Code QR à scanner avec l’application">
      </div>
      <p class="fineprint">Vous ne pouvez pas scanner ? Écrivez cette clé dans l’application :<br><b class="key">{{ readableKey }}</b></p>
    </template>
    <form ref="form" method="post" @submit.prevent="send">
      <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
      <InputCode v-model="code" :error="errors.code" />
      <BaseButton variant="primary" type="submit" block :disabled="blocked || setup === null">Activer</BaseButton>
    </form>
    <BackToSignIn />
  </template>
</template>

<style scoped>
.steps {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding-left: 20px;
  list-style: decimal;
}
.qr {
  justify-self: center;
  width: 182px;
  height: 182px;
  overflow: hidden;
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-input);
  background: var(--color-surface);
}
.key {
  color: var(--color-ink);
  font-size: var(--text-sm);
  letter-spacing: 0.06em;
}
.codes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-4);
  border: 1px solid var(--color-hairline);
  border-radius: var(--radius-input);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: center;
  list-style: none;
}
</style>

<script setup lang="ts">
import type { AutomaticOffer } from '#shared/types/promotion'
import ToggleSwitch from 'primevue/toggleswitch'

const { asAccount } = useAccount()
const { data: offers, error, status, refresh } = await useFetch<AutomaticOffer[]>('/api/offers', { key: 'offers' })
const saving = ref<string | null>(null)
const failure = ref<string | null>(null)

const PT = { root: { class: 'switch' }, input: { class: 'switch__input' }, slider: { class: 'switch__track' }, handle: { class: 'switch__knob' } }

async function turn(offer: AutomaticOffer, isOn: boolean): Promise<void> {
  const before = { isOn: offer.isOn, offSince: offer.offSince }
  failure.value = null
  saving.value = offer.id
  replace(offer.id, { isOn, offSince: null })
  try {
    replace(offer.id, await asAccount($fetch<typeof before>(`/api/offers/${offer.id}`, { method: 'PATCH', body: { isOn } })))
  } catch (cause) {
    replace(offer.id, before)
    failure.value = formFailure(cause).message
  } finally {
    saving.value = null
  }
}

function replace(id: string, change: Pick<AutomaticOffer, 'isOn' | 'offSince'>): void {
  offers.value = offers.value?.map(offer => offer.id === id ? { ...offer, ...change } : offer)
}
</script>

<template>
  <BaseCard as="section" class="fact">
    <h2>Offres automatiques</h2>
    <template v-if="error">
      <p role="alert">Les offres automatiques ne s’affichent pas. Réessayez dans un instant.</p>
      <div><BaseButton :disabled="status === 'pending'" @click="refresh()">Réessayer</BaseButton></div>
    </template>
    <template v-else>
      <p class="meta">Elles s’appliquent sans date de fin. Les désactiver ne retire rien aux agents qui les ont déjà.</p>
      <p v-if="failure" class="notice" role="alert">{{ failure }}</p>
      <div class="offers">
        <label v-for="offer in offers" :key="offer.id" class="offer">
          <span><b :id="`offer-${offer.id}`">{{ offerName(offer) }}</b><span class="meta">{{ offer.isOn ? offerText(offer) : offer.offSince ? `Désactivé depuis le ${fullDayLabel(offer.offSince)}` : 'Désactivé' }}</span></span>
          <ToggleSwitch :model-value="offer.isOn" :disabled="saving !== null" :aria-labelledby="`offer-${offer.id}`" :pt="PT" @update:model-value="isOn => turn(offer, Boolean(isOn))" />
        </label>
      </div>
    </template>
  </BaseCard>
</template>

<style scoped>
.offers {
  display: grid;
}
.offer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: 60px;
  padding-block: var(--space-2);
  border-top: 1px solid var(--color-hairline);
  cursor: pointer;
}
.offer b,
.offer .meta {
  display: block;
}
.offer :deep(.switch) {
  position: relative;
  flex: none;
  width: 44px;
  height: 24px;
}
.offer :deep(.switch__input) {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.offer :deep(.switch__track) {
  width: 44px;
  height: 24px;
  padding: 3px;
  border-radius: 12px;
  background: var(--color-border-control);
  transition: background 140ms ease-out;
}
.offer :deep(.switch__knob) {
  width: 18px;
  height: 18px;
  border-radius: 9px;
  background: var(--color-surface);
  transition: transform 140ms ease-out;
}
.offer :deep([data-p-checked="true"] .switch__track) {
  background: var(--color-trust);
}
.offer :deep([data-p-checked="true"] .switch__knob) {
  transform: translateX(20px);
}
.offer :deep(.switch__input:focus-visible + .switch__track) {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
}
</style>

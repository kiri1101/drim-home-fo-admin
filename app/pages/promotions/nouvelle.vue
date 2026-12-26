<script setup lang="ts">
import type { PromotionBody, PromotionDetail, PromotionOptions } from '#shared/types/promotion'

useSeoMeta({ title: 'Créer une promotion · DrymHome Admin' })

const { asAccount } = useAccount()
const { data: options, refresh } = await useFetch<PromotionOptions>('/api/promotions/options', { key: 'promotion-options' })
const done = useState<string | null>('promotion-done', () => null)

async function save(body: PromotionBody): Promise<void> {
  const created = await asAccount($fetch<PromotionDetail>('/api/promotions', { method: 'POST', body }))
  await navigateTo(`/promotions/${created.id}`)
  done.value = `« ${created.name} » est créée.`
}
</script>

<template>
  <div>
    <NuxtLink to="/promotions" class="link link--target"><i class="pi pi-arrow-left back" aria-hidden="true" />Promotions</NuxtLink>
    <h1>Créer une promotion</h1>
  </div>
  <PromotionForm v-if="options" :options="options" :save="save" />
  <BaseCard v-else as="section" class="fact">
    <p role="alert">Le formulaire ne s’ouvre pas. Réessayez dans un instant.</p>
    <div><BaseButton @click="refresh()">Réessayer</BaseButton></div>
  </BaseCard>
</template>

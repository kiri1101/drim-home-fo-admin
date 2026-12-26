<script setup lang="ts">
import type { PromotionBody, PromotionDetail, PromotionOptions } from '#shared/types/promotion'

const id = String(useRoute().params.id)
const { asAccount } = useAccount()
const [{ data: promotion, error, refresh }, { data: options, refresh: refreshOptions }] = await Promise.all([
  useFetch<PromotionDetail>(`/api/promotions/${encodeURIComponent(id)}`, { key: `promotion-form-${id}` }),
  useFetch<PromotionOptions>('/api/promotions/options', { key: 'promotion-options' }),
])
const done = useState<string | null>('promotion-done', () => null)

if (error.value?.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Unknown promotion', fatal: true })
}
if (promotion.value && promotion.value.status !== 'scheduled') {
  await navigateTo(`/promotions/${id}`, { replace: true })
}

useSeoMeta({ title: () => `Modifier ${promotion.value?.name ?? 'une promotion'} · DrymHome Admin` })

async function retry(): Promise<void> {
  await Promise.all([refresh(), refreshOptions()])
}

async function save(body: PromotionBody): Promise<void> {
  let message = `« ${body.name} » est enregistrée.`
  try {
    await asAccount($fetch(`/api/promotions/${id}`, { method: 'PUT', body }))
  } catch (cause) {
    if (errorCode(cause) !== 'PROMOTION_STARTED') {
      throw cause
    }
    message = 'Cette promotion vient de commencer. Vos changements ne sont pas enregistrés.'
  }
  await navigateTo(`/promotions/${id}`)
  done.value = message
}
</script>

<template>
  <div>
    <NuxtLink :to="`/promotions/${id}`" class="link link--target"><i class="pi pi-arrow-left back" aria-hidden="true" />{{ promotion?.name ?? 'Promotion' }}</NuxtLink>
    <h1>Modifier la promotion</h1>
  </div>
  <PromotionForm v-if="promotion && options" :options="options" :current="promotion" :save="save" />
  <BaseCard v-else as="section" class="fact">
    <p role="alert">Le formulaire ne s’ouvre pas. Réessayez dans un instant.</p>
    <div><BaseButton @click="retry">Réessayer</BaseButton></div>
  </BaseCard>
</template>

import type { PromotionDetail } from '#shared/types/promotion'

export default defineEventHandler(async (event): Promise<PromotionDetail> => {
  const { data } = await laravel<{ data: PromotionDetailPayload }>(event, `/admin/promotions/${routeId(event)}`, { account: 'admin' })
  return toPromotionDetail(data)
})

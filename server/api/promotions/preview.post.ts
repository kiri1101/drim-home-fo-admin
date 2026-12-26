import type { PromotionPreview } from '#shared/types/promotion'

export default defineEventHandler(async (event): Promise<PromotionPreview> => {
  const body = pickFields(await readBody(event), PREVIEW_FIELDS)
  const { data } = await laravel<{ data: PreviewPayload }>(event, '/admin/promotions/preview', { method: 'POST', body, account: 'admin' })
  return toPreview(data)
})

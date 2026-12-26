import type { PromotionPage } from '#shared/types/promotion'

interface PageOfPromotions {
  data: PromotionPayload[]
  meta: { current_page: number, last_page: number }
}

export default defineEventHandler(async (event): Promise<PromotionPage> => {
  const page = Math.max(1, Math.trunc(Number(getQuery(event).page)) || 1)
  const { data, meta } = await laravel<PageOfPromotions>(event, '/admin/promotions', { query: `page=${page}`, account: 'admin' })
  return { promotions: data.map(toPromotion), page: meta.current_page, lastPage: meta.last_page }
})

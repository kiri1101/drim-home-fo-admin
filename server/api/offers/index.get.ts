import type { AutomaticOffer } from '#shared/types/promotion'

export default defineEventHandler(async (event): Promise<AutomaticOffer[]> => {
  const { data } = await laravel<{ data: CampaignPayload[] }>(event, '/admin/campaigns', { account: 'admin' })
  return toOffers(data)
})

import type { PromotionOptions } from '#shared/types/promotion'

export default defineEventHandler(async (event): Promise<PromotionOptions> => {
  const [{ data: plans }, { data: places }] = await Promise.all([
    laravel<{ data: PlanPayload[] }>(event, '/plans', { account: 'admin' }),
    laravel<{ data: PlacePayload[] }>(event, '/locations/tree', { account: 'admin' }),
  ])
  return { plans: toPlans(plans), neighbourhoods: toNeighbourhoods(places), today: dayOf(new Date()) }
})

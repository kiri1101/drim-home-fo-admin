export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const { isOn } = pickFields(await readBody(event), ['isOn'])
  if (typeof isOn !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Say on or off' })
  }
  const { data } = await laravel<{ data: CampaignPayload }>(event, `/admin/campaigns/${id}`, { method: 'PATCH', body: { is_active: isOn }, account: 'admin' })
  return { isOn: data.is_active, offSince: data.is_active || data.disabled_at === null ? null : dayOf(data.disabled_at) }
})

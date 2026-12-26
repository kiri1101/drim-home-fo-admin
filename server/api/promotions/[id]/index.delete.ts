export default defineEventHandler(async (event) => {
  await laravel(event, `/admin/promotions/${routeId(event)}`, { method: 'DELETE', account: 'admin' })
  return { deleted: true }
})

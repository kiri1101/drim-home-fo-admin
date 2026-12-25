import type { AdminPayload } from '#shared/types/account'

export default defineEventHandler(async (event) => {
  const { data: user } = await laravel<{ data: AdminPayload }>(event, '/auth/me', { account: 'signing-in' })
  if (!isAdmin(user)) {
    await endAccountSession(event)
    throw createError({ statusCode: 401, statusMessage: 'No longer an admin' })
  }
  return { account: await readAccount(event) }
})

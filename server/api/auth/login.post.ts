import type { AdminPayload } from '#shared/types/account'

export default defineEventHandler(async (event) => {
  const form = pickFields(await readBody(event), ['email', 'password'])
  const { token, data: user } = await laravel<{ token: string, data: AdminPayload }>(event, '/auth/login', {
    method: 'POST',
    body: { ...form, device_name: `Admin, ${deviceNameFrom(event.context.visitor.userAgent)}` },
  })
  try {
    if (!isAdmin(user)) {
      throw createError({ statusCode: 403, statusMessage: 'Not an admin', data: { code: 'NOT_ADMIN' } })
    }
    const { data: protection } = await laravel<{ data: { enabled: boolean } }>(event, '/auth/two-factor', { token })
    return { account: await startAccountSession(event, token, { firstName: user.first_name, step: protection.enabled ? 'code' : 'setup' }) }
  } catch (error) {
    await laravel(event, '/auth/logout', { method: 'POST', token }).catch(() => undefined)
    throw error
  }
})

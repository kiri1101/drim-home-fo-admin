import type { Verification } from '#shared/types/verification'

interface Setting { key: string, effective_value: unknown }

export default defineEventHandler(async (event): Promise<Verification> => {
  const id = verificationId(event)
  const [{ data }, { data: settings }] = await Promise.all([
    laravel<{ data: VerificationPayload }>(event, `/admin/verifications/${id}`, { account: 'admin' }),
    laravel<{ data: Setting[] }>(event, '/admin/settings', { account: 'admin' }),
  ])
  const limits = Object.fromEntries(settings.map(setting => [setting.key, Number(setting.effective_value)])) as VerificationLimits
  return { ...toDetail(data, limits), readAt: new Date().toISOString() }
})

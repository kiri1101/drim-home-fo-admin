import type { AccountSnapshot, ProtectionSetup } from '#shared/types/account'

export default defineEventHandler(async (event): Promise<{ setup: ProtectionSetup } | { account: AccountSnapshot }> => {
  try {
    const { data } = await laravel<{ data: { secret: string, qr_code: string } }>(event, '/auth/two-factor', { method: 'POST', body: {}, account: 'signing-in' })
    return { setup: { key: data.secret, qrCode: `data:image/svg+xml;base64,${Buffer.from(data.qr_code).toString('base64')}` } }
  } catch (error) {
    if ((error as { data?: { code?: string } }).data?.code === 'TWO_FACTOR_ALREADY_ON') {
      return { account: await moveAccountTo(event, 'code') }
    }
    throw error
  }
})

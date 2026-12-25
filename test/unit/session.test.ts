import { sealSession, type H3Event } from 'h3'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { ACCOUNT_SESSION_COOKIE, accountToken } from '../../server/utils/session'

const password = 'unit-tests-only-session-secret-not-for-production'
vi.stubGlobal('useRuntimeConfig', () => ({ sessionPassword: password, sessionHours: 8 }))
afterAll(() => vi.unstubAllGlobals())

async function visitorAt(step: string): Promise<H3Event> {
  const session = { id: 'one', createdAt: Date.now(), data: { token: '1|secret', account: { firstName: 'Clarisse', step } } }
  const sealed = await sealSession({ context: { sessions: { [ACCOUNT_SESSION_COOKIE]: session } } } as unknown as H3Event, { name: ACCOUNT_SESSION_COOKIE, password })
  return { context: {}, node: { req: { headers: { cookie: `${ACCOUNT_SESSION_COOKIE}=${sealed}` } } } } as unknown as H3Event
}

describe('who gets Laravel’s token', () => {
  it.each(['setup', 'code'])('a route that asks for nothing special is refused at the step %s', async (step) => {
    await expect(accountToken(await visitorAt(step))).rejects.toMatchObject({ statusCode: 403, data: { code: 'SECOND_STEP_MISSING' } })
    await expect(accountToken(await visitorAt(step), 'signing-in')).resolves.toBe('1|secret')
  })

  it('gives it once the second step is done', async () => {
    await expect(accountToken(await visitorAt('done'))).resolves.toBe('1|secret')
  })
})

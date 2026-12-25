import { describe, expect, it } from 'vitest'
import { endsSession, formFailure } from '../../app/utils/account-errors'

const refused = (statusCode: number, data: object = {}) => ({ statusCode, data: { data } })

describe('what a failed sign-in says', () => {
  it.each([['17', 'Trop d’essais. Réessayez dans 17 secondes.'], ['1', 'Trop d’essais. Réessayez dans 1 seconde.'], ['60', 'Trop d’essais. Réessayez dans 1 minute.'], ['61', 'Trop d’essais. Réessayez dans 2 minutes.']])('a wait of %s seconds', (seconds, message) => {
    expect(formFailure(refused(429, { retry_after: seconds }))).toEqual({ kind: 'rate-limited', message, retryAfter: Number(seconds) })
  })

  it('names the missing right, and nothing else about the account', () => {
    expect(formFailure(refused(403, { code: 'NOT_ADMIN' })).message).toBe('Ce compte n’a pas accès à l’administration.')
  })

  it('says who can help when the protection can no longer be read', () => {
    expect(formFailure(refused(422, { code: 'TWO_FACTOR_RESET_NEEDED' })).message).toBe('La protection de ce compte ne fonctionne plus. Demandez au superadministrateur de la remettre à zéro.')
  })
})

describe('what ends the session on screen', () => {
  it.each([[401, undefined, true], [403, 'TWO_FACTOR_REQUIRED', true], [403, 'TWO_FACTOR_SETUP_REQUIRED', true], [403, 'ACCOUNT_SUSPENDED', true], [403, 'SECOND_STEP_MISSING', false], [403, undefined, false], [422, undefined, false], [503, undefined, false]])('%s %s: %s', (status, code, ends) => {
    expect(endsSession(refused(status, { code }))).toBe(ends)
  })
})

import { describe, expect, it } from 'vitest'
import { isAdmin, pageInstead } from '../../shared/utils/account'

describe('who may enter', () => {
  it.each([[['admin'], true], [['superadmin'], true], [['agent', 'admin'], true], [['agent'], false], [['renter'], false], [[], false], [undefined, false]])('roles %j: %s', (roles, allowed) => {
    expect(isAdmin({ first_name: 'A', roles })).toBe(allowed)
  })
})

describe('which page each step of the sign-in may open', () => {
  it.each([
    [null, '/', '/connexion'],
    [null, '/identites/1', '/connexion'],
    [null, '/connexion/code', '/connexion'],
    [null, '/connexion', null],
    ['setup', '/', '/connexion/activer'],
    ['setup', '/connexion/code', '/connexion/activer'],
    ['setup', '/connexion/activer', null],
    ['code', '/', '/connexion/code'],
    ['code', '/connexion/activer', '/connexion/code'],
    ['code', '/connexion/code', null],
    ['done', '/connexion', '/'],
    ['done', '/connexion/activer', '/'],
    ['done', '/identites/1', null],
  ] as const)('step %s on %s goes to %s', (step, path, instead) => {
    expect(pageInstead(path, step)).toBe(instead)
  })
})

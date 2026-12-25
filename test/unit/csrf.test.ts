import { describe, expect, it } from 'vitest'
import { csrfVerdict } from '../../server/utils/csrf'

const OWN = 'https://admin.example.com'
const json = { method: 'POST', path: '/api/auth/login', contentType: 'application/json', siteOrigin: OWN }

describe('requests that change something', () => {
  it.each([
    [{ origin: OWN }, 'allow'],
    [{ origin: OWN, contentType: 'application/json; charset=utf-8' }, 'allow'],
    [{ secFetchSite: 'same-origin' }, 'allow'],
    [{}, 'allow'],
    [{ origin: 'https://evil.example' }, 'cross-origin'],
    [{ origin: 'https://example.com' }, 'cross-origin'],
    [{ origin: 'null' }, 'cross-origin'],
    [{ secFetchSite: 'same-site' }, 'cross-origin'],
    [{ secFetchSite: 'cross-site' }, 'cross-origin'],
    [{ origin: OWN, contentType: 'text/plain' }, 'not-json'],
    [{ origin: OWN, contentType: undefined }, 'not-json'],
    [{ origin: 'https://evil.example', path: '/%61pi/auth/login' }, 'cross-origin'],
    [{ origin: 'https://evil.example', method: 'GET' }, 'allow'],
  ] as const)('%j: %s', (change, verdict) => {
    expect(csrfVerdict({ ...json, ...change })).toBe(verdict)
  })
})

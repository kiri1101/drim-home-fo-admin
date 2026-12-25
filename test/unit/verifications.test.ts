import { describe, expect, it } from 'vitest'
import { fileType, toDetail, toPerson, type VerificationPayload } from '../../server/utils/verifications'
import { ofPerson, toggleReason } from '../../app/utils/identity-labels'
import { attemptLabel, isLate, sentLabel } from '../../shared/utils/waiting'

const payload: VerificationPayload = {
  id: '0197a3a0-0000-7000-8000-000000000001',
  user: { first_name: 'Jean', last_name: 'Mbarga', roles: ['agent'], profile: { agency_name: 'Agence Mbarga' } },
  document_type: { value: 'cni' },
  status: { value: 'pending' },
  agent_details: { agency_name: 'Agence Mbarga', zone_coverage: ['Bastos'], zone_proposals: ['Odza'], years_experience: 6, business_phone: '+237600000000' },
  reviewer: null,
  attempt_number: 2,
  created_at: '2026-12-23T07:15:00.000000Z',
}
const limits = { 'verification.max_attempts': 3, 'verification.cooldown_hours': 24 }

describe('the type of a document, from its own bytes', () => {
  it.each([
    [[0xFF, 0xD8, 0xFF, 0xE0], 'image/jpeg'],
    [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], 'image/png'],
    [[...Buffer.from('%PDF-1.7')], 'application/pdf'],
    [[...Buffer.from('<svg onload=alert(1)>')], null],
    [[...Buffer.from('<!doctype html>%PDF-1.7')], null],
    [[0x89, 0x50, 0x4E], null],
    [[], null],
  ])('%j is %s', (bytes, type) => {
    expect(fileType(new Uint8Array(bytes))).toBe(type)
  })
})

describe('what the screens receive', () => {
  it('names only the fields they show', () => {
    const extra = { ...payload, document_number_hash: 'x', user: { ...payload.user, email: 'jean@example.test' } }
    expect(toPerson(extra)).toEqual({ id: payload.id, firstName: 'Jean', lastName: 'Mbarga', isAgent: true, agencyName: 'Agence Mbarga', document: 'cni', attempt: 2, sentAt: payload.created_at })
    expect(JSON.stringify(toDetail(extra, limits))).not.toMatch(/hash|example\.test/)
  })

  it('expects both sides of an identity card and one page of a passport', () => {
    expect(toDetail(payload, limits).files).toEqual(['recto', 'verso', 'photo'])
    expect(toDetail({ ...payload, document_type: { value: 'passport' } }, limits).files).toEqual(['recto', 'photo'])
  })

  it('shows the agent’s details for an agent only', () => {
    expect(toDetail(payload, limits).agent).toEqual({ agencyName: 'Agence Mbarga', zones: ['Bastos'], proposals: ['Odza'], years: 6, phone: '+237600000000' })
    const { agent_details: _, ...renter } = { ...payload, user: { ...payload.user, roles: ['renter'] } }
    expect(toDetail(renter, limits)).toMatchObject({ isAgent: false, agent: null })
  })

  it.each([[1, 3, false], [2, 3, false], [3, 3, true], [4, 3, true], [2, 2, true]])('attempt %i of %i is the last: %s', (attempt, max, last) => {
    expect(toDetail({ ...payload, attempt_number: attempt }, { ...limits, 'verification.max_attempts': max }).isLastAttempt).toBe(last)
  })
})

describe('how long someone has waited, in Cameroon’s time', () => {
  const now = '2026-12-25T10:00:00Z'
  it.each([
    ['2026-12-25T07:15:00Z', 'Aujourd’hui, 08:15', false],
    ['2026-12-24T23:30:00Z', 'Aujourd’hui, 00:30', false],
    ['2026-12-24T22:30:00Z', 'Hier, 23:30', false],
    ['2026-12-23T23:30:00Z', 'Hier, 00:30', false],
    ['2026-12-23T22:59:00Z', 'Il y a 2 jours', true],
    ['2026-12-15T10:00:00Z', 'Il y a 10 jours', true],
    ['2026-12-25T10:00:30Z', 'Aujourd’hui, 11:00', false],
  ])('%s: %s', (sent, label, late) => {
    expect(sentLabel(sent, now)).toBe(label)
    expect(isLate(sent, now, 2)).toBe(late)
  })

  it('counts requests the French way', () => {
    expect([1, 2, 3].map(attemptLabel)).toEqual(['1re', '2e', '3e'])
  })
})

it.each([undefined, Number.NaN, -1])('refuses to guess when Laravel’s limit is %s', (missing) => {
  for (const key of ['verification.max_attempts', 'verification.cooldown_hours'] as const) {
    expect(() => toDetail(payload, { ...limits, [key]: missing as number })).toThrow(key)
  }
})

describe('the words around a refusal', () => {
  it.each([['Jean', 'de Jean'], ['Aïcha', 'd’Aïcha'], ['Éric', 'd’Éric'], ['Grâce', 'de Grâce']])('%s: %s', (name, phrase) => {
    expect(ofPerson(name)).toBe(phrase)
  })

  it('adds and removes a ready-made reason without losing what was typed', () => {
    const typed = toggleReason('Bonjour.', 'Photo floue.')
    expect(typed).toBe('Bonjour.\nPhoto floue.')
    expect(toggleReason(typed, 'Photo floue.')).toBe('Bonjour.')
    expect(toggleReason(toggleReason('', 'A.'), 'B.')).toBe('A.\nB.')
  })
})

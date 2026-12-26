import { describe, expect, it } from 'vitest'
import { groupLabel, offerText } from '../../app/utils/promotion-labels'
import { toOffers, toPromotion } from '../../server/utils/promotions'
import { dayLabel, dayOf, daysLabel, nextDay, periodLabel } from '../../shared/utils/days'

describe('days in French', () => {
  it.each([
    ['2027-07-01', '1er juillet'],
    ['2027-01-15', '15 janvier'],
  ])('names %s %s', (day, label) => expect(dayLabel(day)).toBe(label))

  it.each([
    ['2027-01-15', '2027-06-30', '15 janvier au 30 juin 2027'],
    ['2027-09-01', '2027-09-30', '1er au 30 septembre 2027'],
    ['2026-12-20', '2027-01-05', '20 décembre 2026 au 5 janvier 2027'],
    ['2027-03-01', '2027-03-01', '1er mars 2027'],
  ])('writes the period from %s to %s', (first, last, label) => expect(periodLabel(first, last)).toBe(label))

  it.each([
    [['2027-07-01', '2027-07-05', '2027-07-07'], 'les 1er, 5 et 7 juillet'],
    [['2027-06-28', '2027-07-02', '2027-07-04'], 'les 28 juin, 2 et 4 juillet'],
    [['2027-06-28', '2027-06-30', '2027-07-04'], 'les 28 et 30 juin et 4 juillet'],
    [['2027-07-07'], 'le 7 juillet'],
  ])('lists %j', (days, label) => expect(daysLabel(days)).toBe(label))

  it('takes the day in Douala, not in UTC', () => {
    expect(dayOf('2027-03-02T23:30:00Z')).toBe('2027-03-03')
    expect(nextDay('2027-02-28')).toBe('2027-03-01')
  })
})

describe('who a promotion is for', () => {
  const place = (name: string) => ({ id: name, name })
  it.each([
    [{ neighbourhoods: [], registeredFrom: null, registeredUntil: null }, 'Tous les agents'],
    [{ neighbourhoods: [place('Akwa')], registeredFrom: null, registeredUntil: null }, 'Agents du quartier Akwa'],
    [{ neighbourhoods: [place('Akwa'), place('Bali')], registeredFrom: null, registeredUntil: '2026-12-01' }, 'Agents de 2 quartiers, inscrits jusqu’au 1er décembre 2026'],
    [{ neighbourhoods: [], registeredFrom: '2026-11-02', registeredUntil: null }, 'Agents inscrits à partir du 2 novembre 2026'],
    [{ neighbourhoods: [], registeredFrom: '2026-11-02', registeredUntil: '2026-12-01' }, 'Agents inscrits du 2 novembre 2026 au 1er décembre 2026'],
  ])('%#', (group, label) => expect(groupLabel(group)).toBe(label))
})

const campaign = (type: string, isActive: boolean, audience = 'agent', config: object = {}) => ({
  id: `${type}-${audience}`, name: 'Name', type: { value: type }, plan: { id: 'p', name: 'Agent Pro', audience }, config, is_active: isActive, disabled_at: null,
})

describe('automatic offers', () => {
  it('leaves out what is off and no longer used, but never hides an offer that is on', () => {
    const kept = (isActive: boolean) => toOffers(['signup_trial', 'action_earned', 'referral', 'launch_promo'].flatMap(type => [campaign(type, isActive), campaign(type, isActive, 'renter')])).map(offer => offer.id)

    expect(kept(false)).toEqual(['signup_trial-agent', 'action_earned-agent', 'referral-agent'])
    expect(kept(true)).toHaveLength(8)
  })

  it.each([
    ['signup_trial', { days_from_signup: 30 }, 'Agent Pro pendant 30 jours pour chaque nouvel agent'],
    ['action_earned', { days: 1 }, 'Agent Pro pendant 1 jour après la vérification'],
    ['referral', { days_inviter: 30, days_invitee: 30 }, 'Agent Pro pendant 30 jours pour le parrain et le filleul'],
    ['referral', { days_inviter: 60, days_invitee: 30 }, 'Agent Pro pendant 60 jours pour le parrain et 30 jours pour le filleul'],
    ['launch_promo', { grant_until_campaign_end: true }, 'Agent Pro'],
  ])('describes %s with %j', (type, config, text) => expect(offerText(toOffers([campaign(type, true, 'agent', config)])[0]!)).toBe(text))
})

it('gives the browser only what the screens show', () => {
  const promotion = toPromotion({
    id: 'x', name: 'Offre', status: 'running', plan: { id: 'p', name: 'Agent Pro' },
    group: { neighbourhoods: [], registered_from: null, registered_until: null },
    first_day: '2027-01-15', last_day: '2027-06-30', days_left: 119, agents_count: 238,
    schedule: { last_day: '2027-06-30', reminders: [], online_until: '2027-07-07', comes_down_on: '2027-07-08' },
    stopped_at: '2027-03-02T23:30:00Z', created_by: 'Clarisse', created_at: '2027-01-12T09:00:00Z', secret: 'x',
  } as never)

  expect(promotion).toMatchObject({ stoppedOn: '2027-03-03', createdOn: '2027-01-12', agents: 238 })
  expect(JSON.stringify(promotion)).not.toContain('secret')
})

import type { H3Event } from 'h3'
import type { AutomaticOffer, Named, Neighbourhood, Promotion, PromotionDetail, PromotionPreview, PromotionSchedule } from '#shared/types/promotion'
import { dayOf } from '../../shared/utils/days'

interface SchedulePayload { last_day: string, reminders: string[], online_until: string, comes_down_on: string }

export interface PromotionPayload {
  id: string
  name: string
  status: Promotion['status']
  plan: Named
  group: { neighbourhoods: Named[], registered_from: string | null, registered_until: string | null }
  first_day: string
  last_day: string
  days_left: number | null
  schedule: SchedulePayload
  agents_count: number
  stopped_at: string | null
  created_by: string | null
  created_at: string
}

export interface PromotionDetailPayload extends PromotionPayload {
  impact: PromotionDetail['impact']
  if_stopped_now: SchedulePayload & { agents: number, listings: number } | null
  free_listings: number | null
}

export interface PreviewPayload {
  agents: number
  all_agents: number
  schedule: SchedulePayload | null
  free_listings: number | null
}

export interface CampaignPayload {
  id: string
  name: string
  type: { value: string }
  plan: { name: string, audience: string }
  config: { days?: number, days_from_signup?: number, days_inviter?: number, days_invitee?: number } | null
  is_active: boolean
  disabled_at: string | null
}

export interface PlanPayload {
  id: string
  name: string
  audience: { value: string }
  tier_rank: number
}

export interface PlacePayload {
  id: string
  name: string
  type: string
  aliases?: string[]
  children?: PlacePayload[]
}

const GROUP_FIELDS = ['neighbourhoods', 'registered_from', 'registered_until']
export const PREVIEW_FIELDS = ['first_day', 'last_day', ...GROUP_FIELDS]
export const PROMOTION_FIELDS = ['name', 'plan', ...PREVIEW_FIELDS]

const CURRENT_OFFERS = ['signup_trial', 'action_earned', 'referral']

const named = ({ id, name }: Named): Named => ({ id, name })

function toSchedule(payload: SchedulePayload): PromotionSchedule {
  return { lastDay: payload.last_day, reminders: payload.reminders, onlineUntil: payload.online_until, comesDownOn: payload.comes_down_on }
}

export function toPromotion(payload: PromotionPayload): Promotion {
  return {
    id: payload.id,
    name: payload.name,
    status: payload.status,
    plan: named(payload.plan),
    group: {
      neighbourhoods: payload.group.neighbourhoods.map(named),
      registeredFrom: payload.group.registered_from,
      registeredUntil: payload.group.registered_until,
    },
    firstDay: payload.first_day,
    lastDay: payload.last_day,
    daysLeft: payload.days_left,
    schedule: toSchedule(payload.schedule),
    agents: payload.agents_count,
    stoppedOn: payload.stopped_at === null ? null : dayOf(payload.stopped_at),
    createdBy: payload.created_by,
    createdOn: dayOf(payload.created_at),
  }
}

export function toPromotionDetail(payload: PromotionDetailPayload): PromotionDetail {
  const { impact, if_stopped_now: stop } = payload
  return {
    ...toPromotion(payload),
    impact: impact && { done: impact.done, agents: impact.agents, listings: impact.listings },
    ifStopped: stop && { ...toSchedule(stop), agents: stop.agents, listings: stop.listings },
    freeListings: payload.free_listings,
  }
}

export function toPreview(payload: PreviewPayload): PromotionPreview {
  return { agents: payload.agents, allAgents: payload.all_agents, schedule: payload.schedule && toSchedule(payload.schedule), freeListings: payload.free_listings }
}

export function toOffers(campaigns: CampaignPayload[]): AutomaticOffer[] {
  return campaigns
    .filter(({ type, plan, is_active: isOn }) => isOn || (plan.audience === 'agent' && CURRENT_OFFERS.includes(type.value)))
    .sort((one, other) => CURRENT_OFFERS.indexOf(one.type.value) - CURRENT_OFFERS.indexOf(other.type.value))
    .map(({ id, name, type, plan, config, is_active: isOn, disabled_at: offAt }) => ({
      id,
      name,
      kind: plan.audience === 'agent' ? type.value : 'other',
      plan: plan.name,
      days: config?.days_from_signup ?? config?.days ?? null,
      daysInviter: config?.days_inviter ?? null,
      daysInvitee: config?.days_invitee ?? null,
      isOn,
      offSince: isOn || offAt === null ? null : dayOf(offAt),
    }))
}

export function toPlans(plans: PlanPayload[]): Named[] {
  return plans.filter(plan => plan.audience.value === 'agent' && plan.tier_rank > 0).map(named)
}

export function toNeighbourhoods(places: PlacePayload[]): Neighbourhood[] {
  return places.flatMap(place => place.type === 'neighborhood'
    ? [{ ...named(place), aliases: place.aliases ?? [] }]
    : toNeighbourhoods(place.children ?? []))
}

export async function changePromotion(event: H3Event, path: string, method: 'POST' | 'PUT', body: Record<string, unknown> = {}): Promise<PromotionDetail> {
  const { data } = await laravel<{ data: PromotionDetailPayload }>(event, `/admin/promotions${path}`, { method, body, account: 'admin' })
  return toPromotionDetail(data)
}

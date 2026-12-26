export interface Named {
  id: string
  name: string
}

export interface PromotionGroup {
  neighbourhoods: Named[]
  registeredFrom: string | null
  registeredUntil: string | null
}

export interface PromotionSchedule {
  lastDay: string
  reminders: string[]
  onlineUntil: string
  comesDownOn: string
}

export interface Promotion {
  id: string
  name: string
  status: 'scheduled' | 'running' | 'ended'
  plan: Named
  group: PromotionGroup
  firstDay: string
  lastDay: string
  daysLeft: number | null
  schedule: PromotionSchedule
  agents: number
  stoppedOn: string | null
  createdBy: string | null
  createdOn: string
}

export interface PromotionDetail extends Promotion {
  impact: { done: boolean, agents: number, listings: number } | null
  ifStopped: PromotionSchedule & { agents: number, listings: number } | null
  freeListings: number | null
}

export interface PromotionPage {
  promotions: Promotion[]
  page: number
  lastPage: number
}

export interface PromotionPreview {
  agents: number
  allAgents: number
  schedule: PromotionSchedule | null
  freeListings: number | null
}

export interface Neighbourhood extends Named {
  aliases: string[]
}

export interface PromotionOptions {
  plans: Named[]
  neighbourhoods: Neighbourhood[]
  today: string
}

export interface PromotionBody {
  name: string
  plan: string
  first_day: string | null
  last_day: string | null
  neighbourhoods: string[]
  registered_from: string | null
  registered_until: string | null
}

export interface AutomaticOffer {
  id: string
  name: string
  kind: string
  plan: string
  days: number | null
  daysInviter: number | null
  daysInvitee: number | null
  isOn: boolean
  offSince: string | null
}

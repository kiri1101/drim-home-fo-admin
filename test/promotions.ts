import { randomUUID } from 'node:crypto'
import { artisan, fromLaravel, type Person } from './admins'

const NAME = 'E2E promotion'

export interface Place { id: string, name: string }

export function inDays(days: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala' }).format(Date.now() + days * 86_400_000)
}

export const promotionName = (): string => `${NAME} ${randomUUID().slice(0, 8)}`

export function promotionBody(place: Place, days: { first_day: string, last_day: string } = { first_day: inDays(40), last_day: inDays(80) }) {
  return { name: promotionName(), plan: planId(), ...days, neighbourhoods: [place.id], registered_from: null, registered_until: null }
}

let plan: string | undefined
function planId(): string {
  plan ??= artisan('tinker', '--execute', 'echo App\\Models\\Plan::where("slug", "agent-pro")->value("uuid");').trim()
  return plan
}

export async function quietNeighbourhood(admin: Person): Promise<Place> {
  const { data } = await fromLaravel<{ data: { children?: { children?: (Place & { listing_count: number })[] }[] }[] }>('/locations/tree')
  for (const { id, name } of data.flatMap(country => country.children ?? []).flatMap(city => city.children ?? []).filter(place => place.listing_count === 0)) {
    const { data: preview } = await fromLaravel<{ data: { agents: number } }>('/admin/promotions/preview', admin.token, { neighbourhoods: [id] })
    if (preview.agents === 0) {
      return { id, name }
    }
  }
  throw new Error('Every neighbourhood has an agent: the promotion tests need one without, so that nobody receives their promotions')
}

export function removePromotions(): void {
  artisan('tinker', '--execute', `App\\Models\\PromotionalCampaign::withTrashed()->where("type", "promotion")->where("name", "like", "${NAME} %")->doesntHave("grants")->get()->each->forceDelete();`)
}

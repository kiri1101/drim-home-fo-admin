import type { AutomaticOffer, Promotion, PromotionGroup } from '#shared/types/promotion'
import { fullDayLabel } from '../../shared/utils/days'

export const STATUS_LABELS: Record<Promotion['status'], string> = { scheduled: 'Prévue', running: 'En cours', ended: 'Terminée' }

const OFFER_NAMES: Record<string, string> = { signup_trial: 'Essai à l’inscription', action_earned: 'Identité vérifiée', referral: 'Parrainage' }

export function counted(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('fr-FR')} ${count > 1 ? many : one}`
}

function registeredLabel({ registeredFrom: from, registeredUntil: until }: PromotionGroup): string {
  if (from !== null && until !== null) {
    return `inscrits du ${fullDayLabel(from)} au ${fullDayLabel(until)}`
  }
  if (from !== null) {
    return `inscrits à partir du ${fullDayLabel(from)}`
  }
  return until === null ? '' : `inscrits jusqu’au ${fullDayLabel(until)}`
}

export function groupLabel(group: PromotionGroup): string {
  const { neighbourhoods } = group
  const registered = registeredLabel(group)
  if (neighbourhoods.length === 0) {
    return registered === '' ? 'Tous les agents' : `Agents ${registered}`
  }
  const where = neighbourhoods.length === 1 ? `du quartier ${neighbourhoods[0]!.name}` : `de ${neighbourhoods.length} quartiers`
  return [`Agents ${where}`, registered].filter(Boolean).join(', ')
}

export const offerName = (offer: AutomaticOffer): string => OFFER_NAMES[offer.kind] ?? offer.name

export function offerText({ kind, plan, days, daysInviter, daysInvitee }: AutomaticOffer): string {
  if (kind === 'referral' && daysInviter !== null && daysInvitee !== null) {
    return daysInviter === daysInvitee
      ? `${plan} pendant ${counted(daysInviter, 'jour')} pour le parrain et le filleul`
      : `${plan} pendant ${counted(daysInviter, 'jour')} pour le parrain et ${counted(daysInvitee, 'jour')} pour le filleul`
  }
  if (days === null) {
    return plan
  }
  const who = kind === 'signup_trial' ? ' pour chaque nouvel agent' : kind === 'action_earned' ? ' après la vérification' : ''
  return `${plan} pendant ${counted(days, 'jour')}${who}`
}

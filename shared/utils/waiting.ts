import { dayOf, daysBetween } from './days'

const TIME_ZONE = 'Africa/Douala'

const time = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })

function daysWaited(sentAt: string, now: string): number {
  return Math.max(0, daysBetween(dayOf(sentAt), dayOf(now)))
}

export function sentLabel(sentAt: string, now: string): string {
  const days = daysWaited(sentAt, now)
  if (days > 1) {
    return `Il y a ${days} jours`
  }
  return `${days === 1 ? 'Hier' : 'Aujourd’hui'}, ${time.format(new Date(sentAt))}`
}

export function isLate(sentAt: string, now: string, afterDays: number): boolean {
  return daysWaited(sentAt, now) >= afterDays
}

export function attemptLabel(attempt: number): string {
  return attempt === 1 ? '1re' : `${attempt}e`
}

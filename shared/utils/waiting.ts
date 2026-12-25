const TIME_ZONE = 'Africa/Douala'
const DAY_MS = 86_400_000

const day = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const time = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })

function daysWaited(sentAt: string, now: string): number {
  const midnight = (at: string): number => Date.parse(`${day.format(new Date(at))}T00:00:00Z`)
  return Math.max(0, (midnight(now) - midnight(sentAt)) / DAY_MS)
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

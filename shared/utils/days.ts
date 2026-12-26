const TIME_ZONE = 'Africa/Douala'

const zoned = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const monthName = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long' })

export function dayOf(at: string | Date): string {
  return zoned.format(new Date(at))
}

const DAY_MS = 86_400_000
const midnight = (day: string): number => Date.parse(`${day}T00:00:00Z`)

export function nextDay(day: string): string {
  return new Date(midnight(day) + DAY_MS).toISOString().slice(0, 10)
}

export function daysBetween(first: string, last: string): number {
  return (midnight(last) - midnight(first)) / DAY_MS
}

const yearOf = (day: string): string => day.slice(0, 4)
const monthOf = (day: string): string => monthName.format(new Date(`${day}T00:00:00Z`))

function dateOf(day: string): string {
  const date = Number(day.slice(8))
  return date === 1 ? '1er' : String(date)
}

export function dayLabel(day: string): string {
  return `${dateOf(day)} ${monthOf(day)}`
}

export function fullDayLabel(day: string): string {
  return `${dayLabel(day)} ${yearOf(day)}`
}

export function periodLabel(first: string, last: string): string {
  if (first === last) {
    return fullDayLabel(last)
  }
  return yearOf(first) === yearOf(last)
    ? `${shortPeriodLabel(first, last)} ${yearOf(last)}`
    : `${fullDayLabel(first)} au ${fullDayLabel(last)}`
}

export function shortPeriodLabel(first: string, last: string): string {
  if (first === last) {
    return dayLabel(last)
  }
  return `${first.slice(0, 7) === last.slice(0, 7) ? dateOf(first) : dayLabel(first)} au ${dayLabel(last)}`
}

export function fromPeriod(first: string, last: string): string {
  return `${first === last ? 'le' : 'du'} ${periodLabel(first, last)}`
}

function joined(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} et ${parts.at(-1)}`
}

export function daysLabel(days: string[]): string {
  const months = new Map<string, string[]>()
  for (const day of days) {
    const month = day.slice(0, 7)
    months.set(month, [...(months.get(month) ?? []), day])
  }
  const groups = [...months.values()].map(group => ({ dates: group.map(dateOf), month: monthOf(group[0]!) }))
  const text = groups.map(({ dates, month }) => `${joined(dates)} ${month}`)
  const separator = groups.at(-1)?.dates.length === 1 ? ' et ' : ', '
  return `${days.length > 1 ? 'les' : 'le'} ${[text.slice(0, -1).join(', '), text.at(-1)].filter(Boolean).join(separator)}`
}

import type { Neighbourhood } from '#shared/types/promotion'

function foldName(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ')
}

function startsAWord(name: string, typed: string): boolean {
  return ` ${foldName(name)}`.includes(` ${foldName(typed)}`)
}

export function matchingAlias(place: Neighbourhood, typed: string): string | undefined {
  return startsAWord(place.name, typed) ? undefined : place.aliases.find(alias => startsAWord(alias, typed))
}

export function neighbourhoodMatches(place: Neighbourhood, typed: string): boolean {
  return startsAWord(place.name, typed) || matchingAlias(place, typed) !== undefined
}

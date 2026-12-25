import { upstreamFailure } from './upstream-failure'

export interface FormFailure {
  kind: 'fields' | 'rate-limited' | 'unavailable' | 'gate' | 'unknown'
  message: string
  retryAfter?: number
}

interface LaravelFields {
  code?: string
  errors?: Record<string, string[]>
}

const UNAVAILABLE = 'Le service est momentanément indisponible. Réessayez dans un instant.'
const UNKNOWN = 'Une erreur est survenue. Réessayez dans un instant.'
const SIGNED_OUT = 'Votre session est terminée. Reconnectez-vous.'

const GATES = new Map([
  ['NOT_ADMIN', 'Ce compte n’a pas accès à l’administration.'],
  ['ACCOUNT_SUSPENDED', 'Ce compte est suspendu.'],
  ['EMAIL_VERIFICATION_REQUIRED', 'Confirmez d’abord votre adresse e-mail avec le lien reçu à l’inscription.'],
  ['TWO_FACTOR_RESET_NEEDED', 'La protection de ce compte ne fonctionne plus. Demandez au superadministrateur de la remettre à zéro.'],
])

const ENDING_CODES = ['ACCOUNT_SUSPENDED', 'TWO_FACTOR_REQUIRED', 'TWO_FACTOR_SETUP_REQUIRED']

function laravelFields(error: unknown): LaravelFields {
  return (error as { data?: { data?: LaravelFields } } | null)?.data?.data ?? {}
}

export function errorCode(error: unknown): string | null {
  return laravelFields(error).code ?? null
}

export function endsSession(error: unknown): boolean {
  const status = upstreamFailure(error)?.status
  return status === 401 || (status === 403 && ENDING_CODES.includes(laravelFields(error).code ?? ''))
}

export function fieldErrors(error: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(laravelFields(error).errors ?? {}).flatMap(([name, [message]]) => message === undefined ? [] : [[name, message]]))
}

function waitCopy(seconds: number): string {
  const [amount, unit] = seconds < 60 ? [seconds, 'seconde'] : [Math.ceil(seconds / 60), 'minute']
  return `Trop d’essais. Réessayez dans ${amount} ${unit}${amount > 1 ? 's' : ''}.`
}

export function formFailure(error: unknown): FormFailure {
  const failure = upstreamFailure(error)
  if (failure === null || [502, 503, 504].includes(failure.status)) {
    return { kind: 'unavailable', message: UNAVAILABLE }
  }
  if (failure.status === 429) {
    return failure.retryAfter === null
      ? { kind: 'rate-limited', message: Object.values(fieldErrors(error))[0] ?? 'Trop d’essais. Réessayez dans un instant.' }
      : { kind: 'rate-limited', message: waitCopy(failure.retryAfter), retryAfter: failure.retryAfter }
  }
  if (failure.status === 401) {
    return { kind: 'gate', message: SIGNED_OUT }
  }
  const gate = GATES.get(laravelFields(error).code ?? '')
  if (gate !== undefined) {
    return { kind: 'gate', message: gate }
  }
  const [message] = Object.values(fieldErrors(error))
  return message === undefined ? { kind: 'unknown', message: UNKNOWN } : { kind: 'fields', message }
}

import { createError, type H3Error } from 'h3'

export type UpstreamOutcome =
  | { kind: 'response', status: number, body: unknown, retryAfter: string | null }
  | { kind: 'timeout' }
  | { kind: 'unreachable' }

export interface UpstreamErrorData {
  message?: string
  code?: string
  errors?: Record<string, string[]>
  meta?: Record<string, unknown>
  retry_after?: string
}

export function upstreamError(outcome: UpstreamOutcome): H3Error<UpstreamErrorData> {
  if (outcome.kind === 'timeout') {
    return createError({ statusCode: 504, statusMessage: 'Upstream timeout' })
  }
  if (outcome.kind === 'unreachable') {
    return createError({ statusCode: 503, statusMessage: 'Upstream unreachable' })
  }
  if (outcome.status >= 500) {
    return createError({ statusCode: 502, statusMessage: 'Upstream error' })
  }
  const data = laravelErrorData(outcome.body)
  if (outcome.status === 429 && outcome.retryAfter !== null) {
    data.retry_after = outcome.retryAfter
  }
  return createError<UpstreamErrorData>({ statusCode: outcome.status, statusMessage: 'Upstream refused', data })
}

export function upstreamLogLine(method: string, path: string, outcome: UpstreamOutcome, durationMs: number): string {
  const what = outcome.kind === 'response' ? String(outcome.status) : outcome.kind
  return `[laravel] ${method} ${path.split('?')[0]} ${what} ${Math.round(durationMs)}ms`
}

export function isUpstreamFailure(outcome: UpstreamOutcome): boolean {
  return outcome.kind !== 'response' || outcome.status >= 500 || outcome.status === 429
}

const ENDED_BY = ['ACCOUNT_SUSPENDED', 'TWO_FACTOR_REQUIRED', 'TWO_FACTOR_SETUP_REQUIRED']

export function refusesAccount(outcome: UpstreamOutcome): boolean {
  return outcome.kind === 'response' && (outcome.status === 401 || (outcome.status === 403 && ENDED_BY.includes(laravelErrorData(outcome.body).code ?? '')))
}

function laravelErrorData(body: unknown): UpstreamErrorData {
  const data: UpstreamErrorData = {}
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return data
  }
  const { message, code, errors, meta } = body as Record<string, unknown>
  if (typeof message === 'string') {
    data.message = message
  }
  if (typeof code === 'string') {
    data.code = code
  }
  if (isFieldErrors(errors)) {
    data.errors = errors
  }
  if (typeof meta === 'object' && meta !== null && !Array.isArray(meta)) {
    data.meta = meta as Record<string, unknown>
  }
  return data
}

function isFieldErrors(value: unknown): value is Record<string, string[]> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.values(value).every(list => Array.isArray(list) && list.every(item => typeof item === 'string'))
}
